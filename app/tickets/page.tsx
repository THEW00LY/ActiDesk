import Link from "next/link";
import { Inbox, Sparkles, Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import { CreateTicketDialog } from "@/components/tickets/CreateTicketDialog";
import {
  PriorityPill,
  QuoteStatusPill,
  SlaPill,
  TicketStatusPill,
  TicketTypePill,
} from "@/components/ui/status-pills";
import { computeSlaState, formatMinutes } from "@/lib/retainer";

export const dynamic = "force-dynamic";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const ctx = await requireInternalAuth();
  const { filter = "active" } = await searchParams;
  const orgId = ctx.organization.id;
  const isContractor = ctx.membership.role === "CONTRACTOR";

  const statusWhere =
    filter === "resolved"
      ? { status: { in: ["RESOLVED" as const, "CLOSED" as const] } }
      : filter === "out_of_scope"
        ? { isOutOfScope: true }
        : filter === "all"
          ? {}
          : { status: { in: ["OPEN" as const, "IN_PROGRESS" as const, "WAITING_CLIENT" as const] } };

  const [tickets, clients, projects, members] = await Promise.all([
    prisma.ticket.findMany({
      where: {
        organizationId: orgId,
        ...(isContractor ? { assigneeId: ctx.user.id } : {}),
        ...statusWhere,
      },
      include: {
        client: { select: { id: true, name: true, company: true } },
        assignee: { select: { id: true, name: true } },
        timeEntries: { select: { minutes: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.client.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
    }),
    prisma.project.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, clientId: true },
      orderBy: { name: "asc" },
    }),
    prisma.membership.findMany({
      where: {
        organizationId: orgId,
        role: { in: ["OWNER", "ADMIN", "TECH", "CONTRACTOR"] },
      },
      include: { user: { select: { id: true, name: true } } },
    }),
  ]);

  const tabs = [
    { key: "active", label: "Actifs" },
    { key: "out_of_scope", label: "Hors-forfait" },
    { key: "resolved", label: "Résolus" },
    { key: "all", label: "Tous" },
  ];

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">Tickets</h1>
            <p className="text-sm text-zinc-500 mt-0.5">
              {isContractor
                ? "Tickets qui vous sont assignés."
                : "Boîte de réception TMA, suivi SLA et demandes hors-forfait."}
            </p>
          </div>
          {!isContractor && (
            <CreateTicketDialog
              clients={clients}
              projects={projects}
              assignees={members.map((m) => m.user)}
            />
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 border-b border-zinc-200/80 pb-3 overflow-x-auto">
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <Link
                key={tab.key}
                href={`/tickets?filter=${tab.key}`}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {/* Ticket List */}
        {tickets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
            <Inbox className="mx-auto h-8 w-8 text-zinc-300" />
            <p className="mt-3 text-sm font-medium text-zinc-900">Aucun ticket dans cette vue</p>
            <p className="mt-1 text-xs text-zinc-500">
              Changez de filtre ou créez une nouvelle demande.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200/80 bg-white divide-y divide-zinc-100 overflow-hidden">
            {tickets.map((ticket) => {
              const totalMinutes = ticket.timeEntries.reduce((s, e) => s + e.minutes, 0);
              const sla = computeSlaState({
                slaDueAt: ticket.slaDueAt,
                status: ticket.status,
                resolvedAt: ticket.resolvedAt,
              });

              return (
                <Link
                  key={ticket.id}
                  href={`/tickets/${ticket.id}`}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-4 hover:bg-zinc-50/80 transition-colors"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-zinc-400">
                        #ACT-{ticket.number}
                      </span>
                      <span className="text-sm font-medium text-zinc-950">
                        {ticket.title}
                      </span>
                      {ticket.isOutOfScope && (
                        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                          Hors-forfait
                        </span>
                      )}
                      {ticket.aiScopeWarning && !ticket.isOutOfScope && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                          <Sparkles className="h-2.5 w-2.5" /> Alerte IA
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 text-xs text-zinc-500 flex-wrap">
                      <span className="font-medium text-zinc-700">
                        {ticket.client.company || ticket.client.name}
                      </span>
                      <span className="text-zinc-300">·</span>
                      <TicketTypePill type={ticket.type} />
                      {ticket.assignee && (
                        <>
                          <span className="text-zinc-300">·</span>
                          <span>{ticket.assignee.name}</span>
                        </>
                      )}
                      {totalMinutes > 0 && (
                        <>
                          <span className="text-zinc-300">·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-600">
                            <Clock className="h-3 w-3 text-zinc-400" />
                            {formatMinutes(totalMinutes)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <QuoteStatusPill status={ticket.quoteStatus} />
                    <SlaPill label={sla.label} tone={sla.tone} />
                    <PriorityPill priority={ticket.priority} />
                    <TicketStatusPill status={ticket.status} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
