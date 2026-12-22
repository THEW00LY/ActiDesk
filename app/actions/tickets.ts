"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireActionAuth } from "@/lib/auth";
import { hasPermission, isClientRole, isInternalRole } from "@/lib/rbac";
import type { ActionResult } from "@/app/actions/auth";

const createTicketSchema = z.object({
  title: z.string().trim().min(3, "Le titre doit contenir au moins 3 caractères.").max(180),
  description: z.string().trim().min(5, "Décrivez brièvement votre demande.").max(4000),
  clientId: z.string().optional(),
  projectId: z.string().optional(),
  assigneeId: z.string().optional(),
  type: z.enum(["BUG", "EVOLUTION", "MAINTENANCE", "INCIDENT"]).default("BUG"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  estimatedHours: z.coerce.number().min(0).max(500).optional(),
});

const commentSchema = z.object({
  ticketId: z.string().min(1),
  body: z.string().trim().min(1, "Le message ne peut pas être vide.").max(4000),
  isInternal: z.boolean().default(false),
});

const timeEntrySchema = z.object({
  ticketId: z.string().min(1),
  minutes: z.coerce.number().int().min(5, "Minimum 5 minutes.").max(1440),
  description: z.string().trim().max(300).optional(),
  isOutOfScope: z.boolean().default(false),
});

const quoteSchema = z.object({
  ticketId: z.string().min(1),
  estimatedHours: z.coerce.number().min(0.5, "Minimum 0.5h.").max(500),
  quoteAmount: z.coerce.number().min(1, "Montant invalide.").max(100000),
  quoteNote: z.string().trim().min(3, "Précisez le périmètre du devis.").max(1000),
});

export async function createTicket(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionAuth();

    const parsed = createTicketSchema.safeParse({
      title: formData.get("title"),
      description: formData.get("description"),
      clientId: formData.get("clientId") || undefined,
      projectId: formData.get("projectId") || undefined,
      assigneeId: formData.get("assigneeId") || undefined,
      type: formData.get("type") || "BUG",
      priority: formData.get("priority") || "MEDIUM",
      estimatedHours: formData.get("estimatedHours") || undefined,
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
    }

    const resolvedClientId = isClientRole(ctx.membership.role)
      ? ctx.membership.clientId
      : parsed.data.clientId;

    if (!resolvedClientId) {
      return { ok: false, error: "Veuillez associer un client au ticket." };
    }

    const client = await prisma.client.findFirst({
      where: { id: resolvedClientId, organizationId: ctx.organization.id },
    });
    if (!client) {
      return { ok: false, error: "Client introuvable." };
    }

    // Vérification stricte anti-IDOR sur projectId et assigneeId
    let verifiedProjectId: string | null = null;
    if (parsed.data.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: parsed.data.projectId,
          organizationId: ctx.organization.id,
          clientId: client.id,
        },
        select: { id: true },
      });
      if (!project) {
        return { ok: false, error: "Le projet sélectionné n'appartient pas à ce client." };
      }
      verifiedProjectId = project.id;
    }

    let verifiedAssigneeId: string | null = null;
    if (isInternalRole(ctx.membership.role) && parsed.data.assigneeId) {
      const member = await prisma.membership.findFirst({
        where: {
          organizationId: ctx.organization.id,
          userId: parsed.data.assigneeId,
          role: { in: ["OWNER", "ADMIN", "TECH", "CONTRACTOR"] },
        },
        select: { userId: true },
      });
      if (!member) {
        return { ok: false, error: "Le membre assigné n'appartient pas à cet espace." };
      }
      verifiedAssigneeId = member.userId;
    }

    // Calcul automatique de l'échéance SLA selon la priorité et le contrat client
    const slaMultiplier =
      parsed.data.priority === "URGENT"
        ? 0.25
        : parsed.data.priority === "HIGH"
          ? 0.5
          : 1;
    const slaHours = Math.max(2, Math.round(client.slaResponseHours * slaMultiplier));
    const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000);

    // Création avec retry en cas de collision concurrente sur le numéro séquentiel ACT-N
    let ticket = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const last = await prisma.ticket.findFirst({
        where: { organizationId: ctx.organization.id },
        orderBy: { number: "desc" },
        select: { number: true },
      });
      const nextNumber = (last?.number ?? 0) + 1;

      try {
        ticket = await prisma.ticket.create({
          data: {
            number: nextNumber,
            organizationId: ctx.organization.id,
            clientId: client.id,
            projectId: verifiedProjectId,
            authorId: ctx.user.id,
            assigneeId: verifiedAssigneeId,
            title: parsed.data.title,
            description: parsed.data.description,
            type: parsed.data.type,
            priority: parsed.data.priority,
            status: "OPEN",
            estimatedHours: parsed.data.estimatedHours ?? null,
            slaDueAt,
          },
        });
        break;
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002" &&
          attempt < 2
        ) {
          continue;
        }
        throw err;
      }
    }

    if (!ticket) {
      return { ok: false, error: "Impossible d'attribuer un numéro au ticket." };
    }

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "TICKET_CREATED",
      entityType: "Ticket",
      entityId: ticket.id,
      metadata: { number: ticket.number, priority: ticket.priority },
    });

    revalidatePath("/tickets");
    revalidatePath("/portal");
    revalidatePath("/dashboard");
    revalidatePath("/workload");
    return { ok: true, data: { id: ticket.id } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de la création du ticket.",
    };
  }
}

