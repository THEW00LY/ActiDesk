"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, AlertCircle } from "lucide-react";
import { registerAction } from "@/app/actions/auth";

export function RegisterForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(e.currentTarget);

    try {
      const res = await registerAction(formData);
      if (!res.ok) {
        setError(res.error);
        setLoading(false);
        return;
      }
      router.push(res.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Erreur lors de la création de votre espace.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4"
    >
      <div className="space-y-1.5">
        <label htmlFor="organizationName" className="text-xs font-medium text-zinc-700">
          Nom de votre studio / activité
        </label>
        <input
          id="organizationName"
          name="organizationName"
          type="text"
          required
          placeholder="Ex: Studio Nord, Atelier Dev..."
          className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 transition"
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
          placeholder="Camille Laurent"
          className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 transition"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="email" className="text-xs font-medium text-zinc-700">
          Email professionnel
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="camille@monstudio.fr"
          className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 transition"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-xs font-medium text-zinc-700">
          Mot de passe (8 caractères min.)
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          placeholder="••••••••"
          className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 transition"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer"
      >
        {loading ? "Création..." : "Créer mon espace ActiDesk"}
        <ArrowRight className="h-4 w-4" />
      </button>

      <p className="text-center text-xs text-zinc-500 pt-1">
        Déjà un compte ?{" "}
        <Link href="/login" className="font-medium text-zinc-950 hover:text-indigo-600">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
