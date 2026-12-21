import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  title: string;
  value: React.ReactNode;
  description?: string;
  icon: LucideIcon;
  tone?: "default" | "warning" | "danger" | "success";
};

const TONE_MAP = {
  default: "text-zinc-950",
  warning: "text-amber-700",
  danger: "text-rose-700",
  success: "text-emerald-700",
};

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  tone = "default",
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.025)] transition-colors hover:border-zinc-300/80">
      <div className="flex items-center justify-between pb-3">
        <p className="text-xs font-medium text-zinc-500">{title}</p>
        <Icon className="h-4 w-4 text-zinc-400" />
      </div>

      <div
        className={`text-2xl font-semibold tracking-tight font-mono tabular-nums ${TONE_MAP[tone]}`}
      >
        {value}
      </div>

      {description && <p className="text-xs text-zinc-500 mt-1.5">{description}</p>}
    </div>
  );
}
