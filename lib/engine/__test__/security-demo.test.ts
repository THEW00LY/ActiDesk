import { describe, it, expect } from "vitest";
import { isDemoOrganization, isProtectedDemoEmail } from "@/lib/demo";
import { checkRateLimit } from "@/lib/rate-limit";

describe("Demo Guard & Rate Limiter", () => {
  it("identifie l'organisation démo et les comptes démo protégés", () => {
    expect(isDemoOrganization("atelier-koda")).toBe(true);
    expect(isDemoOrganization("mon-studio")).toBe(false);
    expect(isProtectedDemoEmail("OWNER@actidesk.fr")).toBe(true);
    expect(isProtectedDemoEmail("client@lumina.fr")).toBe(true);
    expect(isProtectedDemoEmail("nouveau@client.fr")).toBe(false);
  });

  it("bloque les requêtes au-delà du quota configuré", () => {
    const key = `test-limit-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
