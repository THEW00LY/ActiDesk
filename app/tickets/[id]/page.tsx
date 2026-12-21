import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import {
  PriorityPill,
  SlaPill,
  TicketStatusPill,
  TicketTypePill,
} from "@/components/ui/status-pills";
import { computeSlaState } from "@/lib/retainer";
import { TicketDetailClient } from "@/components/tickets/TicketDetailClient";

export const dynamic = "force-dynamic";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireInternalAuth();
  const { id } = await params;

  const [ticket, members] = await Promise.all([
    prisma.ticket.findFirst({
      where: {
        id,
        organizationId: ctx.organization.id,
        ...(ctx.membership.role === "CONTRACTOR" ? { assigneeId: ctx.user.id } : {}),
      },
      include: {
        client: true,
        project: true,
        comments: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { name: true } } },
        },
        timeEntries: {
          orderBy: { loggedAt: "desc" },
          include: { user: { select: { name: true } } },
        },
      },
    }),
    prisma.membership.findMany({
      where: {
        organizationId: ctx.organization.id,
        role: { in: ["OWNER", "ADMIN", "TECH", "CONTRACTOR"] },
      },
      include: { user: { select: { id: true, name: true } } },
    }),
  ]);

  if (!ticket) notFound();

  const sla = computeSlaState({
    slaDueAt: ticket.slaDueAt,
    status: ticket.status,
    resolvedAt: ticket.resolvedAt,
  });

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-6">
        <div className="space-y-3">
          <Link
            href="/tickets"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour aux tickets
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-medium text-zinc-400">
                  #ACT-{ticket.number}
                </span>
                <TicketTypePill type={ticket.type} />
                <PriorityPill priority={ticket.priority} />
                <TicketStatusPill status={ticket.status} />
                <SlaPill label={sla.label} tone={sla.tone} />
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-950">
                {ticket.title}
              </h1>
              <p className="text-xs text-zinc-500">
                Client :{" "}
                <Link
                  href={`/clients/${ticket.client.id}`}
                  className="font-medium text-zinc-800 hover:underline"
                >
                  {ticket.client.company || ticket.client.name}
                </Link>
                {ticket.project && <> · Projet : {ticket.project.name}</>}
              </p>
            </div>
          </div>
        </div>

        <TicketDetailClient
          ticket={{
            id: ticket.id,
            number: ticket.number,
            title: ticket.title,
            description: ticket.description,
            type: ticket.type,
            priority: ticket.priority,
            status: ticket.status,
            assigneeId: ticket.assigneeId,
            estimatedHours: ticket.estimatedHours,
            isOutOfScope: ticket.isOutOfScope,
            quoteAmount: ticket.quoteAmount,
            quoteStatus: ticket.quoteStatus,
            quoteNote: ticket.quoteNote,
            aiSummary: ticket.aiSummary,
            aiScopeWarning: ticket.aiScopeWarning,
            clientHourlyRate: ticket.client.hourlyRate,
          }}
          comments={ticket.comments.map((c) => ({
            id: c.id,
            body: c.body,
            isInternal: c.isInternal,
            createdAt: c.createdAt.toISOString(),
            authorName: c.author.name,
          }))}
          timeEntries={ticket.timeEntries.map((t) => ({
            id: t.id,
            minutes: t.minutes,
            description: t.description,
            isOutOfScope: t.isOutOfScope,
            userName: t.user.name,
            loggedAt: t.loggedAt.toISOString(),
          }))}
          assignees={members.map((m) => m.user)}
          canProposeQuote={hasPermission(ctx.membership.role, "tickets:propose_quote")}
          canUseAI={hasPermission(ctx.membership.role, "ai:use")}
        />
      </div>
    </WorkspaceLayout>
  );
}
