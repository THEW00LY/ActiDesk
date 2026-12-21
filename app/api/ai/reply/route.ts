import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { draftReplyWithAI } from "@/lib/ai";

const bodySchema = z.object({
  ticketId: z.string().min(1),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;

  const limit = checkRateLimit(`ai:reply:${ctx.user.id}`, 20, 60_000);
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
      where: { id: parsed.data.ticketId, organizationId: ctx.organization.id },
      include: {
        client: true,
        comments: {
          orderBy: { createdAt: "asc" },
          take: 10,
          include: { author: { select: { name: true } } },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
    }

    const result = await draftReplyWithAI({
      ticketTitle: ticket.title,
      ticketDescription: ticket.description,
      clientName: ticket.client.company || ticket.client.name,
      isOutOfScope: ticket.isOutOfScope,
      quoteAmount: ticket.quoteAmount,
      recentComments: ticket.comments.map((c) => ({
        authorName: c.author.name,
        body: c.body,
        isInternal: c.isInternal,
      })),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("AI reply error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la rédaction de réponse IA." },
      { status: 500 }
    );
  }
}
