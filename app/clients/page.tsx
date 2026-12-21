import Link from "next/link";
import { Building2, Mail, ArrowUpRight, Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import { CreateClientDialog } from "@/components/clients/CreateClientDialog";
import {
  CONTRACT_TYPE_LABELS,
  computeRetainerSummary,
  formatHours,
} from "@/lib/retainer";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const ctx = await requireInternalAuth("clients:read");
  const canManage = hasPermission(ctx.membership.role, "clients:manage");

  const clients = await prisma.client.findMany({
    where: { organizationId: ctx.organization.id },
    include: {
      timeEntries: {
        select: { minutes: true, isOutOfScope: true, loggedAt: true },
      },
      _count: {
        select: {
          projects: true,
          tickets: { where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_CLIENT"] } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              Clients & Contrats TMA
            </h1>
            <p className="text-sm text-zinc-500 mt-0.5">
              Suivez les forfaits d&apos;heures, engagements SLA et périmètres contractuels.
            </p>
          </div>
          {canManage && (
            <CreateClientDialog defaultHourlyRate={ctx.organization.defaultHourlyRate} />
          )}
        </div>

        {clients.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
            <Building2 className="mx-auto h-8 w-8 text-zinc-300" />
            <p className="mt-3 text-sm font-medium text-zinc-900">Aucun client</p>
            <p className="mt-1 text-xs text-zinc-500">
              Ajoutez votre premier client pour suivre son forfait TMA.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {clients.map((client) => {
              const retainer = computeRetainerSummary({
                contractType: client.contractType,
                monthlyHours: client.monthlyHours,
                timeEntries: client.timeEntries,
              });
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
                  className="group rounded-xl border border-zinc-200/80 bg-white p-5 hover:border-zinc-300 transition-all flex flex-col justify-between gap-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-zinc-950 truncate group-hover:text-indigo-600 transition-colors">
                          {client.company || client.name}
                        </h2>
                        <p className="text-xs text-zinc-500 truncate mt-0.5">
                          {client.company ? client.name : CONTRACT_TYPE_LABELS[client.contractType]}
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-zinc-300 group-hover:text-zinc-700 shrink-0 transition-colors" />
                    </div>

                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <Mail className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{client.email}</span>
                    </div>

                    {/* Retainer Progress */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-500">
                          {CONTRACT_TYPE_LABELS[client.contractType]}
                        </span>
                        <span className="font-mono font-semibold text-zinc-900">
                          {formatHours(retainer.usedInScopeHours)}
                          <span className="text-zinc-400 font-normal">
                            /{formatHours(retainer.includedHours)}
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${Math.min(100, retainer.usagePercent)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-zinc-100 text-[11px] font-mono text-zinc-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-zinc-400" />
                      SLA {client.slaResponseHours}h
                    </span>
                    <span>
                      {client._count.tickets} ticket(s) · {client.hourlyRate} €/h
                    </span>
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
