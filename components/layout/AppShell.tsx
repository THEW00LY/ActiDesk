"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Inbox,
  Building2,
  FolderKanban,
  Activity,
  ShieldCheck,
  ExternalLink,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import type { OrgRole } from "@prisma/client";
import { hasPermission, type Permission } from "@/lib/rbac";
import { RolePill } from "@/components/ui/status-pills";
import { logoutAction } from "@/app/actions/auth";

interface AppShellProps {
  orgName: string;
  userName: string;
  userEmail: string;
  role: OrgRole;
  openTicketsCount?: number;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  badge?: number;
}

export function AppShell({
  orgName,
  userName,
  userEmail,
  role,
  openTicketsCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const allNavItems: NavItem[] = [
    { href: "/dashboard", label: "Aperçu", icon: LayoutGrid, permission: "dashboard:view" },
    {
      href: "/tickets",
      label: "Tickets",
      icon: Inbox,
      badge: openTicketsCount,
    },
    { href: "/clients", label: "Clients & TMA", icon: Building2, permission: "clients:read" },
    { href: "/projects", label: "Projets", icon: FolderKanban, permission: "projects:read" },
    { href: "/workload", label: "Capacité", icon: Activity, permission: "workload:view" },
    { href: "/team", label: "Équipe & Rôles", icon: ShieldCheck, permission: "team:read" },
  ];

  const navItems = allNavItems.filter(
    (item) => !item.permission || hasPermission(role, item.permission)
  );

  const canPreviewPortal = hasPermission(role, "portal:access");

  const initials = userName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Workspace Header */}
        <div className="flex items-center justify-between px-4 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-white text-xs font-semibold tracking-tight shadow-xs">
              A
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-tight text-zinc-950 truncate">
                {orgName}
              </p>
              <p className="text-[11px] text-zinc-500 leading-none mt-0.5">ActiDesk</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-md p-1 text-zinc-500 hover:bg-zinc-100"
            aria-label="Fermer le menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="mt-2 px-2.5 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  isActive
                    ? "bg-zinc-900/[0.06] text-zinc-950"
                    : "text-zinc-600 hover:bg-zinc-900/[0.035] hover:text-zinc-950"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${isActive ? "text-indigo-600" : "text-zinc-400"}`}
                  />
                  {item.label}
                </span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="font-mono tabular-nums text-[11px] rounded-md bg-zinc-200/70 px-1.5 py-0.5 text-zinc-700">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {canPreviewPortal && (
          <div className="mt-6 px-3">
            <Link
              href="/portal"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-lg border border-zinc-200/90 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
            >
              <span>Aperçu Portail Client</span>
              <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
            </Link>
          </div>
        )}
      </div>

      {/* User Footer */}
      <div className="border-t border-zinc-200/80 p-3 space-y-2.5">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-700">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-medium text-zinc-900 truncate">{userName}</p>
            </div>
            <p className="text-[11px] text-zinc-500 truncate">{userEmail}</p>
          </div>
        </div>
        <div className="flex items-center justify-between px-1">
          <RolePill role={role} />
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              Sortir
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[232px] lg:shrink-0 lg:flex-col border-r border-zinc-200/80 bg-sidebar sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-sidebar border-r border-zinc-200 h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200/80 bg-white/90 backdrop-blur px-4 py-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100"
            aria-label="Ouvrir le menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold tracking-tight">{orgName}</span>
          <RolePill role={role} />
        </header>

        <main className="flex-1 px-5 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
