"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserPlus,
  Copy,
  Check,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Shield,
} from "lucide-react";
import type { OrgRole } from "@prisma/client";
import {
  createInvitation,
  removeMember,
  updateMemberRole,
  updateOrganizationSettings,
} from "@/app/actions/team";
import { ROLE_META } from "@/lib/rbac";
import { RolePill } from "@/components/ui/status-pills";
import { copyToClipboard } from "@/lib/clipboard";

interface TeamManagerClientProps {
  currentUserId: string;
  currentRole: OrgRole;
  canManageTeam: boolean;
  canEditOrg: boolean;
  organization: {
    name: string;
    defaultHourlyRate: number;
    weeklyCapacityHours: number;
  };
  members: {
    id: string;
    userId: string;
    name: string;
    email: string;
    role: OrgRole;
    clientLabel: string | null;
  }[];
  clients: { id: string; name: string; company: string | null }[];
  pendingInvites: {
    id: string;
    email: string;
    role: OrgRole;
    token: string;
    clientLabel: string | null;
  }[];
}

export function TeamManagerClient({
  currentUserId,
  currentRole,
  canManageTeam,
  canEditOrg,
  organization,
  members,
  clients,
  pendingInvites,
}: TeamManagerClientProps) {
  const router = useRouter();
  const [inviteRole, setInviteRole] = useState<OrgRole>("TECH");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orgSaved, setOrgSaved] = useState(false);

  const isClientInvite = inviteRole === "CLIENT_ADMIN" || inviteRole === "CLIENT_USER";

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setCreatedLink(null);
    setInviteLoading(true);

    const form = e.currentTarget;
    const fd = new FormData(form);
    const res = await createInvitation(fd);
    setInviteLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    setCreatedLink(`${origin}${res.data?.invitePath ?? ""}`);
    form.reset();
    router.refresh();
  }

  async function handleRoleChange(membershipId: string, role: OrgRole) {
    setError(null);
    const res = await updateMemberRole(membershipId, role);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  async function handleRemove(membershipId: string) {
    if (!confirm("Révoquer l'accès de ce membre ?")) return;
    setError(null);
    const res = await removeMember(membershipId);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  async function handleOrgSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setOrgSaved(false);
    const fd = new FormData(e.currentTarget);
    const res = await updateOrganizationSettings(fd);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOrgSaved(true);
    router.refresh();
  }

  async function copyLink(path: string, key: string) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const ok = await copyToClipboard(path.startsWith("http") ? path : `${origin}${path}`);
    if (ok) {
      setCopiedToken(key);
      setTimeout(() => setCopiedToken(null), 2000);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Members Table */}
      <div className="rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">
              Membres & Accès Portail ({members.length})
            </h2>
            <p className="text-xs text-zinc-500">
              Contrôle d&apos;accès basé sur les rôles (RBAC) interne et client.
            </p>
          </div>
          <Shield className="h-4 w-4 text-zinc-400" />
        </div>

        <div className="divide-y divide-zinc-100">
          {members.map((m) => {
            const isSelf = m.userId === currentUserId;
            const canEditThisMember =
              canManageTeam &&
              !isSelf &&
              (m.role !== "OWNER" || currentRole === "OWNER");

            return (
              <div
                key={m.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-950">{m.name}</span>
                    {isSelf && (
                      <span className="text-[10px] font-mono text-zinc-400">(vous)</span>
                    )}
                    {m.clientLabel && (
                      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600">
                        Portail · {m.clientLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500">{m.email}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {canEditThisMember ? (
                    <select
                      defaultValue={m.role}
                      onChange={(e) => handleRoleChange(m.id, e.target.value as OrgRole)}
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800"
                    >
                      {currentRole === "OWNER" && <option value="OWNER">Owner</option>}
                      <option value="ADMIN">Admin</option>
                      <option value="TECH">Tech / Dev</option>
                      <option value="CONTRACTOR">Sous-traitant</option>
                      <option value="CLIENT_ADMIN">Client Admin</option>
                      <option value="CLIENT_USER">Client Utilisateur</option>
                    </select>
                  ) : (
                    <RolePill role={m.role} />
                  )}

                  {canEditThisMember && m.role !== "OWNER" && (
                    <button
                      type="button"
                      onClick={() => handleRemove(m.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                      aria-label="Révoquer l'accès"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invite & Org Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {canManageTeam && (
          <div className="rounded-xl border border-zinc-200/80 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-zinc-600" />
              <h2 className="text-sm font-semibold text-zinc-950">
                Inviter un collaborateur ou un client
              </h2>
            </div>

            <form onSubmit={handleInvite} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Email *</label>
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="nouveau@client.fr"
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Rôle attribué</label>
                <select
                  name="role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="ADMIN">Admin — Gestion complète</option>
                  <option value="TECH">Tech / Dev — Tickets, chrono & IA</option>
                  <option value="CONTRACTOR">Sous-traitant — Tickets assignés uniquement</option>
                  <option value="CLIENT_ADMIN">Client Admin — Portail + validation devis</option>
                  <option value="CLIENT_USER">Client Utilisateur — Portail restreint</option>
                </select>
                <p className="text-[11px] text-zinc-500 pt-0.5">
                  {ROLE_META[inviteRole].description}
                </p>
              </div>

              {isClientInvite && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Entreprise cliente *
                  </label>
                  <select
                    name="clientId"
                    required
                    defaultValue=""
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="" disabled>
                      Sélectionnez un client
                    </option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company || c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={inviteLoading}
                className="w-full rounded-lg bg-zinc-950 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
              >
                {inviteLoading ? "Génération..." : "Générer le lien d'invitation"}
              </button>
            </form>

            {createdLink && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                <p className="text-xs font-medium text-emerald-800">
                  Lien d&apos;invitation généré (valable 7 jours) :
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-white px-2 py-1 text-[11px] text-zinc-700 border border-emerald-200">
                    {createdLink}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyLink(createdLink, "new")}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
                  >
                    {copiedToken === "new" ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Copier
                  </button>
                </div>
              </div>
            )}

            {pendingInvites.length > 0 && (
              <div className="pt-2 border-t border-zinc-100 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Invitations en attente
                </p>
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="text-zinc-800 truncate">{inv.email}</span>
                      <span className="ml-2">
                        <RolePill role={inv.role} />
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyLink(`/invite/${inv.token}`, inv.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-50 cursor-pointer shrink-0"
                    >
                      {copiedToken === inv.id ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      Lien
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Org settings (OWNER only) */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-950">Paramètres du studio</h2>
          {canEditOrg ? (
            <form onSubmit={handleOrgSettings} className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-600 font-medium">Nom du studio</span>
                <input
                  name="name"
                  type="text"
                  required
                  defaultValue={organization.name}
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-600 font-medium">Taux horaire par défaut (€)</span>
                  <input
                    name="defaultHourlyRate"
                    type="number"
                    min="10"
                    defaultValue={organization.defaultHourlyRate}
                    className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-600 font-medium">Capacité hebdo / pers. (h)</span>
                  <input
                    name="weeklyCapacityHours"
                    type="number"
                    min="5"
                    max="80"
                    defaultValue={organization.weeklyCapacityHours}
                    className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono"
                  />
                </label>
              </div>

              {orgSaved && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Paramètres enregistrés.
                </div>
              )}

              <button
                type="submit"
                className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
              >
                Enregistrer
              </button>
            </form>
          ) : (
            <p className="text-xs text-zinc-500 leading-relaxed">
              Les paramètres globaux du studio (nom, tarifs par défaut et capacité) sont réservés au
              rôle <strong className="text-zinc-900">Owner</strong>.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
