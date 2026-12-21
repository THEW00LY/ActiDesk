import { describe, it, expect } from "vitest";
import { hasPermission, isClientRole, isInternalRole } from "@/lib/rbac";
import { computeRetainerSummary, computeSlaState } from "@/lib/retainer";

describe("RBAC Permission Matrix", () => {
  it("cloisonne strictement les rôles internes et clients", () => {
    expect(isInternalRole("OWNER")).toBe(true);
    expect(isInternalRole("TECH")).toBe(true);
    expect(isClientRole("CLIENT_ADMIN")).toBe(true);
    expect(isClientRole("CLIENT_USER")).toBe(true);
    expect(isInternalRole("CLIENT_ADMIN")).toBe(false);
    expect(isClientRole("OWNER")).toBe(false);
  });

  it("empêche les rôles clients d'accéder aux notes internes et au workspace", () => {
    expect(hasPermission("CLIENT_ADMIN", "tickets:internal_notes")).toBe(false);
    expect(hasPermission("CLIENT_ADMIN", "dashboard:view")).toBe(false);
    expect(hasPermission("CLIENT_ADMIN", "tickets:approve_quote")).toBe(true);
    expect(hasPermission("CLIENT_USER", "tickets:approve_quote")).toBe(false);
    expect(hasPermission("CLIENT_USER", "portal:view_financials")).toBe(false);
  });

  it("restreint les paramètres org au OWNER et la gestion équipe à OWNER/ADMIN", () => {
    expect(hasPermission("OWNER", "org:settings")).toBe(true);
    expect(hasPermission("ADMIN", "org:settings")).toBe(false);
    expect(hasPermission("ADMIN", "team:manage")).toBe(true);
    expect(hasPermission("TECH", "team:manage")).toBe(false);
    expect(hasPermission("TECH", "tickets:propose_quote")).toBe(false);
    expect(hasPermission("TECH", "ai:use")).toBe(true);
  });
});

describe("Retainer & SLA Engine", () => {
  it("détecte le seuil d'alerte à 80% et sépare le hors-forfait", () => {
    const now = new Date("2026-12-15T12:00:00Z");
    const summary = computeRetainerSummary({
      contractType: "RETAINER_MONTHLY",
      monthlyHours: 10,
      now,
      timeEntries: [
        { minutes: 510, isOutOfScope: false, loggedAt: new Date("2026-12-10T10:00:00Z") }, // 8.5h
        { minutes: 120, isOutOfScope: true, loggedAt: new Date("2026-12-11T10:00:00Z") }, // 2h hors-forfait
        { minutes: 300, isOutOfScope: false, loggedAt: new Date("2026-11-10T10:00:00Z") }, // mois précédent ignoré
      ],
    });

    expect(summary.usedInScopeHours).toBe(8.5);
    expect(summary.usedOutOfScopeHours).toBe(2);
    expect(summary.remainingHours).toBe(1.5);
    expect(summary.usagePercent).toBe(85);
    expect(summary.status).toBe("warning");
  });

  it("évalue correctement un SLA dépassé vs respecté", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    const breached = computeSlaState({
      slaDueAt: new Date("2026-12-21T08:00:00Z"),
      status: "OPEN",
      resolvedAt: null,
      now,
    });
    expect(breached.tone).toBe("breached");

    const met = computeSlaState({
      slaDueAt: new Date("2026-12-21T16:00:00Z"),
      status: "RESOLVED",
      resolvedAt: new Date("2026-12-21T11:00:00Z"),
      now,
    });
    expect(met.tone).toBe("met");
  });
});
