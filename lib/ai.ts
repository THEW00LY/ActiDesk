import OpenAI from "openai";
import type { TicketPriority, TicketType } from "@prisma/client";

function getOpenAIClient(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  return new OpenAI({ apiKey });
}

export interface TicketTriageResult {
  provider: "openai" | "local";
  summary: string;
  suggestedType: TicketType;
  suggestedPriority: TicketPriority;
  estimatedHours: number;
  isOutOfScope: boolean;
  scopeReason: string;
  clarifyingQuestions: string[];
}

export async function analyzeTicketWithAI(input: {
  title: string;
  description: string;
  clientName: string;
  contractScope: string | null;
  remainingHours: number;
  hourlyRate: number;
}): Promise<TicketTriageResult> {
  const client = getOpenAIClient();

  if (client) {
    try {
      const response = await client.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content: `Tu es un Directeur Technique senior expert en TMA (maintenance applicative) et contrats de prestation B2B.
Analyse un ticket client et détecte immédiatement si la demande sort du périmètre contractuel (scope creep).
Réponds STRICTEMENT en JSON valide selon ce schéma :
{
  "summary": "Résumé exécutif en 1 phrase claire",
  "suggestedType": "BUG" | "EVOLUTION" | "MAINTENANCE" | "INCIDENT",
  "suggestedPriority": "LOW" | "MEDIUM" | "HIGH" | "URGENT",
  "estimatedHours": number (ex: 1.5, 4, 8),
  "isOutOfScope": boolean,
  "scopeReason": "Justification claire par rapport au contrat (1-2 phrases)",
  "clarifyingQuestions": ["Question pertinente 1", "Question pertinente 2"]
}`,
          },
          {
            role: "user",
            content: `Client : ${input.clientName}
Solde TMA restant ce mois : ${input.remainingHours}h (Taux horaire : ${input.hourlyRate} €/h)
Périmètre contractuel : ${input.contractScope || "Maintenance corrective standard (hors nouvelles fonctionnalités majeures)"}

Titre du ticket : ${input.title}
Description :
${input.description}`,
          },
        ],
      });

      const raw = response.choices[0]?.message?.content;
      if (raw) {
        const parsed = JSON.parse(raw) as Omit<TicketTriageResult, "provider">;
        return {
          provider: "openai",
          summary: parsed.summary || input.title,
          suggestedType: parsed.suggestedType || "BUG",
          suggestedPriority: parsed.suggestedPriority || "MEDIUM",
          estimatedHours: Math.max(0.5, Number(parsed.estimatedHours) || 2),
          isOutOfScope: Boolean(parsed.isOutOfScope),
          scopeReason: parsed.scopeReason || "Analyse basée sur le périmètre contractuel.",
          clarifyingQuestions: Array.isArray(parsed.clarifyingQuestions)
            ? parsed.clarifyingQuestions.slice(0, 3)
            : [],
        };
      }
    } catch (error) {
      console.error("OpenAI triage failed, falling back to local heuristic:", error);
    }
  }

  // Fallback local intelligent si OPENAI_API_KEY n'est pas configurée
  const text = `${input.title} ${input.description}`.toLowerCase();
  const isUrgent = /500|prod|bloquant|crash|paiement|urgent|panne|down|checkout/.test(text);
  const isEvolution =
    /ajouter|nouveau|nouvelle|connecteur|export|intégr|pennylane|erp|refonte|automatique|dashboard|créer/.test(
      text
    );
  const isMaintenance = /mise à jour|sécurité|patch|dépendance|ssl|sauvegarde|backup/.test(text);

  const suggestedType: TicketType = isUrgent
    ? "INCIDENT"
    : isEvolution
      ? "EVOLUTION"
      : isMaintenance
        ? "MAINTENANCE"
        : "BUG";

  const suggestedPriority: TicketPriority = isUrgent
    ? "URGENT"
    : isEvolution
      ? "MEDIUM"
      : "HIGH";

  const estimatedHours = isEvolution ? 5 : isUrgent ? 2.5 : isMaintenance ? 1.5 : 2;
  const exceedsRemaining = input.remainingHours > 0 && estimatedHours > input.remainingHours;
  const isOutOfScope = isEvolution || exceedsRemaining;

  const scopeReason = isEvolution
    ? `Cette demande relève d'une nouvelle fonctionnalité ou intégration hors maintenance corrective (${input.clientName}). Proposition de devis hors-forfait recommandée (~${Math.round(estimatedHours * input.hourlyRate)} € HT).`
    : exceedsRemaining
      ? `L'estimation (${estimatedHours}h) dépasse le solde TMA restant (${input.remainingHours}h). Prévoir une validation de dépassement.`
      : `Demande cohérente avec le périmètre de maintenance corrective et couverte par le solde restant (${input.remainingHours}h).`;

  return {
    provider: "local",
    summary: `${suggestedType === "INCIDENT" ? "Incident prioritaire" : suggestedType === "EVOLUTION" ? "Demande d'évolution" : "Correctif applicatif"} : ${input.title}.`,
    suggestedType,
    suggestedPriority,
    estimatedHours,
    isOutOfScope,
    scopeReason,
    clarifyingQuestions: isEvolution
      ? [
          "Souhaitez-vous une validation forfaitaire hors contrat TMA avant démarrage ?",
          "Quelle est l'échéance cible pour cette évolution ?",
        ]
      : [
          "Sur quel navigateur / appareil le problème est-il reproductible ?",
          "Avez-vous un horodatage précis ou un compte test pour reproduire rapidement ?",
        ],
  };
}

