import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";
import type { OrgRole } from "@prisma/client";
import { isInternalRole } from "@/lib/rbac";
import { RolePill } from "@/components/ui/status-pills";
import { logoutAction } from "@/app/actions/auth";

interface PortalShellProps {
  orgName: string;
  clientLabel: string;
  userName: string;
  role: OrgRole;
  children: React.ReactNode;
}

export function PortalShell({
  orgName,
  clientLabel,
  userName,
  role,
  children,
}: PortalShellProps) {
  const isPreview = isInternalRole(role);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {isPreview && (
        <div className="bg-zinc-950 text-zinc-200 text-xs px-4 py-2 flex items-center justify-center gap-3">
          <span>Mode aperçu Portail Client — connecté en tant qu&apos;équipe {orgName}</span>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-white hover:bg-white/20 transition-colors"
          >
            <ArrowLeft className="h-3 w-3" />
            Retour studio
          </Link>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 h-14 flex items-center justify-between gap-4">
          <Link href="/portal" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-white text-xs font-semibold">
              {orgName.slice(0, 1).toUpperCase()}
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold tracking-tight text-zinc-950 truncate">
                {orgName}
              </span>
              <span className="text-zinc-300">/</span>
              <span className="text-xs font-medium text-zinc-600 truncate">
                Portail {clientLabel}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-zinc-500">{userName}</span>
            <RolePill role={role} />
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-7 sm:px-8 sm:py-9">
        {children}
      </main>

      <footer className="border-t border-zinc-200/70 py-4 text-center text-[11px] text-zinc-400">
        Propulsé par <span className="font-medium text-zinc-600">ActiDesk</span> — Suivi TMA
        transparent ·{" "}
        <Link href="/legal" className="hover:text-zinc-600 underline underline-offset-2">
          Confidentialité & RGPD
        </Link>
      </footer>
    </div>
  );
}
