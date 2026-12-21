import Link from "next/link";
import {
  Inbox,
  AlertTriangle,
  Activity,
  FileCheck2,
  ArrowUpRight,
  Clock,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  PriorityPill,
  QuoteStatusPill,
  SlaPill,
  TicketStatusPill,
} from "@/components/ui/status-pills";
import { computeRetainerSummary, computeSlaState, formatHours } from "@/lib/retainer";
import { calculateWeeklyWorkload, type WorkloadProject } from "@/lib/engine/workload";
import { hasPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const ctx = await requireInternalAuth("dashboard:view");
  const { denied } = await searchParams;
  const orgId = ctx.organization.id;
  const isContractor = ctx.membership.role === "CONTRACTOR";

  const [tickets, clients, projects, internalMembers] = await Promise.all([
    prisma.ticket.findMany({
      where: {
        organizationId: orgId,
        ...(isContractor ? { assigneeId: ctx.user.id } : {}),
      },
      include: {
        client: { select: { id: true, name: true, company: true } },
        assignee: { select: { name: true } },
      },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    }),
    prisma.client.findMany({
      where: { organizationId: orgId },
      include: {
        timeEntries: {
          select: { minutes: true, isOutOfScope: true, loggedAt: true },
        },
        _count: {
          select: {
            tickets: { where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_CLIENT"] } } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.project.findMany({
      where: {
        organizationId: orgId,
        status: { in: ["IN_PROGRESS", "PENDING"] },
      },
      select: {
        id: true,
        name: true,
        estimatedHours: true,
        startDate: true,
        deadline: true,
      },
    }),
    prisma.membership.findMany({
      where: {
        organizationId: orgId,
        role: { in: ["OWNER", "ADMIN", "TECH"] },
      },
      select: { weeklyCapacityHours: true },
    }),
  ]);

  const activeTickets = tickets.filter(
    (t) => t.status === "OPEN" || t.status === "IN_PROGRESS" || t.status === "WAITING_CLIENT"
  );
  const pendingQuotes = tickets.filter((t) => t.quoteStatus === "PENDING");
  const pendingQuoteTotal = pendingQuotes.reduce((sum, t) => sum + (t.quoteAmount ?? 0), 0);

  const clientHealth = clients.map((client) => ({
    client,
    retainer: computeRetainerSummary({
      contractType: client.contractType,
      monthlyHours: client.monthlyHours,
      timeEntries: client.timeEntries,
    }),
  }));

  const atRiskRetainers = clientHealth.filter((c) => c.retainer.status !== "ok");

  const teamCapacity =
    internalMembers.reduce((sum, m) => sum + (m.weeklyCapacityHours || 0), 0) ||
    ctx.organization.weeklyCapacityHours;

  const workloadItems: WorkloadProject[] = projects
    .filter((p) => p.startDate && p.deadline && p.estimatedHours > 0)
    .map((p) => ({
      id: p.id,
      name: p.name,
      estimatedHours: p.estimatedHours,
      startDate: p.startDate!,
      endDate: p.deadline!,
      kind: "project",
    }));

  const workload = calculateWeeklyWorkload(workloadItems, {
    weeklyCapacityHours: teamCapacity,
  });

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              Bonjour, {ctx.user.name.split(" ")[0]}
            </h1>
            <p className="text-sm text-zinc-500 mt-1">
              Vue calme de vos tickets TMA, forfaits d&apos;heures et capacité équipe.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/tickets"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
            >
              Ouvrir la boîte tickets
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {denied === "1" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-800">
            Accès restreint : votre rôle actuel ne dispose pas des privilèges requis pour la page demandée.
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Tickets actifs"
            value={activeTickets.length}
            description={`${tickets.filter((t) => t.priority === "URGENT" && t.status !== "RESOLVED" && t.status !== "CLOSED").length} urgent(s) à traiter`}
            icon={Inbox}
          />
          <StatCard
            title="Forfaits à surveiller"
            value={atRiskRetainers.length}
            description="Clients ≥ 80% de leur enveloppe"
            icon={AlertTriangle}
            tone={atRiskRetainers.length > 0 ? "warning" : "success"}
          />
          <StatCard
            title="Devis hors-forfait"
            value={`${pendingQuoteTotal.toLocaleString("fr-FR")} €`}
            description={`${pendingQuotes.length} validation(s) client en attente`}
            icon={FileCheck2}
          />
          <StatCard
            title="Risque capacité"
            value={workload.hasOverload ? `${workload.overallRiskScore}%` : "Fluide"}
            description={`Capacité studio : ${teamCapacity}h / sem.`}
            icon={Activity}
            tone={workload.hasOverload ? "danger" : "success"}
          />
        </div>

        {/* Two-column main content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Active Tickets */}
          <section className="lg:col-span-2 rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950">Tickets prioritaires</h2>
                <p className="text-xs text-zinc-500">Suivi SLA et demandes en cours</p>
              </div>
              <Link
                href="/tickets"
                className="text-xs font-medium text-zinc-600 hover:text-zinc-950 inline-flex items-center gap-1"
              >
                Tout voir <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {activeTickets.length === 0 ? (
              <div className="p-10 text-center text-sm text-zinc-500">
                Aucun ticket actif. Tout est sous contrôle.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {activeTickets.slice(0, 6).map((ticket) => {
                  const sla = computeSlaState({
                    slaDueAt: ticket.slaDueAt,
                    status: ticket.status,
                    resolvedAt: ticket.resolvedAt,
                  });
                  return (
                    <Link
                      key={ticket.id}
                      href={`/tickets/${ticket.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-zinc-50/80 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] text-zinc-400">
                            #ACT-{ticket.number}
                          </span>
                          <span className="text-sm font-medium text-zinc-950 truncate">
                            {ticket.title}
                          </span>
                          {ticket.aiScopeWarning && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                              <Sparkles className="h-2.5 w-2.5" /> Scope
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-zinc-500">
                          <span>{ticket.client.company || ticket.client.name}</span>
                          {ticket.assignee && (
                            <>
                              <span className="text-zinc-300">·</span>
                              <span>{ticket.assignee.name}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <QuoteStatusPill status={ticket.quoteStatus} />
                        <PriorityPill priority={ticket.priority} />
                        <SlaPill label={sla.label} tone={sla.tone} />
                        <TicketStatusPill status={ticket.status} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Retainer Health */}
          <section className="rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950">Forfaits TMA</h2>
                <p className="text-xs text-zinc-500">Consommation du cycle en cours</p>
              </div>
              {hasPermission(ctx.membership.role, "clients:read") && (
                <Link
                  href="/clients"
                  className="text-xs font-medium text-zinc-600 hover:text-zinc-950 inline-flex items-center gap-1"
                >
                  Clients <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>

            {clientHealth.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                Ajoutez votre premier client pour suivre son forfait.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {clientHealth.map(({ client, retainer }) => {
                  const barColor =
                    retainer.status === "exceeded"
                      ? "bg-rose-500"
                      : retainer.status === "warning"
                        ? "bg-amber-500"
                        : "bg-zinc-900";

                  return (
                    <Link
                      key={client.id}
                      href={`/clients/${client.id}`}
                      className="block px-5 py-4 hover:bg-zinc-50/80 transition-colors space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-950 truncate">
                            {client.company || client.name}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {client._count.tickets} ticket(s) actif(s) · SLA {client.slaResponseHours}h
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-semibold text-zinc-900 shrink-0">
                          {formatHours(retainer.usedInScopeHours)}
                          <span className="text-zinc-400 font-normal">
                            /{formatHours(retainer.includedHours)}
                          </span>
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColor} transition-all`}
                          style={{ width: `${Math.min(100, retainer.usagePercent)}%` }}
                        />
                      </div>

                      {retainer.usedOutOfScopeHours > 0 && (
                        <p className="flex items-center gap-1 text-[11px] text-indigo-600 font-mono">
                          <Clock className="h-3 w-3" />+{formatHours(retainer.usedOutOfScopeHours)}{" "}
                          hors-forfait
                        </p>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
