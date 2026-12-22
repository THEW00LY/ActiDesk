"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireActionAuth } from "@/lib/auth";
import { DEMO_PROTECTED_ERROR, isDemoOrganization } from "@/lib/demo";
import type { ActionResult } from "@/app/actions/auth";

const projectSchema = z.object({
  name: z.string().trim().min(2, "Le nom du projet est requis."),
  description: z.string().trim().max(2000).optional(),
  clientId: z.string().min(1, "Veuillez sélectionner un client."),
  budget: z.coerce.number().min(0).default(0),
  estimatedHours: z.coerce.number().min(0).max(2000).default(0),
  status: z
    .enum(["PENDING", "IN_PROGRESS", "COMPLETED", "ARCHIVED"])
    .default("IN_PROGRESS"),
  startDate: z.string().optional(),
  deadline: z.string().optional(),
});

export async function createProject(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionAuth("projects:manage");

    const parsed = projectSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") || undefined,
      clientId: formData.get("clientId"),
      budget: formData.get("budget") || 0,
      estimatedHours: formData.get("estimatedHours") || 0,
      status: formData.get("status") || "IN_PROGRESS",
      startDate: formData.get("startDate") || undefined,
      deadline: formData.get("deadline") || undefined,
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const client = await prisma.client.findFirst({
      where: {
        id: parsed.data.clientId,
        organizationId: ctx.organization.id,
      },
    });
    if (!client) {
      return { ok: false, error: "Client introuvable dans cet espace." };
    }

    const project = await prisma.project.create({
      data: {
        organizationId: ctx.organization.id,
        clientId: client.id,
        name: parsed.data.name,
        description: parsed.data.description || null,
        budget: parsed.data.budget,
        estimatedHours: parsed.data.estimatedHours,
        status: parsed.data.status,
        startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : new Date(),
        deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : null,
      },
    });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "PROJECT_CREATED",
      entityType: "Project",
      entityId: project.id,
      metadata: { name: project.name, estimatedHours: project.estimatedHours },
    });

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    revalidatePath("/workload");
    return { ok: true, data: { id: project.id } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de la création du projet.",
    };
  }
}

export async function updateProjectStatus(
  projectId: string,
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "ARCHIVED"
): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("projects:manage");

    const project = await prisma.project.findFirst({
      where: { id: projectId, organizationId: ctx.organization.id },
    });
    if (!project) {
      return { ok: false, error: "Projet introuvable." };
    }

    await prisma.project.update({
      where: { id: projectId },
      data: { status },
    });

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    revalidatePath("/workload");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Impossible de mettre à jour le statut.",
    };
  }
}

export async function deleteProject(projectId: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("clients:manage");

    if (isDemoOrganization(ctx.organization.slug)) {
      return { ok: false, error: DEMO_PROTECTED_ERROR };
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, organizationId: ctx.organization.id },
    });
    if (!project) {
      return { ok: false, error: "Projet introuvable." };
    }

    await prisma.project.delete({ where: { id: projectId } });

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    revalidatePath("/workload");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de la suppression.",
    };
  }
}
