import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import { TeamManagerClient } from "@/components/team/TeamManagerClient";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const ctx = await requireInternalAuth("team:read");
  const orgId = ctx.organization.id;

  const [memberships, clients, invitations, auditLogs] = await Promise.all([
    prisma.membership.findMany({
      where: { organizationId: orgId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        client: { select: { name: true, company: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.client.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
    }),
    prisma.invitation.findMany({
      where: {
        organizationId: orgId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { client: { select: { name: true, company: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { organizationId: orgId },
      include: { actor: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Équipe, Rôles & Privilèges
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Gérez les permissions internes, les accès Portail Client et le journal d&apos;audit.
          </p>
        </div>

        <TeamManagerClient
          currentUserId={ctx.user.id}
          currentRole={ctx.membership.role}
          canManageTeam={hasPermission(ctx.membership.role, "team:manage")}
          canEditOrg={hasPermission(ctx.membership.role, "org:settings")}
          organization={{
            name: ctx.organization.name,
            defaultHourlyRate: ctx.organization.defaultHourlyRate,
            weeklyCapacityHours: ctx.organization.weeklyCapacityHours,
          }}
          members={memberships.map((m) => ({
            id: m.id,
            userId: m.user.id,
            name: m.user.name,
            email: m.user.email,
            role: m.role,
            clientLabel: m.client ? m.client.company || m.client.name : null,
          }))}
          clients={clients}
          pendingInvites={invitations.map((i) => ({
            id: i.id,
            email: i.email,
            role: i.role,
            token: i.token,
            clientLabel: i.client ? i.client.company || i.client.name : null,
          }))}
        />

        {/* Audit Log */}
        <div className="rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-100">
            <h2 className="text-sm font-semibold text-zinc-950">Journal d&apos;audit récent</h2>
            <p className="text-xs text-zinc-500">
              Traçabilité des validations devis, rôles et créations sensibles.
            </p>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500">Aucun événement.</div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] rounded bg-zinc-100 px-2 py-0.5 text-zinc-700">
                      {log.action}
                    </span>
                    <span className="text-zinc-600 truncate">
                      {log.actor?.name ?? "Système"} · {log.entityType}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                    {new Date(log.createdAt).toLocaleString("fr-FR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
