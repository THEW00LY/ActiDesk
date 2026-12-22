"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, AlertCircle, Shield, Sparkles } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import { isDemoModeEnabled } from "@/lib/demo";

const DEMO_ACCOUNTS = [
  {
    label: "Owner (Studio)",
    role: "Accès complet + tarifs + RBAC",
    email: "owner@actidesk.fr",
  },
  {
    label: "Tech (Dev)",
    role: "Tickets, chrono & IA (sans gestion équipe)",
    email: "tech@actidesk.fr",
  },
  {
    label: "Client Admin",
    role: "Portail Lumina + solde TMA + validation devis",
    email: "client@lumina.fr",
  },
  {
    label: "Client User",
    role: "Portail restreint à ses propres tickets",
    email: "user@lumina.fr",
  },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitCredentials(nextEmail: string, nextPassword: string) {
    setError(null);
    setLoading(true);
    const formData = new FormData();
    formData.set("email", nextEmail);
    formData.set("password", nextPassword);

    try {
      const res = await loginAction(formData);
      if (!res.ok) {
        setError(res.error);
        setLoading(false);
        return;
      }
      router.push(res.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Erreur réseau lors de la connexion.");
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await submitCredentials(email, password);
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4"
      >
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-medium text-zinc-700">
            Adresse email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="camille@atelier-koda.fr"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 transition"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="text-xs font-medium text-zinc-700">
            Mot de passe
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
          {loading ? "Connexion..." : "Se connecter"}
          <ArrowRight className="h-4 w-4" />
        </button>

        <p className="text-center text-xs text-zinc-500 pt-1">
          Nouveau studio ?{" "}
          <Link href="/register" className="font-medium text-zinc-950 hover:text-indigo-600">
            Créer un espace de travail
          </Link>
        </p>
      </form>

      {/* Quick Demo Switcher */}
      {isDemoModeEnabled() && (
        <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              Tester les rôles en 1 clic (Démo protégée)
            </span>
            <Shield className="h-3.5 w-3.5 text-zinc-400" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword("ActiDesk2026!");
                  void submitCredentials(acc.email, "ActiDesk2026!");
                }}
                className="text-left rounded-xl border border-zinc-200/80 bg-white px-3 py-2.5 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors cursor-pointer disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-zinc-900">{acc.label}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">{acc.role}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
