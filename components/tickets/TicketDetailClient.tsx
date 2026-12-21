"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Lock,
  Send,
  Clock,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Wand2,
} from "lucide-react";
import type {
  QuoteStatus,
  TicketPriority,
  TicketStatus,
  TicketType,
} from "@prisma/client";
import {
  addTicketComment,
  logTimeEntry,
  proposeOutOfScopeQuote,
  updateTicketMeta,
} from "@/app/actions/tickets";
import type { ReplyDraftResult, TicketTriageResult } from "@/lib/ai";
import { formatMinutes } from "@/lib/retainer";

interface TicketDetailClientProps {
  ticket: {
    id: string;
    number: number;
    title: string;
    description: string;
    type: TicketType;
    priority: TicketPriority;
    status: TicketStatus;
    assigneeId: string | null;
    estimatedHours: number | null;
    isOutOfScope: boolean;
    quoteAmount: number | null;
    quoteStatus: QuoteStatus;
    quoteNote: string | null;
    aiSummary: string | null;
    aiScopeWarning: string | null;
    clientHourlyRate: number;
  };
  comments: {
    id: string;
    body: string;
    isInternal: boolean;
    createdAt: string;
    authorName: string;
  }[];
  timeEntries: {
    id: string;
    minutes: number;
    description: string | null;
    isOutOfScope: boolean;
    userName: string;
    loggedAt: string;
  }[];
  assignees: { id: string; name: string }[];
  canProposeQuote: boolean;
  canUseAI: boolean;
}

