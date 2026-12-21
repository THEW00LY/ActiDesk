"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import type { ContractType } from "@prisma/client";
import { deleteClient, updateClientContract } from "@/app/actions/clients";

interface ClientContractFormProps {
  client: {
    id: string;
    name: string;
    email: string;
    company: string | null;
    contractType: ContractType;
    monthlyHours: number;
    hourlyRate: number;
    slaResponseHours: number;
    contractScope: string | null;
  };
  canDelete: boolean;
}

export function ClientContractForm({ client, canDelete }: ClientContractFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const fd = new FormData(e.currentTarget);
    const res = await updateClientContract(client.id, fd);
    setSaving(false);

    if (!res.ok) {
      setMessage({ type: "err", text: res.error });
      return;
    }

    setMessage({ type: "ok", text: "Contrat mis à jour." });
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Supprimer ce client et toutes ses données associées ?")) return;
    setDeleting(true);
    const res = await deleteClient(client.id);
    if (!res.ok) {
      setMessage({ type: "err", text: res.error });
      setDeleting(false);
      return;
    }
    router.push("/clients");
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-zinc-200/80 bg-white p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-950">Paramètres du contrat TMA</h2>
        {canDelete && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Supprimer
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-zinc-600 font-medium">Type de contrat</span>
          <select
            name="contractType"
            defaultValue={client.contractType}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
          >
            <option value="RETAINER_MONTHLY">Forfait mensuel TMA</option>
            <option value="HOURS_BANK">Banque d&apos;heures</option>
            <option value="TIME_AND_MATERIALS">Régie (temps passé)</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-600 font-medium">Heures incluses / cycle</span>
          <input
            name="monthlyHours"
            type="number"
            step="0.5"
            min="0"
            defaultValue={client.monthlyHours}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-600 font-medium">Taux horaire (€ HT)</span>
          <input
            name="hourlyRate"
            type="number"
            min="0"
            defaultValue={client.hourlyRate}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-600 font-medium">SLA 1ère réponse (heures)</span>
          <input
            name="slaResponseHours"
            type="number"
            min="1"
            defaultValue={client.slaResponseHours}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono"
          />
        </label>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="text-zinc-600 font-medium">
          Périmètre inclus / exclu (référence pour le détecteur IA)
        </span>
        <textarea
          name="contractScope"
          rows={3}
          defaultValue={client.contractScope ?? ""}
          className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs leading-relaxed"
        />
      </label>

      {message && (
        <div
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
            message.type === "ok"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {message.type === "ok" ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Sauvegarde..." : "Enregistrer le contrat"}
        </button>
      </div>
    </form>
  );
}
