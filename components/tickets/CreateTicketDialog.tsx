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
import { createTicket } from "@/app/actions/tickets";

interface CreateTicketDialogProps {
  clients?: { id: string; name: string; company: string | null }[];
  projects?: { id: string; name: string; clientId: string }[];
  assignees?: { id: string; name: string }[];
  isClientPortal?: boolean;
}

export function CreateTicketDialog({
  clients = [],
  projects = [],
  assignees = [],
  isClientPortal = false,
}: CreateTicketDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id ?? "");

  const filteredProjects = isClientPortal
    ? projects
    : projects.filter((p) => !selectedClientId || p.clientId === selectedClientId);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const res = await createTicket(formData);

    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }

    setLoading(false);
    setOpen(false);
    form.reset();
    if (res.data?.id) {
      router.push(isClientPortal ? `/portal/tickets/${res.data.id}` : `/tickets/${res.data.id}`);
    } else {
      router.refresh();
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors cursor-pointer">
        <Plus className="h-3.5 w-3.5" />
        {isClientPortal ? "Nouvelle demande" : "Nouveau ticket"}
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            {isClientPortal ? "Ouvrir une demande support / TMA" : "Créer un ticket ITSM"}
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            {isClientPortal
              ? "Décrivez votre besoin. Notre équipe prendra en charge votre demande selon votre SLA."
              : "Le délai SLA est calculé automatiquement selon le contrat du client."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label htmlFor="title" className="text-xs font-medium text-zinc-700">
              Objet *
            </label>
            <input
              id="title"
              name="title"
              type="text"
              required
              placeholder="Ex: Erreur lors de l'export PDF des factures"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          {!isClientPortal && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="clientId" className="text-xs font-medium text-zinc-700">
                  Client *
                </label>
                <select
                  id="clientId"
                  name="clientId"
                  required
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="" disabled>
                    Choisir un client
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company ? `${c.company} (${c.name})` : c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="assigneeId" className="text-xs font-medium text-zinc-700">
                  Assigné à
                </label>
                <select
                  id="assigneeId"
                  name="assigneeId"
                  defaultValue=""
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Non assigné</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="type" className="text-xs font-medium text-zinc-700">
                Type
              </label>
              <select
                id="type"
                name="type"
                defaultValue="BUG"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="BUG">Bug</option>
                <option value="INCIDENT">Incident bloquant</option>
                <option value="EVOLUTION">Évolution</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="priority" className="text-xs font-medium text-zinc-700">
                Priorité
              </label>
              <select
                id="priority"
                name="priority"
                defaultValue="MEDIUM"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="LOW">Basse</option>
                <option value="MEDIUM">Normale</option>
                <option value="HIGH">Haute</option>
                <option value="URGENT">Urgente</option>
              </select>
            </div>

            {filteredProjects.length > 0 && (
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <label htmlFor="projectId" className="text-xs font-medium text-zinc-700">
                  Projet
                </label>
                <select
                  id="projectId"
                  name="projectId"
                  defaultValue=""
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">TMA Générale</option>
                  {filteredProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="description" className="text-xs font-medium text-zinc-700">
              Description *
            </label>
            <textarea
              id="description"
              name="description"
              required
              rows={4}
              placeholder="Contexte, étapes pour reproduire ou résultat attendu..."
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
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
              disabled={loading}
              className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Création..." : "Créer"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
