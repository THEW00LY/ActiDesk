import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/password";

const prisma = new PrismaClient();

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function addHours(base: Date, hours: number): Date {
  const d = new Date(base);
  d.setHours(d.getHours() + hours);
  return d;
}

async function main() {
  console.log("Seeding ActiDesk workspace...");

  const org = await prisma.organization.upsert({
    where: { slug: "atelier-koda" },
    update: {},
    create: {
      name: "Atelier Koda",
      slug: "atelier-koda",
      brandColor: "#4F46E5",
      defaultHourlyRate: 95,
      weeklyCapacityHours: 35,
    },
  });

  const passwordHash = hashPassword("ActiDesk2026!");

  const owner = await prisma.user.upsert({
    where: { email: "owner@actidesk.fr" },
    update: {},
    create: {
      email: "owner@actidesk.fr",
      name: "Camille Laurent",
      passwordHash,
    },
  });

  const tech = await prisma.user.upsert({
    where: { email: "tech@actidesk.fr" },
    update: {},
    create: {
      email: "tech@actidesk.fr",
      name: "Lucas Moreau",
      passwordHash,
    },
  });

  const clientAdmin = await prisma.user.upsert({
    where: { email: "client@lumina.fr" },
    update: {},
    create: {
      email: "client@lumina.fr",
      name: "Claire Delacroix",
      passwordHash,
    },
  });

  const clientUser = await prisma.user.upsert({
    where: { email: "user@lumina.fr" },
    update: {},
    create: {
      email: "user@lumina.fr",
      name: "Julien Mercier",
      passwordHash,
    },
  });

  // Clients & Contrats TMA
  const lumina = await prisma.client.upsert({
    where: {
      organizationId_email: {
        organizationId: org.id,
        email: "client@lumina.fr",
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      name: "Claire Delacroix",
      email: "client@lumina.fr",
      company: "Lumina Retail",
      contractType: "RETAINER_MONTHLY",
      monthlyHours: 10,
      hourlyRate: 95,
      slaResponseHours: 8,
      contractScope:
        "Maintenance corrective boutique Next.js / Stripe, mises à jour sécurité, petites adaptations CSS et suivi hébergement. Hors périmètre : nouvelles fonctionnalités métier, refontes de pages, connecteurs ERP ou exports comptables sur mesure.",
      notes: "Client historique — point mensuel le 1er mardi du mois.",
    },
  });

  const nordic = await prisma.client.upsert({
    where: {
      organizationId_email: {
        organizationId: org.id,
        email: "ops@nordic-logistique.fr",
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      name: "Marc Lefèvre",
      email: "ops@nordic-logistique.fr",
      company: "Nordic Logistique",
      contractType: "HOURS_BANK",
      monthlyHours: 20,
      hourlyRate: 110,
      slaResponseHours: 24,
      contractScope:
        "Support applicatif portail transporteurs, correctifs API PostgreSQL et monitoring infrastructure Docker. Hors périmètre : développements mobiles natifs et migrations de données tierces.",
      notes: "Banque de 20h renouvelable sur demande.",
    },
  });

  const verve = await prisma.client.upsert({
    where: {
      organizationId_email: {
        organizationId: org.id,
        email: "hugo@verve-studio.io",
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      name: "Hugo Bernard",
      email: "hugo@verve-studio.io",
      company: "Verve Studio",
      contractType: "TIME_AND_MATERIALS",
      monthlyHours: 6,
      hourlyRate: 90,
      slaResponseHours: 48,
      contractScope:
        "Accompagnement technique ponctuel, revues de code et optimisations performances Lighthouse.",
    },
  });

  // Memberships (RBAC)
  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: owner.id, organizationId: org.id } },
    update: { role: "OWNER" },
    create: {
      userId: owner.id,
      organizationId: org.id,
      role: "OWNER",
      weeklyCapacityHours: 35,
    },
  });

  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: tech.id, organizationId: org.id } },
    update: { role: "TECH" },
    create: {
      userId: tech.id,
      organizationId: org.id,
      role: "TECH",
      weeklyCapacityHours: 35,
    },
  });

  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: clientAdmin.id, organizationId: org.id } },
    update: { role: "CLIENT_ADMIN", clientId: lumina.id },
    create: {
      userId: clientAdmin.id,
      organizationId: org.id,
      role: "CLIENT_ADMIN",
      clientId: lumina.id,
      weeklyCapacityHours: 0,
    },
  });

  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: clientUser.id, organizationId: org.id } },
    update: { role: "CLIENT_USER", clientId: lumina.id },
    create: {
      userId: clientUser.id,
      organizationId: org.id,
      role: "CLIENT_USER",
      clientId: lumina.id,
      weeklyCapacityHours: 0,
    },
  });

  // Ne pas dupliquer les données si déjà seedées
  const existingTickets = await prisma.ticket.count({
    where: { organizationId: org.id },
  });

  if (existingTickets > 0) {
    console.log("Workspace déjà peuplé, seed ignoré.");
    return;
  }

  const now = new Date();

  // Projets avec dates et heures estimées (alimentent workload.ts)
  const projLuminaCheckout = await prisma.project.create({
    data: {
      organizationId: org.id,
      clientId: lumina.id,
      name: "Refonte tunnel paiement Stripe",
      description: "Migration Checkout v3, Apple Pay et webhooks idempotents.",
      budget: 5400,
      status: "IN_PROGRESS",
      estimatedHours: 36,
      startDate: addDays(now, -2),
      deadline: addDays(now, 12),
    },
  });

  const projNordicApi = await prisma.project.create({
    data: {
      organizationId: org.id,
      clientId: nordic.id,
      name: "Portail suivi colis v2",
      description: "Tableau de bord temps réel et exports CSV automatisés.",
      budget: 8200,
      status: "IN_PROGRESS",
      estimatedHours: 48,
      startDate: addDays(now, 1),
      deadline: addDays(now, 18),
    },
  });

  const projVervePerf = await prisma.project.create({
    data: {
      organizationId: org.id,
      clientId: verve.id,
      name: "Audit Core Web Vitals",
      description: "Optimisation LCP, cache ISR et réduction du bundle JS.",
      budget: 2400,
      status: "PENDING",
      estimatedHours: 16,
      startDate: addDays(now, 14),
      deadline: addDays(now, 24),
    },
  });

  // Tickets ITSM réalistes
  const t1 = await prisma.ticket.create({
    data: {
      number: 1,
      organizationId: org.id,
      clientId: lumina.id,
      projectId: projLuminaCheckout.id,
      authorId: clientUser.id,
      assigneeId: tech.id,
      title: "Erreur 500 sur la validation de code promo mobile",
      description:
        "Depuis la mise en prod de mardi, certains clients sur iOS Safari ont une erreur 500 lorsqu'ils saisissent un code promo en minuscules dans le panier.",
      type: "INCIDENT",
      priority: "URGENT",
      status: "IN_PROGRESS",
      estimatedHours: 2.5,
      slaDueAt: addHours(now, 3),
      firstRespondedAt: addHours(now, -1),
      aiSummary:
        "Incident critique checkout mobile : casse non normalisée sur la validation des codes promo.",
    },
  });

  const t2 = await prisma.ticket.create({
    data: {
      number: 2,
      organizationId: org.id,
      clientId: lumina.id,
      projectId: projLuminaCheckout.id,
      authorId: clientAdmin.id,
      assigneeId: owner.id,
      title: "Export comptable automatique vers Pennylane chaque vendredi",
      description:
        "Bonjour ! Est-ce qu'on pourrait ajouter une synchronisation automatique des factures Stripe vers notre espace Pennylane avec ventilation TVA par pays ?",
      type: "EVOLUTION",
      priority: "MEDIUM",
      status: "WAITING_CLIENT",
      estimatedHours: 6,
      isOutOfScope: true,
      quoteAmount: 570,
      quoteStatus: "PENDING",
      quoteNote:
        "Connecteur API Pennylane + mapping TVA multi-pays (6h estimées à 95 €/h HT, hors forfait TMA).",
      slaDueAt: addHours(now, 16),
      firstRespondedAt: addHours(now, -4),
      aiSummary:
        "Demande d'intégration comptable Pennylane avec ventilation TVA automatisée.",
      aiScopeWarning:
        "Hors périmètre probable : le contrat TMA Lumina exclut explicitement les connecteurs ERP et exports comptables sur mesure.",
    },
  });

  const t3 = await prisma.ticket.create({
    data: {
      number: 3,
      organizationId: org.id,
      clientId: lumina.id,
      authorId: clientAdmin.id,
      assigneeId: tech.id,
      title: "Mise à jour de sécurité Next.js & audit dépendances",
      description: "Application du dernier patch de sécurité mensuel et vérification CI.",
      type: "MAINTENANCE",
      priority: "LOW",
      status: "RESOLVED",
      estimatedHours: 2,
      slaDueAt: addDays(now, -3),
      firstRespondedAt: addDays(now, -4),
      resolvedAt: addDays(now, -2),
    },
  });

  const t4 = await prisma.ticket.create({
    data: {
      number: 4,
      organizationId: org.id,
      clientId: nordic.id,
      projectId: projNordicApi.id,
      authorId: owner.id,
      assigneeId: tech.id,
      title: "Lenteur sur l'export CSV de plus de 10 000 bordereaux",
      description:
        "L'équipe exploitation signale un timeout au bout de 30s quand elle exporte tout le trimestre.",
      type: "BUG",
      priority: "HIGH",
      status: "OPEN",
      estimatedHours: 4,
      slaDueAt: addHours(now, 18),
    },
  });

  const t5 = await prisma.ticket.create({
    data: {
      number: 5,
      organizationId: org.id,
      clientId: verve.id,
      projectId: projVervePerf.id,
      authorId: owner.id,
      assigneeId: owner.id,
      title: "Décalage d'affichage sur la grille portfolio Safari 18",
      description: "Les cartes se superposent légèrement lors du redimensionnement rapide.",
      type: "BUG",
      priority: "LOW",
      status: "OPEN",
      estimatedHours: 1.5,
      slaDueAt: addHours(now, 40),
    },
  });

  // Commentaires (publics + notes internes)
  await prisma.ticketComment.createMany({
    data: [
      {
        ticketId: t1.id,
        authorId: tech.id,
        body: "Bien reçu Julien, je reproduis l'erreur sur les logs Stripe et je prépare un correctif prioritaire.",
        isInternal: false,
      },
      {
        ticketId: t1.id,
        authorId: tech.id,
        body: "Note interne : la requête Prisma cherche `code: input` sans `.toUpperCase()`. Fix rapide + test unitaire à pousser avant 17h.",
        isInternal: true,
      },
      {
        ticketId: t2.id,
        authorId: owner.id,
        body: "Bonjour Claire, cette intégration Pennylane sort du cadre de la maintenance corrective mensuelle. Je vous ai préparé une estimation forfaitaire de 6h (570 € HT) que vous pouvez valider directement ci-dessus.",
        isInternal: false,
      },
      {
        ticketId: t3.id,
        authorId: tech.id,
        body: "Patch sécurité appliqué en production, zéro régression sur le tunnel d'achat.",
        isInternal: false,
      },
    ],
  });

  // Entrées de temps (Lumina à 8.5h / 10h ce mois -> déclenche l'alerte visuelle 85% !)
  await prisma.timeEntry.createMany({
    data: [
      {
        organizationId: org.id,
        clientId: lumina.id,
        ticketId: t3.id,
        userId: tech.id,
        minutes: 150,
        description: "Patch sécurité mensuel & tests non-régression",
        billable: true,
        isOutOfScope: false,
        loggedAt: addDays(now, -2),
      },
      {
        organizationId: org.id,
        clientId: lumina.id,
        ticketId: t1.id,
        userId: tech.id,
        minutes: 90,
        description: "Diagnostic logs checkout mobile & reproduction",
        billable: true,
        isOutOfScope: false,
        loggedAt: now,
      },
      {
        organizationId: org.id,
        clientId: lumina.id,
        projectId: projLuminaCheckout.id,
        userId: owner.id,
        minutes: 270,
        description: "Maintenance webhooks Stripe & ajustements panier",
        billable: true,
        isOutOfScope: false,
        loggedAt: addDays(now, -5),
      },
      {
        organizationId: org.id,
        clientId: nordic.id,
        ticketId: t4.id,
        userId: tech.id,
        minutes: 120,
        description: "Analyse requête SQL lente sur export trimestriel",
        billable: true,
        isOutOfScope: false,
        loggedAt: addDays(now, -1),
      },
      {
        organizationId: org.id,
        clientId: nordic.id,
        projectId: projNordicApi.id,
        userId: owner.id,
        minutes: 360,
        description: "Architecture API suivi colis & monitoring Docker",
        billable: true,
        isOutOfScope: false,
        loggedAt: addDays(now, -4),
      },
    ],
  });

  await prisma.auditLog.create({
    data: {
      organizationId: org.id,
      actorId: owner.id,
      action: "QUOTE_PROPOSED",
      entityType: "Ticket",
      entityId: t2.id,
      metadata: { amount: 570, estimatedHours: 6 },
    },
  });

  console.log("Seed ActiDesk terminé avec succès !");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
