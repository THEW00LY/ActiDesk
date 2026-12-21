import { prisma } from "@/lib/prisma";
import type { AuthContext } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";

export async function WorkspaceLayout({
  ctx,
  children,
}: {
  ctx: AuthContext;
  children: React.ReactNode;
}) {
  const openTicketsCount = await prisma.ticket.count({
    where: {
      organizationId: ctx.organization.id,
      status: { in: ["OPEN", "IN_PROGRESS", "WAITING_CLIENT"] },
      ...(ctx.membership.role === "CONTRACTOR" ? { assigneeId: ctx.user.id } : {}),
    },
  });

  return (
    <AppShell
      orgName={ctx.organization.name}
      userName={ctx.user.name}
      userEmail={ctx.user.email}
      role={ctx.membership.role}
      openTicketsCount={openTicketsCount}
    >
      {children}
    </AppShell>
  );
}
