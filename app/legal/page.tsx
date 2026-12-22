import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-zinc-200/70 bg-white">
        <div className="mx-auto max-w-3xl px-5 sm:px-8 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour à ActiDesk
          </Link>
          <span className="text-xs font-semibold text-zinc-950">Informations légales</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 sm:px-8 py-12 space-y-10 text-sm text-zinc-600 leading-relaxed">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Mentions légales, CGU & Confidentialité (RGPD)
          </h1>
          <p className="text-xs text-zinc-500">Dernière mise à jour : décembre 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-950">1. Éditeur & Hébergement</h2>
          <p>
            La plateforme <strong>ActiDesk</strong> est un logiciel SaaS B2B de gestion de contrats
            de maintenance applicative (TMA), de suivi de tickets et de portail client.
          </p>
          <p>
            Les données sont hébergées sur infrastructure serveur européenne sécurisée (VPS OVH /
            UE) avec isolation logique par espace de travail (multi-tenant).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-950">
            2. Données personnelles & RGPD
          </h2>
          <p>
            ActiDesk collecte uniquement les données strictement nécessaires au fonctionnement du
            service : identité (nom, email), données d&apos;organisation, tickets, commentaires et
            temps passés.
          </p>
          <p>
            Les mots de passe sont chiffrés de manière irréversible (<code>scrypt</code> avec sel
            aléatoire unique). Les sessions reposent sur des cookies techniques{" "}
            <code>HttpOnly</code> strictement nécessaires à l&apos;authentification (aucun traceur
            publicitaire tiers).
          </p>
          <p>
            Conformément au RGPD, vous disposez d&apos;un droit d&apos;accès, de rectification, de
            portabilité et de suppression de vos données sur simple demande à votre administrateur
            d&apos;espace ou au support ActiDesk.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-950">
            3. Fonctionnalités d&apos;assistance IA
          </h2>
          <p>
            Les assistants IA (triage de tickets, brouillon de réponse, rapport mensuel exécutif)
            sont déclenchés uniquement à la demande explicite d&apos;un utilisateur autorisé.
            Lorsqu&apos;un fournisseur IA externe (OpenAI API) est activé, les contenus transmis ne
            sont pas utilisés pour entraîner des modèles publics conformément aux conditions API
            professionnelles.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-950">
            4. Conditions d&apos;utilisation
          </h2>
          <p>
            Chaque organisation cliente reste pleinement propriétaire des données hébergées dans
            son espace. L&apos;accès au service s&apos;effectue selon les rôles et privilèges définis
            par le propriétaire de l&apos;espace de travail.
          </p>
        </section>
      </main>
    </div>
  );
}
