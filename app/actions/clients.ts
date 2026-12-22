"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireActionAuth } from "@/lib/auth";
import { DEMO_PROTECTED_ERROR, isDemoOrganization } from "@/lib/demo";
import type { ActionResult } from "@/app/actions/auth";

const clientSchema = z.object({
  name: z.string().trim().min(2, "Le nom du contact est requis."),
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  company: z.string().trim().optional(),
  contractType: z
    .enum(["RETAINER_MONTHLY", "HOURS_BANK", "TIME_AND_MATERIALS"])
    .default("RETAINER_MONTHLY"),
  monthlyHours: z.coerce.number().min(0).max(500).default(10),
  hourlyRate: z.coerce.number().min(0).max(2000).default(95),
  slaResponseHours: z.coerce.number().int().min(1).max(168).default(24),
  contractScope: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function createClient(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionAuth("clients:manage");

    const parsed = clientSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      company: formData.get("company") || undefined,
      contractType: formData.get("contractType") || "RETAINER_MONTHLY",
      monthlyHours: formData.get("monthlyHours") ?? 10,
      hourlyRate: formData.get("hourlyRate") ?? ctx.organization.defaultHourlyRate,
      slaResponseHours: formData.get("slaResponseHours") ?? 24,
      contractScope: formData.get("contractScope") || undefined,
      notes: formData.get("notes") || undefined,
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const client = await prisma.client.create({
      data: {
        organizationId: ctx.organization.id,
        ...parsed.data,
        company: parsed.data.company || null,
        contractScope: parsed.data.contractScope || null,
        notes: parsed.data.notes || null,
      },
    });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "CLIENT_CREATED",
      entityType: "Client",
      entityId: client.id,
      metadata: { name: client.name, company: client.company },
    });

    revalidatePath("/clients");
    revalidatePath("/dashboard");
    revalidatePath("/projects");
    return { ok: true, data: { id: client.id } };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "Un client existe déjà avec cette adresse email." };
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de la création du client.",
    };
  }
}

export async function updateClientContract(
  clientId: string,
  formData: FormData
): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("clients:manage");

    const existing = await prisma.client.findFirst({
      where: { id: clientId, organizationId: ctx.organization.id },
    });
    if (!existing) {
      return { ok: false, error: "Client introuvable." };
    }

    const parsed = clientSchema.safeParse({
      name: formData.get("name") ?? existing.name,
      email: formData.get("email") ?? existing.email,
      company: formData.get("company") ?? existing.company ?? undefined,
      contractType: formData.get("contractType") ?? existing.contractType,
      monthlyHours: formData.get("monthlyHours") ?? existing.monthlyHours,
      hourlyRate: formData.get("hourlyRate") ?? existing.hourlyRate,
      slaResponseHours: formData.get("slaResponseHours") ?? existing.slaResponseHours,
      contractScope: formData.get("contractScope") ?? existing.contractScope ?? undefined,
      notes: formData.get("notes") ?? existing.notes ?? undefined,
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    await prisma.client.update({
      where: { id: clientId },
      data: {
        ...parsed.data,
        company: parsed.data.company || null,
        contractScope: parsed.data.contractScope || null,
        notes: parsed.data.notes || null,
      },
    });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "CLIENT_UPDATED",
      entityType: "Client",
      entityId: clientId,
    });

    revalidatePath("/clients");
    revalidatePath(`/clients/${clientId}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de la mise à jour.",
    };
  }
}

export async function deleteClient(clientId: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("clients:delete");

    if (isDemoOrganization(ctx.organization.slug)) {
      return { ok: false, error: DEMO_PROTECTED_ERROR };
    }

    const existing = await prisma.client.findFirst({
      where: { id: clientId, organizationId: ctx.organization.id },
    });
    if (!existing) {
      return { ok: false, error: "Client introuvable." };
    }

    await prisma.client.delete({ where: { id: clientId } });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "CLIENT_DELETED",
      entityType: "Client",
      entityId: clientId,
      metadata: { name: existing.name },
    });

    revalidatePath("/clients");
    revalidatePath("/dashboard");
    revalidatePath("/projects");
    revalidatePath("/tickets");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Impossible de supprimer ce client.",
    };
  }
}
