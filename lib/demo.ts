export const DEMO_ORG_SLUG = "atelier-koda";

export const PROTECTED_DEMO_EMAILS = new Set([
  "owner@actidesk.fr",
  "tech@actidesk.fr",
  "client@lumina.fr",
  "user@lumina.fr",
]);

export function isDemoOrganization(slug: string): boolean {
  return slug === DEMO_ORG_SLUG;
}

export function isProtectedDemoEmail(email: string): boolean {
  return PROTECTED_DEMO_EMAILS.has(email.toLowerCase());
}

export function isDemoModeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}

export const DEMO_PROTECTED_ERROR =
  "Action désactivée sur l'espace de démonstration partagé. Créez votre propre studio gratuit pour disposer de tous les droits.";
