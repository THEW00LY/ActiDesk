# ActiDesk — Portail Client, TMA & Mini-ITSM

ActiDesk est un micro-SaaS B2B conçu pour les **studios dev/no-code, agences web, freelances tech et micro-infogérants** qui vendent des contrats de maintenance applicative (TMA / forfaits d'heures).

## Fonctionnalités clés

- **Multi-tenant & RBAC (6 rôles)** : `OWNER`, `ADMIN`, `TECH`, `CONTRACTOR` côté studio ; `CLIENT_ADMIN` et `CLIENT_USER` côté Portail Client, avec invitations par lien unique et journal d'audit.
- **Ticketing ITSM & SLA** : numérotation `#ACT-N`, priorités, suivi SLA en temps réel, notes internes privées (invisibles côté client) et saisie de temps en 1 clic.
- **Contrats TMA & Anti-Scope Creep** : suivi de consommation des forfaits mensuels / banques d'heures (alertes à 80% et 100%) et **validation de devis hors-forfait en 1 clic** depuis le Portail Client.
- **Moteur de capacité (`lib/engine/workload.ts`)** : croisement automatique des projets planifiés, forfaits TMA récurrents et tickets estimés pour anticiper les semaines de surcharge.
- **Copilote IA métier** : triage & détection de scope creep, brouillon de réponse client, et génération du rapport mensuel exécutif (OpenAI `gpt-4o-mini` si `OPENAI_API_KEY` est défini, avec mode local intelligent en secours).

## Démarrage local

```bash
docker compose up -d
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

## Comptes démo pré-configurés (mot de passe : `ActiDesk2026!`)

- `owner@actidesk.fr` — **Owner** (accès complet, paramètres studio, RBAC, devis)
- `tech@actidesk.fr` — **Tech** (tickets, chrono, IA, capacité — sans gestion équipe/tarifs)
- `client@lumina.fr` — **Client Admin** (Portail Lumina Retail, solde TMA, validation devis, rapport IA)
- `user@lumina.fr` — **Client User** (Portail restreint uniquement à ses propres tickets)

## Variables d'environnement

```env
DATABASE_URL="postgresql://actidesk_user:actidesk_password@localhost:5432/actidesk_db?schema=public"
OPENAI_API_KEY="" # Optionnel — active gpt-4o-mini (sinon mode local automatique)
APP_URL="http://localhost:3000"
```
