export interface WorkloadProject {
  id: string;
  name: string;
  estimatedHours: number;
  startDate: Date;
  endDate: Date;
  kind?: "project" | "retainer" | "ticket";
}

export interface CapacityConfig {
  weeklyCapacityHours: number;
}

export interface ProjectAllocation {
  projectId: string;
  projectName: string;
  hours: number;
  kind?: "project" | "retainer" | "ticket";
}

export interface WeeklyBucket {
  weekKey: string;
  startDate: Date;
  totalHours: number;
  utilizationRate: number;
  isOverloaded: boolean;
  projectAllocations: ProjectAllocation[];
}

export interface WorkloadAnalysis {
  weeks: WeeklyBucket[];
  hasOverload: boolean;
  overallRiskScore: number;
}

interface MondayTracker {
  monday: Date;
  allocations: ProjectAllocation[];
}

function toUtcMidnight(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function isWorkingDay(date: Date): boolean {
  const day = date.getUTCDay();
  return day !== 0 && day !== 6;
}

export function getStartOfWeek(date: Date): Date {
  const d = toUtcMidnight(date);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

/**
 * Retourne une clé ISO-8601 (ex: "2026-W45") stable sur les changements d'année.
 */
export function formatWeekKey(date: Date): string {
  const d = toUtcMidnight(date);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function calculateWeeklyWorkload(
  projects: WorkloadProject[],
  config: CapacityConfig
): WorkloadAnalysis {
  const bucketMap = new Map<string, MondayTracker>();
  const safeCapacity = Math.max(1, config.weeklyCapacityHours);

  if (projects.length === 0) {
    return { weeks: [], hasOverload: false, overallRiskScore: 0 };
  }

  for (const project of projects) {
    if (project.estimatedHours <= 0) continue;

    const start = toUtcMidnight(new Date(project.startDate));
    const end = toUtcMidnight(new Date(project.endDate));
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    if (end < start) continue;

    let workingDaysCount = 0;
    const counter = new Date(start);
    while (counter <= end) {
      if (isWorkingDay(counter)) {
        workingDaysCount++;
      }
      counter.setUTCDate(counter.getUTCDate() + 1);
    }
    workingDaysCount = Math.max(1, workingDaysCount);

    const dailyHours = project.estimatedHours / workingDaysCount;

    const current = new Date(start);
    while (current <= end) {
      if (isWorkingDay(current)) {
        const weekStart = getStartOfWeek(current);
        const weekKey = formatWeekKey(weekStart);

        if (!bucketMap.has(weekKey)) {
          bucketMap.set(weekKey, { monday: weekStart, allocations: [] });
        }
        const bucket = bucketMap.get(weekKey)!;
        const existing = bucket.allocations.find((a) => a.projectId === project.id);

        if (existing) {
          existing.hours += dailyHours;
        } else {
          bucket.allocations.push({
            projectId: project.id,
            projectName: project.name,
            hours: dailyHours,
            kind: project.kind,
          });
        }
      }
      current.setUTCDate(current.getUTCDate() + 1);
    }
  }

  const sortedKeys = Array.from(bucketMap.keys()).sort();

  let maxOverloadRatio = 0;
  let hasAnyOverload = false;

  const weeks: WeeklyBucket[] = sortedKeys.map((key) => {
    const item = bucketMap.get(key)!;
    const totalHours = item.allocations.reduce((sum, alloc) => sum + alloc.hours, 0);
    const utilizationRate = totalHours / safeCapacity;
    const isOverloaded = totalHours > safeCapacity;

    if (isOverloaded) {
      hasAnyOverload = true;
      const overloadRatio = (totalHours - safeCapacity) / safeCapacity;
      if (overloadRatio > maxOverloadRatio) {
        maxOverloadRatio = overloadRatio;
      }
    }

    return {
      weekKey: key,
      startDate: item.monday,
      totalHours: Math.round(totalHours * 10) / 10,
      utilizationRate,
      isOverloaded,
      projectAllocations: item.allocations.map((a) => ({
        ...a,
        hours: Math.round(a.hours * 10) / 10,
      })),
    };
  });

  const overallRiskScore = hasAnyOverload
    ? Math.min(100, Math.round(maxOverloadRatio * 100))
    : 0;

  return {
    weeks,
    hasOverload: hasAnyOverload,
    overallRiskScore,
  };
}