export interface ReplyDraftResult {
  provider: "openai" | "local";
  reply: string;
  internalChecklist: string[];
}

export async function draftReplyWithAI(input: {
  ticketTitle: string;
  ticketDescription: string;
  clientName: string;
  isOutOfScope: boolean;
  quoteAmount: number | null;
  recentComments: { authorName: string; body: string; isInternal: boolean }[];
}): Promise<ReplyDraftResult> {
  const client = getOpenAIClient();

  if (client) {
    try {
      const history = input.recentComments
        .map((c) => `[${c.isInternal ? "NOTE INTERNE" : "PUBLIC"} - ${c.authorName}] ${c.body}`)
        .join("\n");

      const response = await client.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content: `Tu es un responsable technique clair, rassurant et concis dans un studio dev.
Rédige une réponse client prête à envoyer (sans jamais révéler les notes internes mot pour mot, en les traduisant en langage clair) + une checklist technique interne.
Format JSON strict :
{
  "reply": "Message prêt à envoyer au client en français",
  "internalChecklist": ["Action interne 1", "Action interne 2", "Action interne 3"]
}`,
          },
          {
            role: "user",
            content: `Client : ${input.clientName}
Ticket : ${input.ticketTitle}
Description : ${input.ticketDescription}
Hors-forfait : ${input.isOutOfScope ? `Oui (devis ${input.quoteAmount ?? "à définir"} € HT)` : "Non"}
Historique :
${history || "Aucun échange précédent"}`,
          },
        ],
      });

      const raw = response.choices[0]?.message?.content;
      if (raw) {
        const parsed = JSON.parse(raw) as Omit<ReplyDraftResult, "provider">;
        return {
          provider: "openai",
          reply: parsed.reply,
          internalChecklist: Array.isArray(parsed.internalChecklist)
            ? parsed.internalChecklist.slice(0, 4)
            : [],
        };
      }
    } catch (error) {
      console.error("OpenAI reply draft failed, falling back to local heuristic:", error);
    }
  }

  const reply = input.isOutOfScope
    ? `Bonjour,\n\nMerci pour votre demande concernant « ${input.ticketTitle} ». Après analyse, ce besoin dépasse le cadre de la maintenance corrective incluse dans votre forfait mensuel.\n\nJe peux le planifier dès réception de votre validation sur l'estimation${input.quoteAmount ? ` de ${input.quoteAmount} € HT` : ""} affichée sur ce ticket. N'hésitez pas si vous souhaitez ajuster le périmètre.\n\nBien cordialement,`
    : `Bonjour,\n\nMerci pour ce signalement au sujet de « ${input.ticketTitle} ». Notre équipe a bien pris le sujet en charge et procède actuellement à l'analyse.\n\nJe reviens vers vous rapidement dès que le correctif est prêt pour validation.\n\nBien cordialement,`;

  return {
    provider: "local",
    reply,
    internalChecklist: [
      "Reproduire le comportement en environnement de staging",
      "Ajouter un test de non-régression avant mise en production",
      "Saisir le temps passé sur le ticket pour mettre à jour le compteur TMA",
    ],
  };
}

