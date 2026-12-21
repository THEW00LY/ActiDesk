import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileCheck2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePortalAuth } from "@/lib/auth";
import { hasPermission, isClientRole } from "@/lib/rbac";
import { PortalShell } from "@/components/layout/PortalShell";
import { QuoteDecisionButtons } from "@/components/portal/QuoteDecisionButtons";
import { PortalCommentForm } from "@/components/portal/PortalCommentForm";
import {
  PriorityPill,
  QuoteStatusPill,
  SlaPill,
  TicketStatusPill,
  TicketTypePill,
} from "@/components/ui/status-pills";
import { computeSlaState } from "@/lib/retainer";

export const dynamic = "force-dynamic";

export default async function PortalTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePortalAuth();
  const { id } = await params;

  const ticket = await prisma.ticket.findFirst({
    where: {
      id,
      organizationId: ctx.organization.id,
      ...(isClientRole(ctx.membership.role)
        ? {
            clientId: ctx.membership.clientId ?? "__none__",
            ...(ctx.membership.role === "CLIENT_USER" ? { authorId: ctx.user.id } : {}),
          }
        : {}),
    },
    include: {
      client: true,
      // SÉCURITÉ : ne jamais charger les notes internes sur le portail client
      comments: {
        where: { isInternal: false },
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true } } },
      },
    },
  });

  if (!ticket) notFound();

  const sla = computeSlaState({
    slaDueAt: ticket.slaDueAt,
    status: ticket.status,
    resolvedAt: ticket.resolvedAt,
  });

  const canApproveQuotes = hasPermission(ctx.membership.role, "tickets:approve_quote");

  return (
    <PortalShell
      orgName={ctx.organization.name}
      clientLabel={ticket.client.company || ticket.client.name}
      userName={ctx.user.name}
      role={ctx.membership.role}
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-3">
          <Link
            href="/portal"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour au portail
          </Link>

          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs text-zinc-400">#ACT-{ticket.number}</span>
              <TicketTypePill type={ticket.type} />
              <PriorityPill priority={ticket.priority} />
              <TicketStatusPill status={ticket.status} />
              <SlaPill label={sla.label} tone={sla.tone} />
              <QuoteStatusPill status={ticket.quoteStatus} />
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-950">
              {ticket.title}
            </h1>
          </div>
        </div>

        {/* Description */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5">
          <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-wrap">
            {ticket.description}
          </p>
        </div>

        {/* Quote Approval Card */}
        {ticket.quoteStatus !== "NONE" && (
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-indigo-700" />
                <span className="text-sm font-semibold text-zinc-950">
                  Devis hors-forfait :{" "}
                  <span className="font-mono">
                    {ticket.quoteAmount?.toLocaleString("fr-FR")} € HT
                  </span>{" "}
                  ({ticket.estimatedHours}h)
                </span>
              </div>
              <QuoteStatusPill status={ticket.quoteStatus} />
            </div>
            {ticket.quoteNote && (
              <p className="text-xs text-zinc-600 leading-relaxed">{ticket.quoteNote}</p>
            )}
            {ticket.quoteStatus === "PENDING" && canApproveQuotes && (
              <QuoteDecisionButtons ticketId={ticket.id} />
            )}
          </div>
        )}

        {/* Public Conversation */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 px-1">
            Échanges ({ticket.comments.length})
          </h2>

          {ticket.comments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500">
              Aucun échange pour le moment.
            </div>
          ) : (
            <div className="space-y-2.5">
              {ticket.comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-zinc-200/80 bg-white p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-900">
                      {c.author.name}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {new Date(c.createdAt).toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <PortalCommentForm ticketId={ticket.id} />
      </div>
    </PortalShell>
  );
}
