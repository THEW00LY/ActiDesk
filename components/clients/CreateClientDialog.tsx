"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createClient } from "@/app/actions/clients";

export function CreateClientDialog({ defaultHourlyRate = 95 }: { defaultHourlyRate?: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    const form = event.currentTarget;
    const formData = new FormData(form);

    const res = await createClient(formData);
    setIsLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setOpen(false);
    form.reset();
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors cursor-pointer">
        <Plus className="h-3.5 w-3.5" />
        Nouveau client
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            Ajouter un client & contrat TMA
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            Définissez son enveloppe d&apos;heures, son SLA et son périmètre contractuel.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="name" className="text-xs font-medium text-zinc-700">
                Contact principal *
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="Ex: Claire Delacroix"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="company" className="text-xs font-medium text-zinc-700">
                Entreprise
              </label>
              <input
                id="company"
                name="company"
                type="text"
                placeholder="Ex: Lumina Retail"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="email" className="text-xs font-medium text-zinc-700">
                Email *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                placeholder="claire@lumina.fr"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="contractType" className="text-xs font-medium text-zinc-700">
                Type de contrat
              </label>
              <select
                id="contractType"
                name="contractType"
                defaultValue="RETAINER_MONTHLY"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="RETAINER_MONTHLY">Forfait mensuel TMA</option>
                <option value="HOURS_BANK">Banque d&apos;heures</option>
                <option value="TIME_AND_MATERIALS">Régie (temps passé)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="monthlyHours" className="text-xs font-medium text-zinc-700">
                Heures incluses
              </label>
              <input
                id="monthlyHours"
                name="monthlyHours"
                type="number"
                step="0.5"
                min="0"
                defaultValue="10"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="hourlyRate" className="text-xs font-medium text-zinc-700">
                Taux (€/h)
              </label>
              <input
                id="hourlyRate"
                name="hourlyRate"
                type="number"
                min="0"
                defaultValue={defaultHourlyRate}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="slaResponseHours" className="text-xs font-medium text-zinc-700">
                SLA (heures)
              </label>
              <input
                id="slaResponseHours"
                name="slaResponseHours"
                type="number"
                min="1"
                defaultValue="24"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="contractScope" className="text-xs font-medium text-zinc-700">
              Périmètre contractuel (utilisé par l&apos;IA anti-scope creep)
            </label>
            <textarea
              id="contractScope"
              name="contractScope"
              rows={3}
              placeholder="Ex: Maintenance corrective Next.js et mises à jour sécurité. Hors périmètre : nouvelles fonctionnalités et connecteurs ERP."
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? "Enregistrement..." : "Créer le client"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
