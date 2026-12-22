"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createSession,
  destroySession,
  getAuthContext,
  recordAuditLog,
} from "@/lib/auth";
import { isInternalRole } from "@/lib/rbac";
import { checkRateLimit } from "@/lib/rate-limit";

async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return h.get("x-real-ip") ?? "unknown";
}

const loginSchema = z.object({
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  password: z.string().min(1, "Le mot de passe est requis."),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères."),
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères."),
  organizationName: z
    .string()
    .trim()
    .min(2, "Le nom de votre studio ou entreprise est requis."),
});

const acceptInviteSchema = z.object({
  token: z.string().min(10),
  name: z.string().trim().min(2, "Votre nom est requis."),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères."),
});

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
  return base || "workspace";
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

export async function loginAction(formData: FormData): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Identifiants invalides." };
  }

  const { email, password } = parsed.data;
  const ip = await getClientIp();
  const limit = checkRateLimit(`auth:login:${ip}:${email}`, 10, 5 * 60_000);
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Trop de tentatives de connexion. Réessayez dans ${Math.ceil(limit.retryAfterSeconds / 60)} min.`,
    };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      memberships: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { ok: false, error: "Email ou mot de passe incorrect." };
  }

  const primaryMembership = user.memberships[0];
  if (!primaryMembership) {
    return { ok: false, error: "Aucun espace de travail associé à ce compte." };
  }

  await createSession(user.id, primaryMembership.organizationId);

  return {
    ok: true,
    data: {
      redirectTo: isInternalRole(primaryMembership.role) ? "/dashboard" : "/portal",
    },
  };
}

export async function registerAction(formData: FormData): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    organizationName: formData.get("organizationName"),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
  }

  const { name, email, password, organizationName } = parsed.data;
  const ip = await getClientIp();
  const limit = checkRateLimit(`auth:register:${ip}`, 5, 15 * 60_000);
  if (!limit.allowed) {
    return {
      ok: false,
      error: "Trop d'inscriptions depuis cette adresse. Réessayez dans quelques minutes.",
    };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false, error: "Un compte existe déjà avec cette adresse email." };
  }

  let slug = slugify(organizationName);
  const slugConflict = await prisma.organization.findUnique({ where: { slug } });
  if (slugConflict) {
    slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`;
  }

  const passwordHash = hashPassword(password);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name, email, passwordHash },
    });

    const org = await tx.organization.create({
      data: {
        name: organizationName,
        slug,
        defaultHourlyRate: 95,
        weeklyCapacityHours: 35,
      },
    });

    await tx.membership.create({
      data: {
        userId: user.id,
        organizationId: org.id,
        role: "OWNER",
        weeklyCapacityHours: 35,
      },
    });

    return { user, org };
  });

  await createSession(created.user.id, created.org.id);
  await recordAuditLog({
    organizationId: created.org.id,
    actorId: created.user.id,
    action: "ORGANIZATION_CREATED",
    entityType: "Organization",
    entityId: created.org.id,
  });

  return { ok: true, data: { redirectTo: "/dashboard" } };
}

export async function acceptInvitationAction(
  formData: FormData
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = acceptInviteSchema.safeParse({
    token: formData.get("token"),
    name: formData.get("name"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }

  const { token, name, password } = parsed.data;
  const invite = await prisma.invitation.findUnique({
    where: { token },
  });

  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return { ok: false, error: "Cette invitation est expirée ou déjà utilisée." };
  }

  const email = invite.email.toLowerCase();
  let user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash: hashPassword(password),
      },
    });
  }

  await prisma.$transaction([
    prisma.membership.upsert({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: invite.organizationId,
        },
      },
      update: {
        role: invite.role,
        clientId: invite.clientId,
      },
      create: {
        userId: user.id,
        organizationId: invite.organizationId,
        role: invite.role,
        clientId: invite.clientId,
        weeklyCapacityHours: isInternalRole(invite.role) ? 35 : 0,
      },
    }),
    prisma.invitation.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    }),
  ]);

  await createSession(user.id, invite.organizationId);
  await recordAuditLog({
    organizationId: invite.organizationId,
    actorId: user.id,
    action: "INVITATION_ACCEPTED",
    entityType: "Membership",
    entityId: user.id,
    metadata: { role: invite.role },
  });

  return {
    ok: true,
    data: {
      redirectTo: isInternalRole(invite.role) ? "/dashboard" : "/portal",
    },
  };
}

export async function logoutAction() {
  const ctx = await getAuthContext();
  if (ctx) {
    await destroySession();
  }
  redirect("/login");
}