export async function updateTicketMeta(
  ticketId: string,
  updates: {
    status?: "OPEN" | "IN_PROGRESS" | "WAITING_CLIENT" | "RESOLVED" | "CLOSED";
    priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    type?: "BUG" | "EVOLUTION" | "MAINTENANCE" | "INCIDENT";
    assigneeId?: string | null;
    estimatedHours?: number | null;
    isOutOfScope?: boolean;
  }
): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("tickets:manage");

    const ticket = await prisma.ticket.findFirst({
      where: {
        id: ticketId,
        organizationId: ctx.organization.id,
        ...(ctx.membership.role === "CONTRACTOR" ? { assigneeId: ctx.user.id } : {}),
      },
    });
    if (!ticket) {
      return { ok: false, error: "Ticket introuvable ou accès refusé." };
    }

    const resolvedAt =
      updates.status === "RESOLVED" || updates.status === "CLOSED"
        ? ticket.resolvedAt ?? new Date()
        : updates.status
          ? null
          : undefined;

    await prisma.ticket.update({
      where: { id: ticketId },
      data: {
        ...updates,
        ...(resolvedAt !== undefined ? { resolvedAt } : {}),
      },
    });

    revalidatePath("/tickets");
    revalidatePath(`/tickets/${ticketId}`);
    revalidatePath("/portal");
    revalidatePath("/dashboard");
    revalidatePath("/workload");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de la mise à jour.",
    };
  }
}

export async function addTicketComment(formData: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth();

    const parsed = commentSchema.safeParse({
      ticketId: formData.get("ticketId"),
      body: formData.get("body"),
      isInternal: formData.get("isInternal") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Message invalide." };
    }

    // Les clients ne peuvent JAMAIS poster de note interne
    const isInternal =
      parsed.data.isInternal && hasPermission(ctx.membership.role, "tickets:internal_notes");

    const ticket = await prisma.ticket.findFirst({
      where: {
        id: parsed.data.ticketId,
        organizationId: ctx.organization.id,
        ...(isClientRole(ctx.membership.role)
          ? {
              clientId: ctx.membership.clientId ?? "__none__",
              ...(ctx.membership.role === "CLIENT_USER" ? { authorId: ctx.user.id } : {}),
            }
          : {}),
      },
    });

    if (!ticket) {
      return { ok: false, error: "Ticket introuvable ou accès non autorisé." };
    }

    await prisma.ticketComment.create({
      data: {
        ticketId: ticket.id,
        authorId: ctx.user.id,
        body: parsed.data.body,
        isInternal,
      },
    });

    if (isInternalRole(ctx.membership.role) && !isInternal && !ticket.firstRespondedAt) {
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { firstRespondedAt: new Date() },
      });
    }

    revalidatePath(`/tickets/${ticket.id}`);
    revalidatePath(`/portal/tickets/${ticket.id}`);
    revalidatePath("/tickets");
    revalidatePath("/portal");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'envoi du message.",
    };
  }
}

