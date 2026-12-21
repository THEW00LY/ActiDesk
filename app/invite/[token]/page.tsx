import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { RolePill } from "@/components/ui/status-pills";
import { AcceptInviteForm } from "@/components/auth/AcceptInviteForm";

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const invite = await prisma.invitation.findUnique({
    where: { token },
    include: {
      organization: true,
      client: true,
    },
  });

  const isInvalid = !invite || Boolean(invite.acceptedAt) || invite.expiresAt < new Date();

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-5 py-12 bg-background">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white text-sm font-semibold">
              A
            </div>
            <span className="text-base font-semibold tracking-tight text-zinc-950">
              ActiDesk
            </span>
          </Link>
        </div>

        {isInvalid ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-7 text-center space-y-3">
            <h1 className="text-lg font-semibold text-zinc-950">Invitation invalide</h1>
            <p className="text-sm text-zinc-500">
              Ce lien d&apos;invitation a expiré ou a déjà été utilisé.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              Retour à la connexion
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
                Rejoindre {invite.organization.name}
              </h1>
              <div className="flex items-center justify-center gap-2 text-xs text-zinc-500">
                <span>Rôle attribué :</span>
                <RolePill role={invite.role} />
                {invite.client && (
                  <span>· {invite.client.company || invite.client.name}</span>
                )}
              </div>
            </div>

            <AcceptInviteForm token={invite.token} email={invite.email} />
          </div>
        )}
      </div>
    </main>
  );
}
