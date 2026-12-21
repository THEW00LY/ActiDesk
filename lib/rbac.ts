import type { OrgRole } from "@prisma/client";

export type Permission =
  | "dashboard:view"
  | "clients:read"
  | "clients:manage"
  | "clients:delete"
  | "projects:read"
  | "projects:manage"
  | "tickets:read_all"
  | "tickets:read_assigned"
  | "tickets:manage"
  | "tickets:internal_notes"
  | "tickets:propose_quote"
  | "tickets:approve_quote"
  | "time:log"
  | "workload:view"
  | "team:read"
  | "team:manage"
  | "org:settings"
  | "ai:use"
  | "portal:access"
  | "portal:view_all_company_tickets"
  | "portal:view_financials";

const ROLE_PERMISSIONS: Record<OrgRole, readonly Permission[]> = {
  OWNER: [
    "dashboard:view",
    "clients:read",
    "clients:manage",
    "clients:delete",
    "projects:read",
    "projects:manage",
    "tickets:read_all",
    "tickets:manage",
    "tickets:internal_notes",
    "tickets:propose_quote",
    "time:log",
    "workload:view",
    "team:read",
    "team:manage",
    "org:settings",
    "ai:use",
    "portal:access",
  ],
  ADMIN: [
    "dashboard:view",
    "clients:read",
    "clients:manage",
    "clients:delete",
    "projects:read",
    "projects:manage",
    "tickets:read_all",
    "tickets:manage",
    "tickets:internal_notes",
    "tickets:propose_quote",
    "time:log",
    "workload:view",
    "team:read",
    "team:manage",
    "ai:use",
    "portal:access",
  ],
  TECH: [
    "dashboard:view",
    "clients:read",
    "projects:read",
    "projects:manage",
    "tickets:read_all",
    "tickets:manage",
    "tickets:internal_notes",
    "time:log",
    "workload:view",
    "team:read",
    "ai:use",
  ],
  CONTRACTOR: [
    "dashboard:view",
    "projects:read",
    "tickets:read_assigned",
    "tickets:manage",
    "tickets:internal_notes",
    "time:log",
  ],
  CLIENT_ADMIN: [
    "portal:access",
    "portal:view_all_company_tickets",
    "portal:view_financials",
    "tickets:approve_quote",
  ],
  CLIENT_USER: ["portal:access"],
};

export const INTERNAL_ROLES: readonly OrgRole[] = [
  "OWNER",
  "ADMIN",
  "TECH",
  "CONTRACTOR",
];

export const CLIENT_ROLES: readonly OrgRole[] = ["CLIENT_ADMIN", "CLIENT_USER"];

export function isInternalRole(role: OrgRole): boolean {
  return INTERNAL_ROLES.includes(role);
}

export function isClientRole(role: OrgRole): boolean {
  return CLIENT_ROLES.includes(role);
}

export function hasPermission(role: OrgRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_META: Record<
  OrgRole,
  { label: string; shortLabel: string; description: string; tone: string }
> = {
  OWNER: {
    label: "Propriétaire",
    shortLabel: "Owner",
    description: "Accès complet : paramètres, tarifs, équipe, clients et audit.",
    tone: "bg-zinc-900 text-white border-zinc-900",
  },
  ADMIN: {
    label: "Administrateur",
    shortLabel: "Admin",
    description: "Gère les clients, contrats, devis hors-forfait et l'équipe.",
    tone: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  TECH: {
    label: "Technicien / Dev",
    shortLabel: "Tech",
    description: "Traite les tickets, saisit son temps et utilise le copilote IA.",
    tone: "bg-sky-50 text-sky-700 border-sky-200",
  },
  CONTRACTOR: {
    label: "Sous-traitant",
    shortLabel: "Externe",
    description: "Accès limité uniquement aux tickets qui lui sont assignés.",
    tone: "bg-amber-50 text-amber-700 border-amber-200",
  },
  CLIENT_ADMIN: {
    label: "Client Admin",
    shortLabel: "Client Admin",
    description: "Portail client complet : solde TMA, tous les tickets et validation devis.",
    tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CLIENT_USER: {
    label: "Client Utilisateur",
    shortLabel: "Client",
    description: "Portail client restreint : crée et suit uniquement ses propres demandes.",
    tone: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
};
