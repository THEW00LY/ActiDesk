import { Activity, AlertTriangle, CheckCircle2, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { calculateWeeklyWorkload, type WorkloadProject } from "@/lib/engine/workload";

export const dynamic = "force-dynamic";

export default async function WorkloadPage() {
  const ctx = await requireInternalAuth("workload:view");
  const orgId = ctx.organization.id;

  const [projects, clients, openTickets, teamMembers] = await Promise.all([
    prisma.project.findMany({
      where: {
        organizationId: orgId,
        status: { in: ["IN_PROGRESS", "PENDING"] },
      },
      include: { client: { select: { company: true, name: true } } },
    }),
    prisma.client.findMany({
      where: {
        organizationId: orgId,
        contractType: "RETAINER_MONTHLY",
        monthlyHours: { gt: 0 },
      },
      select: { id: true, name: true, company: true, monthlyHours: true },
    }),
    prisma.ticket.findMany({
      where: {
        organizationId: orgId,
        status: { in: ["OPEN", "IN_PROGRESS"] },
        estimatedHours: { gt: 0 },
      },
      select: { id: true, number: true, title: true, estimatedHours: true, slaDueAt: true },
    }),
    prisma.membership.findMany({
      where: {
        organizationId: orgId,
        role: { in: ["OWNER", "ADMIN", "TECH"] },
      },
      include: { user: { select: { name: true } } },
    }),
  ]);

  const weeklyCapacityHours =
    teamMembers.reduce((sum, m) => sum + (m.weeklyCapacityHours || 0), 0) ||
    ctx.organization.weeklyCapacityHours;

  const now = new Date();
  const inFourWeeks = new Date(now);
  inFourWeeks.setDate(inFourWeeks.getDate() + 28);

  const items: WorkloadProject[] = [];

  for (const p of projects) {
    if (p.startDate && p.deadline && p.estimatedHours > 0) {
      items.push({
        id: `project:${p.id}`,
        name: `${p.name} (${p.client.company || p.client.name})`,
        estimatedHours: p.estimatedHours,
        startDate: p.startDate,
        endDate: p.deadline,
        kind: "project",
      });
    }
  }

  for (const c of clients) {
    items.push({
      id: `retainer:${c.id}`,
      name: `TMA récurrente · ${c.company || c.name}`,
      estimatedHours: c.monthlyHours,
      startDate: now,
      endDate: inFourWeeks,
      kind: "retainer",
    });
  }

  for (const t of openTickets) {
    const end = t.slaDueAt && t.slaDueAt > now ? t.slaDueAt : new Date(now.getTime() + 4 * 86400000);
    items.push({
      id: `ticket:${t.id}`,
      name: `#ACT-${t.number} · ${t.title}`,
      estimatedHours: t.estimatedHours ?? 0,
      startDate: now,
      endDate: end,
      kind: "ticket",
    });
  }

  const analysis = calculateWeeklyWorkload(items, { weeklyCapacityHours });
  const overloadedWeeks = analysis.weeks.filter((w) => w.isOverloaded).length;

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Capacité & Charge équipe
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Croisement automatique de vos projets planifiés, forfaits TMA récurrents et tickets estimés.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            title="Capacité hebdomadaire"
            value={`${weeklyCapacityHours}h`}
            description={`${teamMembers.length} membre(s) productif(s)`}
            icon={Users}
          />
          <StatCard
            title="Semaines en surcharge"
            value={overloadedWeeks}
            description={`Sur ${analysis.weeks.length} semaine(s) projetée(s)`}
            icon={overloadedWeeks > 0 ? AlertTriangle : CheckCircle2}
            tone={overloadedWeeks > 0 ? "danger" : "success"}
          />
          <StatCard
            title="Score de risque"
            value={`${analysis.overallRiskScore} / 100`}
            description={
              analysis.hasOverload
                ? "Rééquilibrage ou décalage conseillé"
                : "Marge disponible pour de nouveaux dossiers"
            }
            icon={Activity}
            tone={analysis.hasOverload ? "warning" : "success"}
          />
        </div>

        {analysis.weeks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center text-sm text-zinc-500">
            Ajoutez des dates et estimations d&apos;heures sur vos projets ou contrats TMA pour calculer votre charge.
          </div>
        ) : (
          <div className="space-y-3">
            {analysis.weeks.slice(0, 8).map((week) => {
              const pct = Math.round(week.utilizationRate * 100);
              const barColor = week.isOverloaded
                ? "bg-rose-500"
                : pct >= 85
                  ? "bg-amber-500"
                  : "bg-zinc-900";

              return (
                <div
                  key={week.weekKey}
                  className={`rounded-xl border bg-white p-5 space-y-3 ${
                    week.isOverloaded ? "border-rose-200" : "border-zinc-200/80"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-zinc-950 bg-zinc-100 rounded-md px-2 py-1">
                        {week.weekKey}
                      </span>
                      <span className="text-xs text-zinc-500">
                        Semaine du{" "}
                        {new Date(week.startDate).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "long",
                        })}
                      </span>
                      {week.isOverloaded && (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                          Surcharge
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-xs font-semibold text-zinc-900">
                      {week.totalHours}h{" "}
                      <span className="text-zinc-400 font-normal">
                        / {weeklyCapacityHours}h ({pct}%)
                      </span>
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor} transition-all`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {week.projectAllocations.map((alloc) => (
                      <span
                        key={alloc.projectId}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${
                          alloc.kind === "retainer"
                            ? "border-indigo-200/80 bg-indigo-50/40 text-indigo-800"
                            : alloc.kind === "ticket"
                              ? "border-amber-200/80 bg-amber-50/40 text-amber-800"
                              : "border-zinc-200 bg-zinc-50 text-zinc-700"
                        }`}
                      >
                        <span className="truncate max-w-[240px]">{alloc.projectName}</span>
                        <span className="font-mono font-semibold">{alloc.hours}h</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