export async function logTimeEntry(formData: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("time:log");

    const parsed = timeEntrySchema.safeParse({
      ticketId: formData.get("ticketId"),
      minutes: formData.get("minutes"),
      description: formData.get("description") || undefined,
      isOutOfScope: formData.get("isOutOfScope") === "true",
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Durée invalide." };
    }

    const ticket = await prisma.ticket.findFirst({
      where: {
        id: parsed.data.ticketId,
        organizationId: ctx.organization.id,
      },
    });

    if (!ticket) {
      return { ok: false, error: "Ticket introuvable." };
    }

    await prisma.timeEntry.create({
      data: {
        organizationId: ctx.organization.id,
        clientId: ticket.clientId,
        ticketId: ticket.id,
        projectId: ticket.projectId,
        userId: ctx.user.id,
        minutes: parsed.data.minutes,
        description: parsed.data.description || `Intervention #ACT-${ticket.number}`,
        billable: true,
        isOutOfScope: parsed.data.isOutOfScope || ticket.isOutOfScope,
      },
    });

    revalidatePath(`/tickets/${ticket.id}`);
    revalidatePath("/tickets");
    revalidatePath("/clients");
    revalidatePath("/dashboard");
    revalidatePath("/portal");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'enregistrement du temps.",
    };
  }
}

export async function proposeOutOfScopeQuote(formData: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("tickets:propose_quote");

    const parsed = quoteSchema.safeParse({
      ticketId: formData.get("ticketId"),
      estimatedHours: formData.get("estimatedHours"),
      quoteAmount: formData.get("quoteAmount"),
      quoteNote: formData.get("quoteNote"),
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Devis invalide." };
    }

    const ticket = await prisma.ticket.findFirst({
      where: { id: parsed.data.ticketId, organizationId: ctx.organization.id },
    });
    if (!ticket) {
      return { ok: false, error: "Ticket introuvable." };
    }

    await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        isOutOfScope: true,
        estimatedHours: parsed.data.estimatedHours,
        quoteAmount: parsed.data.quoteAmount,
        quoteNote: parsed.data.quoteNote,
        quoteStatus: "PENDING",
        quoteDecidedAt: null,
        status: "WAITING_CLIENT",
      },
    });

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "QUOTE_PROPOSED",
      entityType: "Ticket",
      entityId: ticket.id,
      metadata: {
        quoteAmount: parsed.data.quoteAmount,
        estimatedHours: parsed.data.estimatedHours,
      },
    });

    revalidatePath(`/tickets/${ticket.id}`);
    revalidatePath(`/portal/tickets/${ticket.id}`);
    revalidatePath("/portal");
    revalidatePath("/tickets");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Impossible d'envoyer le devis.",
    };
  }
}

export async function decideOutOfScopeQuote(
  ticketId: string,
  decision: "APPROVED" | "REJECTED"
): Promise<ActionResult> {
  try {
    const ctx = await requireActionAuth("tickets:approve_quote");

    const ticket = await prisma.ticket.findFirst({
      where: {
        id: ticketId,
        organizationId: ctx.organization.id,
        clientId: ctx.membership.clientId ?? "__none__",
        quoteStatus: "PENDING",
      },
    });

    if (!ticket) {
      return { ok: false, error: "Aucun devis en attente trouvé pour votre entreprise." };
    }

    await prisma.$transaction([
      prisma.ticket.update({
        where: { id: ticket.id },
        data: {
          quoteStatus: decision,
          quoteDecidedAt: new Date(),
          status: decision === "APPROVED" ? "IN_PROGRESS" : "CLOSED",
        },
      }),
      prisma.ticketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: ctx.user.id,
          isInternal: false,
          body:
            decision === "APPROVED"
              ? `Devis hors-forfait de ${ticket.quoteAmount?.toLocaleString("fr-FR")} € HT approuvé via le portail client.`
              : `Devis hors-forfait de ${ticket.quoteAmount?.toLocaleString("fr-FR")} € HT refusé via le portail client.`,
        },
      }),
    ]);

    await recordAuditLog({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: decision === "APPROVED" ? "QUOTE_APPROVED" : "QUOTE_REJECTED",
      entityType: "Ticket",
      entityId: ticket.id,
      metadata: { quoteAmount: ticket.quoteAmount },
    });

    revalidatePath("/portal");
    revalidatePath(`/portal/tickets/${ticket.id}`);
    revalidatePath(`/tickets/${ticket.id}`);
    revalidatePath("/tickets");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Action impossible.",
    };
  }
}