export interface MonthlyReportResult {
  provider: "openai" | "local";
  headline: string;
  executiveSummary: string;
  highlights: string[];
  slaSummary: string;
  recommendations: string[];
}

export async function generateMonthlyReportWithAI(input: {
  orgName: string;
  clientName: string;
  companyName: string | null;
  monthLabel: string;
  includedHours: number;
  usedInScopeHours: number;
  usedOutOfScopeHours: number;
  tickets: {
    number: number;
    title: string;
    type: string;
    status: string;
    isOutOfScope: boolean;
  }[];
}): Promise<MonthlyReportResult> {
  const client = getOpenAIClient();
  const resolvedCount = input.tickets.filter(
    (t) => t.status === "RESOLVED" || t.status === "CLOSED"
  ).length;

  if (client) {
    try {
      const response = await client.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content: `Tu rédiges un rapport mensuel TMA exécutif, clair et orienté valeur business pour un dirigeant client (pas de jargon technique excessif).
Réponds STRICTEMENT en JSON valide :
{
  "headline": "Titre synthétique du mois",
  "executiveSummary": "Paragraphe de 3-4 phrases résumant la valeur livrée et l'état du forfait",
  "highlights": ["Point clé livré 1", "Point clé livré 2", "Point clé livré 3"],
  "slaSummary": "1 phrase sur la réactivité et la maîtrise du contrat",
  "recommendations": ["Recommandation proactive 1", "Recommandation proactive 2"]
}`,
          },
          {
            role: "user",
            content: `Prestataire : ${input.orgName}
Client : ${input.companyName || input.clientName}
Période : ${input.monthLabel}
Forfait : ${input.usedInScopeHours}h consommées sur ${input.includedHours}h incluses (+ ${input.usedOutOfScopeHours}h hors-forfait).
Tickets (${input.tickets.length} au total, ${resolvedCount} résolus) :
${input.tickets.map((t) => `- #ACT-${t.number} [${t.type}/${t.status}${t.isOutOfScope ? "/HORS-FORFAIT" : ""}] ${t.title}`).join("\n") || "Aucun ticket sur la période."}`,
          },
        ],
      });

      const raw = response.choices[0]?.message?.content;
      if (raw) {
        const parsed = JSON.parse(raw) as Omit<MonthlyReportResult, "provider">;
        return {
          provider: "openai",
          headline: parsed.headline,
          executiveSummary: parsed.executiveSummary,
          highlights: parsed.highlights ?? [],
          slaSummary: parsed.slaSummary,
          recommendations: parsed.recommendations ?? [],
        };
      }
    } catch (error) {
      console.error("OpenAI monthly report failed, falling back to local template:", error);
    }
  }

  const ratio =
    input.includedHours > 0
      ? Math.round((input.usedInScopeHours / input.includedHours) * 100)
      : 0;

  return {
    provider: "local",
    headline: `Bilan TMA ${input.monthLabel} — ${input.companyName || input.clientName}`,
    executiveSummary: `Sur ${input.monthLabel}, ${input.orgName} a assuré le suivi de ${input.tickets.length} demande${input.tickets.length > 1 ? "s" : ""} (${resolvedCount} résolue${resolvedCount > 1 ? "s" : ""}) pour un total de ${input.usedInScopeHours}h sur votre enveloppe de ${input.includedHours}h (${ratio}%).${input.usedOutOfScopeHours > 0 ? ` Par ailleurs, ${input.usedOutOfScopeHours}h ont été consacrées à des évolutions hors forfait validées.` : ""}`,
    highlights:
      input.tickets.slice(0, 4).map((t) => `#ACT-${t.number} — ${t.title} (${t.status})`) ||
      ["Maintien en condition opérationnelle nominal sur la période."],
    slaSummary:
      "Engagements de réactivité suivis et priorisation active des incidents critiques.",
    recommendations:
      ratio >= 80
        ? [
            `Votre consommation atteint ${ratio}% du forfait : envisager un ajustement de l'enveloppe mensuelle si le rythme d'évolutions se maintient.`,
            "Planifier les évolutions non urgentes sur le prochain cycle pour lisser la charge.",
          ]
        : [
            "Profiter du solde d'heures disponible pour planifier une passe de maintenance préventive ou d'optimisation performance.",
            "Valider en amont les sujets hors-forfait pour sécuriser les délais de livraison.",
          ],
  };
}
