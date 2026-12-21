import Link from "next/link";
import { Clock, FileCheck2, Inbox, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePortalAuth } from "@/lib/auth";
import { hasPermission, isClientRole, isInternalRole } from "@/lib/rbac";
import { PortalShell } from "@/components/layout/PortalShell";
import { CreateTicketDialog } from "@/components/tickets/CreateTicketDialog";
import { QuoteDecisionButtons } from "@/components/portal/QuoteDecisionButtons";
import { ClientReportPanel } from "@/components/clients/ClientReportPanel";
import {
  PriorityPill,
  QuoteStatusPill,
  SlaPill,
  TicketStatusPill,
  TicketTypePill,
} from "@/components/ui/status-pills";
import {
  CONTRACT_TYPE_LABELS,
  computeRetainerSummary,
  computeSlaState,
  formatHours,
} from "@/lib/retainer";

export const dynamic = "force-dynamic";

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const ctx = await requirePortalAuth();
  const { clientId: previewClientId } = await searchParams;
  const isInternalPreview = isInternalRole(ctx.membership.role);

  // Résolution du client affiché : strictement figé pour un utilisateur client, sélectionnable en aperçu interne
  const allClients = isInternalPreview
    ? await prisma.client.findMany({
        where: { organizationId: ctx.organization.id },
        select: { id: true, name: true, company: true },
        orderBy: { createdAt: "asc" },
      })
    : [];

  const targetClientId = isClientRole(ctx.membership.role)
    ? ctx.membership.clientId
    : previewClientId || allClients[0]?.id || null;

  if (!targetClientId) {
    return (
      <PortalShell
        orgName={ctx.organization.name}
        clientLabel="Portail"
        userName={ctx.user.name}
        role={ctx.membership.role}
      >
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-900">Aucun client configuré</p>
          <p className="text-xs text-zinc-500">
            Créez un client dans votre espace studio pour prévisualiser son portail.
          </p>
        </div>
      </PortalShell>
    );
  }

  const onlyOwnTickets = ctx.membership.role === "CLIENT_USER";
  const canSeeFinancials =
    hasPermission(ctx.membership.role, "portal:view_financials") || isInternalPreview;
  const canApproveQuotes = hasPermission(ctx.membership.role, "tickets:approve_quote");

  const client = await prisma.client.findFirst({
    where: { id: targetClientId, organizationId: ctx.organization.id },
    include: {
      timeEntries: {
        select: { minutes: true, isOutOfScope: true, loggedAt: true },
      },
      projects: {
        select: { id: true, name: true, clientId: true },
        orderBy: { name: "asc" },
      },
      tickets: {
        where: onlyOwnTickets ? { authorId: ctx.user.id } : undefined,
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!client) {
    return (
      <PortalShell
        orgName={ctx.organization.name}
        clientLabel="Portail"
        userName={ctx.user.name}
        role={ctx.membership.role}
      >
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
          Espace client introuvable.
        </div>
      </PortalShell>
    );
  }

  const retainer = computeRetainerSummary({
    contractType: client.contractType,
    monthlyHours: client.monthlyHours,
    timeEntries: client.timeEntries,
  });

  const pendingQuotes = client.tickets.filter((t) => t.quoteStatus === "PENDING");
  const clientLabel = client.company || client.name;

  return (
    <PortalShell
      orgName={ctx.organization.name}
      clientLabel={clientLabel}
      userName={ctx.user.name}
      role={ctx.membership.role}
    >
      <div className="space-y-7">
        {/* Preview client switcher for studio owners */}
        {isInternalPreview && allClients.length > 1 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-zinc-500">Client prévisualisé :</span>
            {allClients.map((c) => (
              <Link
                key={c.id}
                href={`/portal?clientId=${c.id}`}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  c.id === client.id
                    ? "bg-zinc-950 text-white"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                {c.company || c.name}
              </Link>
            ))}
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              Espace {clientLabel}
            </h1>
            <p className="text-sm text-zinc-500 mt-0.5">
              {onlyOwnTickets
                ? "Suivez l'avancement de vos demandes auprès de notre équipe."
                : "Suivi en temps réel de vos demandes, SLA et forfait TMA."}
            </p>
          </div>
          {!isInternalPreview && (
            <CreateTicketDialog projects={client.projects} isClientPortal />
          )}
        </div>

        {/* TMA Retainer Balance (CLIENT_ADMIN / Owner preview) */}
        {canSeeFinancials && (
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.025)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-500">
                  {CONTRACT_TYPE_LABELS[client.contractType]} · Engagement SLA{" "}
                  <span className="font-mono">{client.slaResponseHours}h</span>
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-semibold tracking-tight font-mono text-zinc-950">
                    {formatHours(retainer.usedInScopeHours)}
                  </span>
                  <span className="text-sm font-mono text-zinc-400">
                    / {formatHours(retainer.includedHours)} incluses
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right space-y-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-mono font-medium ${
                    retainer.status === "exceeded"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : retainer.status === "warning"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  {formatHours(retainer.remainingHours)} restantes
                </span>
                {retainer.usedOutOfScopeHours > 0 && (
                  <p className="text-xs font-mono text-indigo-600">
                    +{formatHours(retainer.usedOutOfScopeHours)} hors-forfait
                  </p>
                )}
              </div>
            </div>

            <div className="h-2.5 rounded-full bg-zinc-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  retainer.status === "exceeded"
                    ? "bg-rose-500"
                    : retainer.status === "warning"
                      ? "bg-amber-500"
                      : "bg-zinc-900"
                }`}
                style={{ width: `${Math.min(100, retainer.usagePercent)}%` }}
              />
            </div>
          </div>
        )}

        {/* Pending Out-of-Scope Quotes */}
        {canSeeFinancials && pendingQuotes.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5 text-indigo-600" />
              Validations hors-forfait en attente ({pendingQuotes.length})
            </h2>
            {pendingQuotes.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-xl border border-indigo-200/80 bg-indigo-50/30 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-indigo-700">
                      #ACT-{ticket.number}
                    </span>
                    <Link
                      href={`/portal/tickets/${ticket.id}`}
                      className="text-sm font-semibold text-zinc-950 hover:underline"
                    >
                      {ticket.title}
                    </Link>
                  </div>
                  {ticket.quoteNote && (
                    <p className="text-xs text-zinc-600 leading-relaxed">{ticket.quoteNote}</p>
                  )}
                  <p className="text-xs font-mono font-semibold text-zinc-950 pt-0.5">
                    Estimation : {ticket.estimatedHours}h ·{" "}
                    {ticket.quoteAmount?.toLocaleString("fr-FR")} € HT
                  </p>
                </div>

                {canApproveQuotes ? (
                  <QuoteDecisionButtons ticketId={ticket.id} />
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Validation réservée au Client Admin
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tickets List */}
        <section className="rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                {onlyOwnTickets ? "Mes demandes" : "Demandes & tickets"} ({client.tickets.length})
              </h2>
              <p className="text-xs text-zinc-500">
                Cliquez sur une demande pour suivre les échanges avec l&apos;équipe.
              </p>
            </div>
            <Inbox className="h-4 w-4 text-zinc-400" />
          </div>

          {client.tickets.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              Aucune demande enregistrée pour le moment.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {client.tickets.map((ticket) => {
                const sla = computeSlaState({
                  slaDueAt: ticket.slaDueAt,
                  status: ticket.status,
                  resolvedAt: ticket.resolvedAt,
                });
                return (
                  <Link
                    key={ticket.id}
                    href={`/portal/tickets/${ticket.id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-zinc-50/80 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-zinc-400">
                          #ACT-{ticket.number}
                        </span>
                        <span className="text-sm font-medium text-zinc-950">
                          {ticket.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <TicketTypePill type={ticket.type} />
                        <span>
                          Ouvert le{" "}
                          {new Date(ticket.createdAt).toLocaleDateString("fr-FR")}
                        </span>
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
        </section>

        {/* Executive AI Monthly Report for CLIENT_ADMIN */}
        {canSeeFinancials && (
          <ClientReportPanel clientId={client.id} clientLabel={clientLabel} />
        )}
      </div>
    </PortalShell>
  );
}
