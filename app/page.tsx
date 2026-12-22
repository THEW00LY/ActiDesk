import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Activity,
  FileCheck2,
} from "lucide-react";
import { getAuthContext, getDefaultHomePath } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ctx = await getAuthContext();
  const primaryHref = ctx ? getDefaultHomePath(ctx) : "/login";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-white text-xs font-semibold">
              A
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-950">
              ActiDesk
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            {ctx ? (
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
              >
                Ouvrir mon espace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-950 transition-colors"
                >
                  Connexion
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
                >
                  Démarrer gratuitement
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-16 pb-14 sm:pt-24 sm:pb-20">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              <span>Portail Client, TMA & Mini-ITSM pour studios dev et freelances</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight text-zinc-950 leading-[1.08]">
              Pilotez vos contrats TMA.{" "}
              <span className="text-zinc-400">Sans usine à gaz.</span>
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 max-w-2xl mx-auto leading-relaxed">
              Centralisez tickets, SLA, banques d&apos;heures et capacité équipe dans un outil
              calme. Offrez à vos clients un portail limpide et stoppez les heures hors-forfait
              offertes par erreur.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href={primaryHref}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
              >
                {ctx ? "Accéder à mon espace" : "Essayer la démo (4 rôles inclus)"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!ctx && (
                <Link
                  href="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  Créer mon studio
                </Link>
              )}
            </div>
          </div>

          {/* Crisp Product Preview Card */}
          <div className="mt-14 sm:mt-16 rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-7 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Retainer Gauge */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-zinc-500">Forfait TMA mensuel</p>
                    <p className="text-sm font-semibold text-zinc-950">Lumina Retail</p>
                  </div>
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-mono font-medium text-amber-700">
                    85% utilisé
                  </span>
                </div>
                <div>
                  <div className="flex items-baseline justify-between text-xs mb-2">
                    <span className="font-mono text-lg font-semibold text-zinc-950">
                      8.5h <span className="text-zinc-400 font-normal">/ 10h</span>
                    </span>
                    <span className="text-zinc-500">1.5h restantes</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 overflow-hidden">
                    <div className="h-full w-[85%] rounded-full bg-amber-500" />
                  </div>
                </div>
                <p className="text-xs text-zinc-500">
                  Alerte automatique à 80% — zéro surprise en fin de mois.
                </p>
              </div>

              {/* Scope Creep AI Guard */}
              <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/30 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    Détection Scope Creep IA
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">#ACT-2</span>
                </div>
                <p className="text-sm font-medium text-zinc-950">
                  Export comptable automatique vers Pennylane
                </p>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Hors périmètre détecté selon le contrat Lumina. Estimation proposée :{" "}
                  <span className="font-mono font-semibold text-zinc-950">6h · 570 € HT</span>.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 rounded-md bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-white">
                    <CheckCircle2 className="h-3 w-3" /> Validation client 1-clic
                  </span>
                </div>
              </div>

              {/* Capacity Engine */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-zinc-500">Capacité équipe</p>
                    <p className="text-sm font-semibold text-zinc-950">Semaine en cours</p>
                  </div>
                  <Activity className="h-4 w-4 text-zinc-400" />
                </div>
                <div className="space-y-2.5">
                  {[
                    { week: "S51", pct: 78, hours: "27.3h / 35h", bar: "bg-zinc-900" },
                    { week: "S52", pct: 108, hours: "37.8h / 35h", bar: "bg-rose-500" },
                    { week: "S01", pct: 54, hours: "18.9h / 35h", bar: "bg-emerald-500" },
                  ].map((row) => (
                    <div key={row.week} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className="text-zinc-600">{row.week}</span>
                        <span className="text-zinc-900">{row.hours}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${row.bar}`}
                          style={{ width: `${Math.min(100, row.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Core Pillars */}
        <section className="border-t border-zinc-200/70 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: ShieldCheck,
                title: "Multi-tenant & RBAC",
                desc: "6 rôles cloisonnés (Owner, Admin, Tech, Externe, Client Admin, Client) avec notes internes privées.",
              },
              {
                icon: Clock,
                title: "Tickets, SLA & Chrono",
                desc: "Suivez vos délais de réponse, loguez votre temps en 1 clic et alimentez vos compteurs TMA.",
              },
              {
                icon: Sparkles,
                title: "Copilote IA métier",
                desc: "Triage, détection hors-forfait, brouillon de réponse client et rapport mensuel exécutif.",
              },
              {
                icon: FileCheck2,
                title: "Portail Client limpide",
                desc: "Vos clients suivent leurs demandes, leur solde d'heures et valident vos devis en un clic.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="space-y-2.5">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-900">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-semibold text-zinc-950">{item.title}</h2>
                  <p className="text-xs text-zinc-500 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200/70 bg-white py-5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-400">
          <span>© {new Date().getFullYear()} ActiDesk — Portail Client, TMA & Mini-ITSM</span>
          <Link href="/legal" className="hover:text-zinc-700 transition-colors">
            Mentions légales & RGPD
          </Link>
        </div>
      </footer>
    </div>
  );
}
