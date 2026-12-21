import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { computeRetainerSummary, getCurrentMonthBounds } from "@/lib/retainer";
import { generateMonthlyReportWithAI } from "@/lib/ai";
import { isClientRole } from "@/lib/rbac";

const bodySchema = z.object({
  clientId: z.string().min(1),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const { ctx } = auth;

  const allowed =
    ctx.membership.role === "OWNER" ||
    ctx.membership.role === "ADMIN" ||
    ctx.membership.role === "TECH" ||
    ctx.membership.role === "CLIENT_ADMIN";

  if (!allowed) {
    return NextResponse.json({ error: "Privilèges insuffisants." }, { status: 403 });
  }

  const limit = checkRateLimit(`ai:report:${ctx.user.id}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Trop de requêtes IA. Réessayez dans ${limit.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Client invalide." }, { status: 400 });
    }

    const targetClientId = isClientRole(ctx.membership.role)
      ? ctx.membership.clientId
      : parsed.data.clientId;

    if (!targetClientId) {
      return NextResponse.json({ error: "Client non associé." }, { status: 400 });
    }

    const { start, end } = getCurrentMonthBounds();
    const client = await prisma.client.findFirst({
      where: { id: targetClientId, organizationId: ctx.organization.id },
      include: {
        timeEntries: {
          select: { minutes: true, isOutOfScope: true, loggedAt: true },
        },
        tickets: {
          where: {
            OR: [{ createdAt: { gte: start, lte: end } }, { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_CLIENT"] } }],
          },
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    if (!client) {
      return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    }

    const retainer = computeRetainerSummary({
      contractType: client.contractType,
      monthlyHours: client.monthlyHours,
      timeEntries: client.timeEntries,
    });

    const monthLabel = new Intl.DateTimeFormat("fr-FR", {
      month: "long",
      year: "numeric",
    }).format(new Date());

    const report = await generateMonthlyReportWithAI({
      orgName: ctx.organization.name,
      clientName: client.name,
      companyName: client.company,
      monthLabel,
      includedHours: retainer.includedHours,
      usedInScopeHours: retainer.usedInScopeHours,
      usedOutOfScopeHours: retainer.usedOutOfScopeHours,
      tickets: client.tickets.map((t) => ({
        number: t.number,
        title: t.title,
        type: t.type,
        status: t.status,
        isOutOfScope: t.isOutOfScope,
      })),
    });

    return NextResponse.json({ report, retainer, monthLabel }, { status: 200 });
  } catch (error) {
    console.error("AI report error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la génération du rapport mensuel." },
      { status: 500 }
    );
  }
}
