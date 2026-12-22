"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { OrgRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireActionAuth } from "@/lib/auth";
import {
  DEMO_PROTECTED_ERROR,
  isDemoOrganization,
  isProtectedDemoEmail,
} from "@/lib/demo";
import { isClientRole } from "@/lib/rbac";
import type { ActionResult } from "@/app/actions/auth";

const inviteSchema = z.object({
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  role: z.enum(["ADMIN", "TECH", "CONTRACTOR", "CLIENT_ADMIN", "CLIENT_USER"]),
  clientId: z.string().optional(),
});

const orgSettingsSchema = z.object({
  name: z.string().trim().min(2, "Le nom du studio est requis."),
  defaultHourlyRate: z.coerce.number().min(10).max(2000),
  weeklyCapacityHours: z.coerce.number().min(5).max(80),
});

export async function createInvitation(
  formData: FormData
): Promise<ActionResult<{ invitePath: string }>> {
  try {
    const ctx = await requireActionAuth("team:manage");

    const parsed = inviteSchema.safeParse({
      email: formData.get("email"),
      role: formData.get("role"),
      clientId: formData.get("clientId") || undefined,
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    if (isClientRole(parsed.data.role) && !parsed.data.clientId) {
      return {
        ok: false,
        error: "Sélectionnez l'entreprise cliente associée à cet accès portail.",
      };
    }

    if (parsed.data.clientId) {
      const client = await prisma.client.findFirst({
        where: { id: parsed.data.clientId, organizationId: ctx.organization.id },
      });
      if (!client) {
        return { ok: false, error: "Client introuvable." };
      }
    }

    const token = randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invitation = await prisma.invitation.create({
      data: {
        organizationId: ctx.organization.id,
        email: parsed.data.email,
        role: parsed.data.role,
        clientId: isClientRole(parsed.data.role) ? parsed.data.clientId ?? null : null,
        token,
        invitedById: ctx.user.id,
        expiresAt,
      },
    });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "INVITATION_CREATED",
      entityType: "Invitation",
      entityId: invitation.id,
      metadata: { email: invitation.email, role: invitation.role },
    });

    revalidatePath("/team");
    return { ok: true, data: { invitePath: `/invite/${token}` } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Impossible de créer l'invitation.",
    };
  }
}

export async function updateMemberRole(
  membershipId: string,
  role: OrgRole
): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("team:manage");

    const target = await prisma.membership.findFirst({
      where: { id: membershipId, organizationId: ctx.organization.id },
      include: { user: { select: { email: true } } },
    });

    if (!target) {
      return { ok: false, error: "Membre introuvable." };
    }

    if (isDemoOrganization(ctx.organization.slug) && isProtectedDemoEmail(target.user.email)) {
      return { ok: false, error: DEMO_PROTECTED_ERROR };
    }

    if (target.userId === ctx.user.id) {
      return { ok: false, error: "Vous ne pouvez pas modifier votre propre rôle." };
    }

    if ((target.role === "OWNER" || role === "OWNER") && ctx.membership.role !== "OWNER") {
      return {
        ok: false,
        error: "Seul le propriétaire peut modifier ou attribuer le rôle Owner.",
      };
    }

    await prisma.membership.update({
      where: { id: membershipId },
      data: { role },
    });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "MEMBER_ROLE_UPDATED",
      entityType: "Membership",
      entityId: membershipId,
      metadata: { from: target.role, to: role },
    });

    revalidatePath("/team");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur de mise à jour du rôle.",
    };
  }
}

export async function removeMember(membershipId: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("team:manage");

    const target = await prisma.membership.findFirst({
      where: { id: membershipId, organizationId: ctx.organization.id },
      include: { user: { select: { email: true } } },
    });
    if (!target) {
      return { ok: false, error: "Membre introuvable." };
    }
    if (isDemoOrganization(ctx.organization.slug) && isProtectedDemoEmail(target.user.email)) {
      return { ok: false, error: DEMO_PROTECTED_ERROR };
    }
    if (target.userId === ctx.user.id || target.role === "OWNER") {
      return { ok: false, error: "Impossible de révoquer le propriétaire de l'espace." };
    }

    await prisma.membership.delete({ where: { id: membershipId } });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "MEMBER_REMOVED",
      entityType: "Membership",
      entityId: membershipId,
      metadata: { role: target.role },
    });

    revalidatePath("/team");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de la révocation.",
    };
  }
}

export async function updateOrganizationSettings(formData: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("org:settings");

    if (isDemoOrganization(ctx.organization.slug)) {
      return { ok: false, error: DEMO_PROTECTED_ERROR };
    }

    const parsed = orgSettingsSchema.safeParse({
      name: formData.get("name"),
      defaultHourlyRate: formData.get("defaultHourlyRate"),
      weeklyCapacityHours: formData.get("weeklyCapacityHours"),
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Paramètres invalides." };
    }

    await prisma.organization.update({
      where: { id: ctx.organization.id },
      data: parsed.data,
    });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "ORG_SETTINGS_UPDATED",
      entityType: "Organization",
      entityId: ctx.organization.id,
    });

    revalidatePath("/team");
    revalidatePath("/workload");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur de sauvegarde.",
    };
  }
}