export function TicketDetailClient({
  ticket,
  comments,
  timeEntries,
  assignees,
  canProposeQuote,
  canUseAI,
}: TicketDetailClientProps) {
  const router = useRouter();

  // Comment composer
  const [commentBody, setCommentBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [commentSaving, setCommentSaving] = useState(false);

  // Meta updates
  const [metaSaving, setMetaSaving] = useState(false);

  // Time entry
  const [minutes, setMinutes] = useState("30");
  const [timeDesc, setTimeDesc] = useState("");
  const [timeOutOfScope, setTimeOutOfScope] = useState(ticket.isOutOfScope);
  const [timeSaving, setTimeSaving] = useState(false);

  // Quote proposal
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteHours, setQuoteHours] = useState(String(ticket.estimatedHours ?? 4));
  const [quoteNote, setQuoteNote] = useState(ticket.quoteNote ?? "");
  const [quoteSaving, setQuoteSaving] = useState(false);

  // AI states
  const [aiTriageLoading, setAiTriageLoading] = useState(false);
  const [aiTriage, setAiTriage] = useState<TicketTriageResult | null>(null);
  const [aiReplyLoading, setAiReplyLoading] = useState(false);
  const [aiChecklist, setAiChecklist] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const totalMinutes = timeEntries.reduce((s, e) => s + e.minutes, 0);

  async function handleMetaChange(
    updates: Parameters<typeof updateTicketMeta>[1]
  ) {
    setMetaSaving(true);
    setFeedback(null);
    const res = await updateTicketMeta(ticket.id, updates);
    setMetaSaving(false);
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    router.refresh();
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setCommentSaving(true);
    setFeedback(null);

    const fd = new FormData();
    fd.set("ticketId", ticket.id);
    fd.set("body", commentBody);
    fd.set("isInternal", String(isInternal));

    const res = await addTicketComment(fd);
    setCommentSaving(false);
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    setCommentBody("");
    router.refresh();
  }

  async function handleLogTime(e: React.FormEvent) {
    e.preventDefault();
    setTimeSaving(true);
    setFeedback(null);

    const fd = new FormData();
    fd.set("ticketId", ticket.id);
    fd.set("minutes", minutes);
    fd.set("description", timeDesc);
    fd.set("isOutOfScope", String(timeOutOfScope));

    const res = await logTimeEntry(fd);
    setTimeSaving(false);
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    setTimeDesc("");
    router.refresh();
  }

  async function handleProposeQuote(e: React.FormEvent) {
    e.preventDefault();
    setQuoteSaving(true);
    setFeedback(null);

    const hours = parseFloat(quoteHours) || 1;
    const amount = Math.round(hours * ticket.clientHourlyRate);
    const fd = new FormData();
    fd.set("ticketId", ticket.id);
    fd.set("estimatedHours", String(hours));
    fd.set("quoteAmount", String(amount));
    fd.set("quoteNote", quoteNote);

    const res = await proposeOutOfScopeQuote(fd);
    setQuoteSaving(false);
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    setShowQuoteForm(false);
    router.refresh();
  }

  async function runAiTriage() {
    setAiTriageLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ai/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId: ticket.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur IA");
      setAiTriage(data as TicketTriageResult);
      setQuoteHours(String(data.estimatedHours));
      router.refresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Erreur IA");
    } finally {
      setAiTriageLoading(false);
    }
  }

  async function runAiReply() {
    setAiReplyLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ai/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId: ticket.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur IA");
      const parsed = data as ReplyDraftResult;
      setIsInternal(false);
      setCommentBody(parsed.reply);
      setAiChecklist(parsed.internalChecklist ?? []);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Erreur IA");
    } finally {
      setAiReplyLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Conversation & Details */}
      <div className="lg:col-span-2 space-y-5">
        {feedback && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
            {feedback}
          </div>
        )}

        {/* Description Card */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 space-y-4">
          <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-wrap">
            {ticket.description}
          </p>

          {(ticket.aiScopeWarning || aiTriage?.isOutOfScope) && (
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                Alerte Scope Creep (Hors-forfait potentiel)
              </div>
              <p className="text-xs text-indigo-950/80 leading-relaxed">
                {aiTriage?.scopeReason ?? ticket.aiScopeWarning}
              </p>
            </div>
          )}

          {ticket.quoteStatus !== "NONE" && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-zinc-700" />
                  <span className="text-xs font-semibold text-zinc-900">
                    Devis hors-forfait :{" "}
                    <span className="font-mono">
                      {ticket.quoteAmount?.toLocaleString("fr-FR")} € HT
                    </span>
                  </span>
                </div>
                {ticket.quoteNote && (
                  <p className="text-xs text-zinc-600">{ticket.quoteNote}</p>
                )}
              </div>
              <span className="text-xs font-medium text-zinc-700 shrink-0">
                {ticket.quoteStatus === "PENDING"
                  ? "En attente sur le portail client"
                  : ticket.quoteStatus === "APPROVED"
                    ? "Validé par le client"
                    : "Refusé par le client"}
              </span>
            </div>
          )}
        </div>

        {/* Thread */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 px-1">
            Échanges ({comments.length})
          </h2>

          {comments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500">
              Aucun commentaire pour le moment.
            </div>
          ) : (
            <div className="space-y-2.5">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-xl border p-4 space-y-1.5 ${
                    c.isInternal
                      ? "border-amber-200/80 bg-amber-50/40"
                      : "border-zinc-200/80 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-900">
                        {c.authorName}
                      </span>
                      {c.isInternal && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          <Lock className="h-2.5 w-2.5" /> Note interne (invisible client)
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {new Date(c.createdAt).toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleCommentSubmit}
          className="rounded-xl border border-zinc-200/90 bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
              <button
                type="button"
                onClick={() => setIsInternal(false)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  !isInternal ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-500"
                }`}
              >
                Réponse client
              </button>
              <button
                type="button"
                onClick={() => setIsInternal(true)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  isInternal ? "bg-amber-100 text-amber-900" : "text-zinc-500"
                }`}
              >
                <Lock className="h-3 w-3" /> Note interne
              </button>
            </div>

            {canUseAI && (
              <button
                type="button"
                onClick={runAiReply}
                disabled={aiReplyLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100/70 disabled:opacity-50 cursor-pointer"
              >
                {aiReplyLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                Rédiger avec l&apos;IA
              </button>
            )}
          </div>

          <textarea
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            rows={4}
            placeholder={
              isInternal
                ? "Note technique privée visible uniquement par votre équipe..."
                : "Réponse visible par le client sur son portail..."
            }
            className="w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
          />

          {aiChecklist.length > 0 && (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 space-y-1">
              <p className="text-[11px] font-semibold text-zinc-600">
                Checklist interne suggérée :
              </p>
              <ul className="space-y-1">
                {aiChecklist.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-1.5 text-xs text-zinc-600">
                    <CheckCircle2 className="h-3 w-3 text-indigo-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={commentSaving || !commentBody.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              {commentSaving
                ? "Envoi..."
                : isInternal
                  ? "Ajouter la note interne"
                  : "Envoyer au client"}
            </button>
          </div>
        </form>
      </div>

      {/* Right Sidebar: Meta + AI Triage + Time & Quote */}
      <div className="space-y-4">
        {/* Properties */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Propriétés
            </h3>
            {metaSaving && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />}
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-zinc-500">Statut</span>
              <select
                defaultValue={ticket.status}
                onChange={(e) =>
                  handleMetaChange({ status: e.target.value as TicketStatus })
                }
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
              >
                <option value="OPEN">Ouvert</option>
                <option value="IN_PROGRESS">En cours</option>
                <option value="WAITING_CLIENT">Attente client</option>
                <option value="RESOLVED">Résolu</option>
                <option value="CLOSED">Fermé</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-zinc-500">Priorité</span>
              <select
                defaultValue={ticket.priority}
                onChange={(e) =>
                  handleMetaChange({ priority: e.target.value as TicketPriority })
                }
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
              >
                <option value="LOW">Basse</option>
                <option value="MEDIUM">Normale</option>
                <option value="HIGH">Haute</option>
                <option value="URGENT">Urgente</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-zinc-500">Assigné à</span>
              <select
                defaultValue={ticket.assigneeId ?? ""}
                onChange={(e) =>
                  handleMetaChange({ assigneeId: e.target.value || null })
                }
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
              >
                <option value="">Non assigné</option>
                {assignees.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-zinc-600">Marquer hors-forfait</span>
              <input
                type="checkbox"
                defaultChecked={ticket.isOutOfScope}
                onChange={(e) => handleMetaChange({ isOutOfScope: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 accent-indigo-600"
              />
            </label>
          </div>
        </div>

        {/* AI Triage & Scope Detector */}
        {canUseAI && (
          <div className="rounded-xl border border-indigo-200/80 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                Copilote Triage & Scope
              </span>
              {aiTriage && (
                <span className="text-[10px] font-mono text-zinc-400">
                  {aiTriage.provider === "openai" ? "gpt-4o-mini" : "mode local"}
                </span>
              )}
            </div>

            {ticket.aiSummary && !aiTriage && (
              <p className="text-xs text-zinc-600 leading-relaxed">{ticket.aiSummary}</p>
            )}

            {aiTriage && (
              <div className="space-y-2.5 text-xs">
                <p className="text-zinc-700 leading-relaxed">{aiTriage.summary}</p>
                <div className="flex items-center justify-between rounded-lg bg-zinc-50 px-2.5 py-1.5 font-mono">
                  <span className="text-zinc-500">Estimation</span>
                  <span className="font-semibold text-zinc-900">
                    {aiTriage.estimatedHours}h
                  </span>
                </div>
                {aiTriage.clarifyingQuestions.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500">
                      Questions à poser :
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-zinc-600">
                      {aiTriage.clarifyingQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={runAiTriage}
              disabled={aiTriageLoading}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {aiTriageLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {aiTriageLoading ? "Analyse en cours..." : "Analyser périmètre & charge"}
            </button>
          </div>
        )}

        {/* Time Tracking */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              <Clock className="h-3.5 w-3.5" /> Temps passé
            </span>
            <span className="font-mono text-xs font-semibold text-zinc-900">
              {formatMinutes(totalMinutes)}
            </span>
          </div>

          <form onSubmit={handleLogTime} className="space-y-2.5">
            <div className="grid grid-cols-4 gap-1.5">
              {["15", "30", "60", "120"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMinutes(preset)}
                  className={`rounded-md border py-1 text-[11px] font-mono transition cursor-pointer ${
                    minutes === preset
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="number"
                min={5}
                max={1440}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="w-20 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-mono"
                aria-label="Minutes"
              />
              <input
                type="text"
                value={timeDesc}
                onChange={(e) => setTimeDesc(e.target.value)}
                placeholder="Ex: Correctif API..."
                className="flex-1 min-w-0 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
              <input
                type="checkbox"
                checked={timeOutOfScope}
                onChange={(e) => setTimeOutOfScope(e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-600"
              />
              Comptabiliser en hors-forfait
            </label>

            <button
              type="submit"
              disabled={timeSaving}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-50 cursor-pointer"
            >
              {timeSaving ? "Enregistrement..." : "Logger ce temps"}
            </button>
          </form>

          {timeEntries.length > 0 && (
            <div className="pt-2 border-t border-zinc-100 space-y-1.5">
              {timeEntries.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-[11px] text-zinc-500"
                >
                  <span className="truncate pr-2">{entry.description || entry.userName}</span>
                  <span className="font-mono text-zinc-700 shrink-0">
                    {formatMinutes(entry.minutes)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Out-of-scope Quote Proposal (OWNER / ADMIN only) */}
        {canProposeQuote && (
          <div className="rounded-xl border border-zinc-200/80 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Validation hors-forfait
              </span>
              <span className="text-[11px] font-mono text-zinc-400">
                {ticket.clientHourlyRate} €/h
              </span>
            </div>

            {!showQuoteForm ? (
              <button
                type="button"
                onClick={() => setShowQuoteForm(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900 hover:border-indigo-300 hover:text-indigo-700 transition cursor-pointer"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                {ticket.quoteStatus === "NONE"
                  ? "Proposer un devis 1-clic"
                  : "Mettre à jour le devis"}
              </button>
            ) : (
              <form onSubmit={handleProposeQuote} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-zinc-600">Heures estimées</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={quoteHours}
                    onChange={(e) => setQuoteHours(e.target.value)}
                    className="w-24 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-mono text-right"
                  />
                </div>
                <div className="flex items-center justify-between text-xs bg-zinc-50 rounded-lg px-2.5 py-1.5">
                  <span className="text-zinc-500">Montant proposé</span>
                  <span className="font-mono font-semibold text-zinc-950">
                    {Math.round(
                      (parseFloat(quoteHours) || 0) * ticket.clientHourlyRate
                    ).toLocaleString("fr-FR")}{" "}
                    € HT
                  </span>
                </div>
                <textarea
                  required
                  rows={2}
                  value={quoteNote}
                  onChange={(e) => setQuoteNote(e.target.value)}
                  placeholder="Périmètre inclus dans ce devis..."
                  className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuoteForm(false)}
                    className="flex-1 rounded-lg border border-zinc-200 py-1.5 text-xs text-zinc-600 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={quoteSaving}
                    className="flex-1 rounded-lg bg-zinc-950 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
                  >
                    {quoteSaving ? "Envoi..." : "Envoyer au portail"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
