import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Clock, Inbox } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import {
  CONTRACT_TYPE_LABELS,
  computeRetainerSummary,
  formatHours,
} from "@/lib/retainer";
import { ClientContractForm } from "@/components/clients/ClientContractForm";
import { ClientReportPanel } from "@/components/clients/ClientReportPanel";
import { PriorityPill, TicketStatusPill } from "@/components/ui/status-pills";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireInternalAuth("clients:read");
  const { id } = await params;

  const client = await prisma.client.findFirst({
    where: { id, organizationId: ctx.organization.id },
    include: {
      timeEntries: {
        select: { minutes: true, isOutOfScope: true, loggedAt: true },
      },
      tickets: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      projects: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!client) notFound();

  const retainer = computeRetainerSummary({
    contractType: client.contractType,
    monthlyHours: client.monthlyHours,
    timeEntries: client.timeEntries,
  });

  const canManage = hasPermission(ctx.membership.role, "clients:manage");
  const canDelete = hasPermission(ctx.membership.role, "clients:delete");

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-6">
        <div className="space-y-2">
          <Link
            href="/clients"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour aux clients
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
                {client.company || client.name}
              </h1>
              <div className="flex items-center gap-3 text-xs text-zinc-500 mt-1 flex-wrap">
                <span>{client.name}</span>
                <span className="text-zinc-300">·</span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-zinc-400" />
                  {client.email}
                </span>
                <span className="text-zinc-300">·</span>
                <span>{CONTRACT_TYPE_LABELS[client.contractType]}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Retainer Summary Bar */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Clock className="h-4 w-4 text-zinc-400" />
              <span>Consommation du forfait TMA</span>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs">
              <span className="font-semibold text-zinc-950">
                {formatHours(retainer.usedInScopeHours)} / {formatHours(retainer.includedHours)}{" "}
                ({retainer.usagePercent}%)
              </span>
              {retainer.usedOutOfScopeHours > 0 && (
                <span className="text-indigo-600">
                  +{formatHours(retainer.usedOutOfScopeHours)} hors-forfait
                </span>
              )}
            </div>
          </div>
          <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${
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

        {/* AI Monthly Executive Report */}
        <ClientReportPanel
          clientId={client.id}
          clientLabel={client.company || client.name}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Contract Settings */}
          {canManage ? (
            <ClientContractForm
              client={{
                id: client.id,
                name: client.name,
                email: client.email,
                company: client.company,
                contractType: client.contractType,
                monthlyHours: client.monthlyHours,
                hourlyRate: client.hourlyRate,
                slaResponseHours: client.slaResponseHours,
                contractScope: client.contractScope,
              }}
              canDelete={canDelete}
            />
          ) : (
            <div className="rounded-xl border border-zinc-200/80 bg-white p-5 space-y-3">
              <h2 className="text-sm font-semibold text-zinc-950">Périmètre contractuel</h2>
              <p className="text-xs text-zinc-600 leading-relaxed">
                {client.contractScope || "Aucun périmètre renseigné."}
              </p>
              <p className="text-[11px] text-zinc-400">
                Modification réservée aux rôles Owner / Admin.
              </p>
            </div>
          )}

          {/* Recent Tickets */}
          <div className="rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-950">
                Tickets récents ({client.tickets.length})
              </h2>
              <Inbox className="h-4 w-4 text-zinc-400" />
            </div>

            {client.tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                Aucun ticket pour ce client.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {client.tickets.map((t) => (
                  <Link
                    key={t.id}
                    href={`/tickets/${t.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-zinc-400 mr-2">
                        #ACT-{t.number}
                      </span>
                      <span className="text-xs font-medium text-zinc-900 truncate">
                        {t.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <PriorityPill priority={t.priority} />
                      <TicketStatusPill status={t.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
