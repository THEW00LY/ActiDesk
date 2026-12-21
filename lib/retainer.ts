import type { ContractType, TicketStatus } from "@prisma/client";

export interface RetainerSummary {
  includedHours: number;
  usedInScopeHours: number;
  usedOutOfScopeHours: number;
  totalUsedHours: number;
  remainingHours: number;
  usagePercent: number;
  status: "ok" | "warning" | "exceeded";
}

export function getCurrentMonthBounds(referenceDate = new Date()): {
  start: Date;
  end: Date;
} {
  const start = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), 1, 0, 0, 0)
  );
  const end = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth() + 1,
      0,
      23,
      59,
      59,
      999
    )
  );
  return { start, end };
}

export function computeRetainerSummary(params: {
  contractType: ContractType;
  monthlyHours: number;
  timeEntries: { minutes: number; isOutOfScope: boolean; loggedAt: Date }[];
  now?: Date;
}): RetainerSummary {
  const { contractType, monthlyHours, timeEntries, now = new Date() } = params;
  const { start, end } = getCurrentMonthBounds(now);

  const relevantEntries =
    contractType === "RETAINER_MONTHLY"
      ? timeEntries.filter((e) => e.loggedAt >= start && e.loggedAt <= end)
      : timeEntries;

  const inScopeMinutes = relevantEntries
    .filter((e) => !e.isOutOfScope)
    .reduce((sum, e) => sum + e.minutes, 0);

  const outOfScopeMinutes = relevantEntries
    .filter((e) => e.isOutOfScope)
    .reduce((sum, e) => sum + e.minutes, 0);

  const usedInScopeHours = Math.round((inScopeMinutes / 60) * 10) / 10;
  const usedOutOfScopeHours = Math.round((outOfScopeMinutes / 60) * 10) / 10;
  const totalUsedHours = Math.round(((inScopeMinutes + outOfScopeMinutes) / 60) * 10) / 10;

  const includedHours = Math.max(0, monthlyHours);
  const remainingHours = Math.round(Math.max(0, includedHours - usedInScopeHours) * 10) / 10;
  const usagePercent =
    includedHours > 0 ? Math.round((usedInScopeHours / includedHours) * 100) : 0;

  let status: "ok" | "warning" | "exceeded" = "ok";
  if (includedHours > 0 && usagePercent >= 100) {
    status = "exceeded";
  } else if (includedHours > 0 && usagePercent >= 80) {
    status = "warning";
  }

  return {
    includedHours,
    usedInScopeHours,
    usedOutOfScopeHours,
    totalUsedHours,
    remainingHours,
    usagePercent,
    status,
  };
}

export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return "0 min";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}`;
}

export function formatHours(hours: number): string {
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
}

export function computeSlaState(params: {
  slaDueAt: Date | null;
  status: TicketStatus;
  resolvedAt: Date | null;
  now?: Date;
}): {
  label: string;
  tone: "ok" | "warning" | "breached" | "met" | "none";
} {
  const { slaDueAt, status, resolvedAt, now = new Date() } = params;
  if (!slaDueAt) {
    return { label: "Sans SLA", tone: "none" };
  }

  if (status === "RESOLVED" || status === "CLOSED") {
    const ref = resolvedAt ?? now;
    if (ref <= slaDueAt) {
      return { label: "SLA respecté", tone: "met" };
    }
    return { label: "SLA dépassé", tone: "breached" };
  }

  const diffMs = slaDueAt.getTime() - now.getTime();
  if (diffMs <= 0) {
    const overdueHours = Math.max(1, Math.round(Math.abs(diffMs) / 3600000));
    return { label: `En retard (${overdueHours}h)`, tone: "breached" };
  }

  const hoursLeft = diffMs / 3600000;
  if (hoursLeft <= 4) {
    const mins = Math.max(1, Math.round(diffMs / 60000));
    return {
      label: hoursLeft < 1 ? `${mins} min restantes` : `${Math.round(hoursLeft)}h restantes`,
      tone: "warning",
    };
  }

  if (hoursLeft < 24) {
    return { label: `${Math.round(hoursLeft)}h restantes`, tone: "ok" };
  }

  const daysLeft = Math.round(hoursLeft / 24);
  return { label: `${daysLeft}j restant${daysLeft > 1 ? "s" : ""}`, tone: "ok" };
}

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  RETAINER_MONTHLY: "Forfait mensuel TMA",
  HOURS_BANK: "Banque d'heures",
  TIME_AND_MATERIALS: "Régie (temps passé)",
};
