import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { computeRetainerSummary } from "@/lib/retainer";
import { analyzeTicketWithAI } from "@/lib/ai";

const bodySchema = z.object({
  ticketId: z.string().min(1),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;

  const limit = checkRateLimit(`ai:triage:${ctx.user.id}`, 20, 60_000);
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
      return NextResponse.json({ error: "Identifiant de ticket invalide." }, { status: 400 });
    }

    const ticket = await prisma.ticket.findFirst({
      where: {
        id: parsed.data.ticketId,
        organizationId: ctx.organization.id,
      },
      include: {
        client: {
          include: {
            timeEntries: {
              select: { minutes: true, isOutOfScope: true, loggedAt: true },
            },
          },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
    }

    const retainer = computeRetainerSummary({
      contractType: ticket.client.contractType,
      monthlyHours: ticket.client.monthlyHours,
      timeEntries: ticket.client.timeEntries,
    });

    const result = await analyzeTicketWithAI({
      title: ticket.title,
      description: ticket.description,
      clientName: ticket.client.company || ticket.client.name,
      contractScope: ticket.client.contractScope,
      remainingHours: retainer.remainingHours,
      hourlyRate: ticket.client.hourlyRate,
    });

    await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        aiSummary: result.summary,
        aiScopeWarning: result.isOutOfScope ? result.scopeReason : null,
        estimatedHours: ticket.estimatedHours ?? result.estimatedHours,
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("AI triage error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'analyse IA du ticket." },
      { status: 500 }
    );
  }
}
