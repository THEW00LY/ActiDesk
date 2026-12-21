import type {
  OrgRole,
  ProjectStatus,
  QuoteStatus,
  TicketPriority,
  TicketStatus,
  TicketType,
} from "@prisma/client";
import { ROLE_META } from "@/lib/rbac";

const pillBase =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight whitespace-nowrap";

const PROJECT_STATUS_MAP: Record<ProjectStatus, { label: string; cls: string; dot: string }> = {
  PENDING: {
    label: "Planifié",
    cls: "bg-amber-50/80 text-amber-700 border-amber-200/80",
    dot: "bg-amber-500",
  },
  IN_PROGRESS: {
    label: "En cours",
    cls: "bg-indigo-50/80 text-indigo-700 border-indigo-200/80",
    dot: "bg-indigo-500",
  },
  COMPLETED: {
    label: "Terminé",
    cls: "bg-emerald-50/80 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  ARCHIVED: {
    label: "Archivé",
    cls: "bg-zinc-100 text-zinc-600 border-zinc-200",
    dot: "bg-zinc-400",
  },
};

export function ProjectStatusPill({ status }: { status: ProjectStatus | string }) {
  const cfg =
    PROJECT_STATUS_MAP[status as ProjectStatus] ?? PROJECT_STATUS_MAP.IN_PROGRESS;
  return (
    <span className={`${pillBase} ${cfg.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

const TICKET_STATUS_MAP: Record<TicketStatus, { label: string; cls: string; dot: string }> = {
  OPEN: {
    label: "Ouvert",
    cls: "bg-zinc-100 text-zinc-700 border-zinc-200/90",
    dot: "bg-zinc-500",
  },
  IN_PROGRESS: {
    label: "En cours",
    cls: "bg-indigo-50/80 text-indigo-700 border-indigo-200/80",
    dot: "bg-indigo-500",
  },
  WAITING_CLIENT: {
    label: "Attente client",
    cls: "bg-amber-50/80 text-amber-700 border-amber-200/80",
    dot: "bg-amber-500",
  },
  RESOLVED: {
    label: "Résolu",
    cls: "bg-emerald-50/80 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  CLOSED: {
    label: "Fermé",
    cls: "bg-zinc-50 text-zinc-500 border-zinc-200/70",
    dot: "bg-zinc-300",
  },
};

export function TicketStatusPill({ status }: { status: TicketStatus }) {
  const cfg = TICKET_STATUS_MAP[status] ?? TICKET_STATUS_MAP.OPEN;
  return (
    <span className={`${pillBase} ${cfg.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

const PRIORITY_MAP: Record<TicketPriority, { label: string; cls: string }> = {
  LOW: { label: "Basse", cls: "bg-zinc-50 text-zinc-600 border-zinc-200" },
  MEDIUM: { label: "Normale", cls: "bg-sky-50/70 text-sky-700 border-sky-200/80" },
  HIGH: { label: "Haute", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  URGENT: { label: "Urgente", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export function PriorityPill({ priority }: { priority: TicketPriority }) {
  const cfg = PRIORITY_MAP[priority] ?? PRIORITY_MAP.MEDIUM;
  return <span className={`${pillBase} ${cfg.cls}`}>{cfg.label}</span>;
}

const TYPE_MAP: Record<TicketType, { label: string; cls: string }> = {
  BUG: { label: "Bug", cls: "bg-zinc-50 text-zinc-700 border-zinc-200" },
  INCIDENT: { label: "Incident", cls: "bg-rose-50/70 text-rose-700 border-rose-200" },
  EVOLUTION: { label: "Évolution", cls: "bg-violet-50/80 text-violet-700 border-violet-200" },
  MAINTENANCE: { label: "Maintenance", cls: "bg-teal-50/80 text-teal-700 border-teal-200" },
};

export function TicketTypePill({ type }: { type: TicketType }) {
  const cfg = TYPE_MAP[type] ?? TYPE_MAP.BUG;
  return <span className={`${pillBase} ${cfg.cls}`}>{cfg.label}</span>;
}

const QUOTE_MAP: Record<QuoteStatus, { label: string; cls: string }> = {
  NONE: { label: "", cls: "" },
  PENDING: {
    label: "Devis en attente",
    cls: "bg-amber-50 text-amber-800 border-amber-300/80",
  },
  APPROVED: {
    label: "Devis validé",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  REJECTED: {
    label: "Devis refusé",
    cls: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export function QuoteStatusPill({ status }: { status: QuoteStatus }) {
  if (status === "NONE") return null;
  const cfg = QUOTE_MAP[status];
  return <span className={`${pillBase} ${cfg.cls}`}>{cfg.label}</span>;
}

export function RolePill({ role }: { role: OrgRole }) {
  const meta = ROLE_META[role];
  return <span className={`${pillBase} ${meta.tone}`}>{meta.shortLabel}</span>;
}

export function SlaPill({
  label,
  tone,
}: {
  label: string;
  tone: "ok" | "warning" | "breached" | "met" | "none";
}) {
  if (tone === "none") return null;
  const map = {
    ok: "bg-zinc-50 text-zinc-600 border-zinc-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    breached: "bg-rose-50 text-rose-700 border-rose-200",
    met: "bg-emerald-50 text-emerald-700 border-emerald-200",
  };
  return <span className={`${pillBase} font-mono tabular-nums ${map[tone]}`}>{label}</span>;
}
