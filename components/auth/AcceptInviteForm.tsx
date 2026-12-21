"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight } from "lucide-react";
import { acceptInvitationAction } from "@/app/actions/auth";

export function AcceptInviteForm({
  token,
  email,
}: {
  token: string;
  email: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    formData.set("token", token);

    const res = await acceptInvitationAction(formData);
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }

    router.push(res.data?.redirectTo ?? "/dashboard");
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
    >
      <div className="space-y-1">
        <label className="text-xs font-medium text-zinc-500">Email invité</label>
        <input
          type="email"
          value={email}
          disabled
          className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-600"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="name" className="text-xs font-medium text-zinc-700">
          Votre nom complet
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          placeholder="Ex: Sophie Martin"
          className="w-full rounded-lg border border-zinc-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-xs font-medium text-zinc-700">
          Choisissez un mot de passe (8 caractères min.)
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          placeholder="••••••••"
          className="w-full rounded-lg border border-zinc-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
      >
        {loading ? "Activation..." : "Rejoindre l'espace"}
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
