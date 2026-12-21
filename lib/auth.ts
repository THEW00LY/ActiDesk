import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { Client, Membership, Organization, Prisma, User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  hasPermission,
  isClientRole,
  isInternalRole,
  type Permission,
} from "@/lib/rbac";

export const SESSION_COOKIE_NAME = "actidesk_session";
const SESSION_TTL_DAYS = 30;

export interface AuthContext {
  user: Pick<User, "id" | "email" | "name">;
  membership: Membership;
  organization: Organization;
  client: Client | null;
  sessionId: string;
}

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function createSession(userId: string, activeOrgId?: string) {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      activeOrgId: activeOrgId ?? null,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.APP_URL?.startsWith("https"),
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          memberships: {
            include: {
              organization: true,
              client: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  const memberships = session.user.memberships;
  if (memberships.length === 0) return null;

  const activeMembership =
    memberships.find((m) => m.organizationId === session.activeOrgId) ??
    memberships[0];

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    },
    membership: activeMembership,
    organization: activeMembership.organization,
    client: activeMembership.client,
    sessionId: session.id,
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}

export async function requireInternalAuth(
  permission?: Permission
): Promise<AuthContext> {
  const ctx = await requireAuth();

  if (isClientRole(ctx.membership.role)) {
    redirect("/portal");
  }

  if (permission && !hasPermission(ctx.membership.role, permission)) {
    redirect("/dashboard?denied=1");
  }

  return ctx;
}

export async function requirePortalAuth(): Promise<AuthContext> {
  const ctx = await requireAuth();
  if (!hasPermission(ctx.membership.role, "portal:access")) {
    redirect("/dashboard");
  }
  return ctx;
}

export async function requireActionAuth(
  permission?: Permission
): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }
  if (permission && !hasPermission(ctx.membership.role, permission)) {
    throw new Error("Vous n'avez pas les privilèges requis pour cette action.");
  }
  return ctx;
}

export async function requireApiAuth(
  permission?: Permission
): Promise<{ ctx: AuthContext } | { error: NextResponse }> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      error: NextResponse.json(
        { error: "Authentification requise." },
        { status: 401 }
      ),
    };
  }
  if (permission && !hasPermission(ctx.membership.role, permission)) {
    return {
      error: NextResponse.json(
        { error: "Privilèges insuffisants pour cette ressource." },
        { status: 403 }
      ),
    };
  }
  return { ctx };
}

export function getDefaultHomePath(ctx: AuthContext): string {
  return isInternalRole(ctx.membership.role) ? "/dashboard" : "/portal";
}

export async function recordAuditLog(params: {
  organizationId: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}) {
  await prisma.auditLog
    .create({
      data: {
        organizationId: params.organizationId,
        actorId: params.actorId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        metadata: params.metadata,
      },
    })
    .catch((err) => {
      console.error("AuditLog write failed:", err);
    });
}
