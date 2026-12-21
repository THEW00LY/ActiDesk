"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { decideOutOfScopeQuote } from "@/app/actions/tickets";

export function QuoteDecisionButtons({
  ticketId,
  disabled = false,
}: {
  ticketId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "APPROVED" | "REJECTED") {
    setLoading(decision);
    setError(null);
    const res = await decideOutOfScopeQuote(ticketId, decision);
    setLoading(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || loading !== null}
          onClick={() => decide("APPROVED")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {loading === "APPROVED" ? "Validation..." : "Approuver le devis"}
        </button>
        <button
          type="button"
          disabled={disabled || loading !== null}
          onClick={() => decide("REJECTED")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <XCircle className="h-3.5 w-3.5" />
          {loading === "REJECTED" ? "Refus..." : "Refuser"}
        </button>
      </div>
      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}
