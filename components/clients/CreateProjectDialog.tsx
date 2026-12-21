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
import { createProject } from "@/app/actions/projects";

interface ClientOption {
  id: string;
  name: string;
  company: string | null;
}

export function CreateProjectDialog({ clients }: { clients: ClientOption[] }) {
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
    const res = await createProject(formData);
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
        Nouveau projet
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">Créer un projet</DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            Renseignez les dates et heures estimées pour alimenter le planning de capacité.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1">
            <label htmlFor="name" className="text-xs font-medium text-zinc-700">
              Nom du projet *
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              placeholder="Ex: Refonte tunnel paiement Stripe"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="clientId" className="text-xs font-medium text-zinc-700">
              Client associé *
            </label>
            <select
              id="clientId"
              name="clientId"
              required
              defaultValue=""
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="" disabled>
                Sélectionnez un client
              </option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company ? `${c.company} (${c.name})` : c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="budget" className="text-xs font-medium text-zinc-700">
                Budget (€ HT)
              </label>
              <input
                id="budget"
                name="budget"
                type="number"
                min="0"
                step="50"
                placeholder="4500"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="estimatedHours" className="text-xs font-medium text-zinc-700">
                Charge estimée (h)
              </label>
              <input
                id="estimatedHours"
                name="estimatedHours"
                type="number"
                min="0"
                step="1"
                placeholder="32"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="startDate" className="text-xs font-medium text-zinc-700">
                Date de début
              </label>
              <input
                id="startDate"
                name="startDate"
                type="date"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="deadline" className="text-xs font-medium text-zinc-700">
                Échéance
              </label>
              <input
                id="deadline"
                name="deadline"
                type="date"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="description" className="text-xs font-medium text-zinc-700">
              Notes / livrables
            </label>
            <textarea
              id="description"
              name="description"
              rows={2}
              placeholder="Périmètre et principaux jalons..."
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
              {isLoading ? "Création..." : "Créer le projet"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
