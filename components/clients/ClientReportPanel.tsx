"use client";

import { useState } from "react";
import { Sparkles, Copy, Check, Loader2, FileText } from "lucide-react";
import type { MonthlyReportResult } from "@/lib/ai";
import { copyToClipboard } from "@/lib/clipboard";

export function ClientReportPanel({
  clientId,
  clientLabel,
}: {
  clientId: string;
  clientLabel: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<MonthlyReportResult | null>(null);
  const [monthLabel, setMonthLabel] = useState<string>("");
  const [copied, setCopied] = useState(false);

  async function generateReport() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de la génération.");
      setReport(data.report);
      setMonthLabel(data.monthLabel);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inattendue.");
    } finally {
      setLoading(false);
    }
  }

  async function copyReport() {
    if (!report) return;
    const text = [
      report.headline,
      "",
      report.executiveSummary,
      "",
      "Points clés :",
      ...report.highlights.map((h) => `- ${h}`),
      "",
      `SLA & suivi : ${report.slaSummary}`,
      "",
      "Recommandations :",
      ...report.recommendations.map((r) => `- ${r}`),
    ].join("\n");

    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="rounded-xl border border-indigo-200/80 bg-white p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-950">
            <FileText className="h-4 w-4 text-indigo-600" />
            Rapport mensuel exécutif (IA)
          </div>
          <p className="text-xs text-zinc-500">
            Synthèse claire orientée valeur business pour {clientLabel}.
          </p>
        </div>

        <button
          type="button"
          onClick={generateReport}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {loading ? "Rédaction..." : report ? "Régénérer le bilan" : "Générer le rapport"}
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}

      {report && (
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase text-zinc-400">
                {monthLabel} · {report.provider === "openai" ? "gpt-4o-mini" : "mode local"}
              </span>
              <h3 className="text-base font-semibold text-zinc-950 mt-0.5">
                {report.headline}
              </h3>
            </div>
            <button
              type="button"
              onClick={copyReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copié
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copier
                </>
              )}
            </button>
          </div>

          <p className="text-sm text-zinc-700 leading-relaxed">{report.executiveSummary}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-zinc-900">Interventions marquantes</p>
              <ul className="space-y-1 text-xs text-zinc-600 list-disc pl-4">
                {report.highlights.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-zinc-900">Recommandations</p>
              <ul className="space-y-1 text-xs text-zinc-600 list-disc pl-4">
                {report.recommendations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <p className="text-xs text-zinc-500 border-t border-zinc-200/80 pt-3">
            {report.slaSummary}
          </p>
        </div>
      )}
    </div>
  );
}
