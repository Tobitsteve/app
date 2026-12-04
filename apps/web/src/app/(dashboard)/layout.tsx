"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FolderKanban,
  Wallet,
  Package,
  Users,
  ClipboardList,
  Bell,
  History,
  FileText,
  Settings,
  Menu,
  X,
  LogOut,
  Briefcase,
  MessageSquare,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/brand/logo";
import { UserProvider, useUser } from "@/contexts/UserContext";

// ── Navigation ─────────────────────────────────────────────────────────────

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Roles that can see this item */
  roles: string[];
};

const ALL_ROLES = ["patron", "admin", "conducteur", "comptable", "magasinier"];
const PATRON_ONLY = ["patron", "admin"];
const PATRON_AND_CHEF = ["patron", "admin", "conducteur"];

const PATRON_NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Pilotage",
    items: [
      { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard, roles: PATRON_ONLY },
      { href: "/projects", label: "Mes chantiers", icon: FolderKanban, roles: PATRON_ONLY },
      { href: "/tasks", label: "Travaux et tâches", icon: ClipboardList, roles: PATRON_AND_CHEF },
    ],
  },
  {
    label: "Ressources",
    items: [
      { href: "/finances", label: "Finances", icon: Wallet, roles: PATRON_ONLY },
      { href: "/stocks", label: "Matériaux et stocks", icon: Package, roles: PATRON_AND_CHEF },
      { href: "/personnel", label: "Personnel", icon: Users, roles: PATRON_AND_CHEF },
      { href: "/clients", label: "Clients", icon: Users, roles: PATRON_ONLY },
      { href: "/clients/retours", label: "Retours clients", icon: MessageSquare, roles: PATRON_ONLY },
    ],
  },
  {
    label: "Suivi",
    items: [

      { href: "/alerts", label: "Alertes", icon: Bell, roles: ALL_ROLES },
      { href: "/history", label: "Historique", icon: History, roles: PATRON_ONLY },
      { href: "/reports", label: "Rapports et exports", icon: FileText, roles: PATRON_ONLY },
    ],
  },
];

const CLIENT_NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Mon chantier",
    items: [
      { href: "/client", label: "Vue d'ensemble", icon: LayoutDashboard, roles: ["client"] },
      { href: "/client/projets", label: "Mon chantier", icon: FolderKanban, roles: ["client"] },
      { href: "/client/progression", label: "Progression", icon: ClipboardList, roles: ["client"] },
    ],
  },
  {
    label: "Suivi",
    items: [
      { href: "/client/medias", label: "Photos & vidéos", icon: Package, roles: ["client"] },
      { href: "/client/rapports", label: "Rapports publiés", icon: FileText, roles: ["client"] },
      { href: "/client/suggestions", label: "Mes suggestions", icon: Bell, roles: ["client"] },
      { href: "/client/notifications", label: "Notifications", icon: Bell, roles: ["client"] },
    ],
  },
];

const CHEF_NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Mon espace",
    items: [
      { href: "/chef", label: "Mon tableau de bord", icon: LayoutDashboard, roles: ["conducteur"] },
      { href: "/chef/chantiers", label: "Mes chantiers", icon: FolderKanban, roles: ["conducteur"] },
      { href: "/chef/taches", label: "Mes tâches", icon: ClipboardList, roles: ["conducteur"] },
    ],
  },
  {
    label: "Terrain",
    items: [
      { href: "/chef/equipe", label: "Mon équipe", icon: Users, roles: ["conducteur"] },
      { href: "/chef/presences", label: "Présences", icon: Briefcase, roles: ["conducteur"] },
      { href: "/chef/stock", label: "Stock chantier", icon: Package, roles: ["conducteur"] },
    ],
  },
  {
    label: "Suivi",
    items: [
      { href: "/chef/rapports", label: "Mes rapports", icon: FileText, roles: ["conducteur"] },
      { href: "/chef/retours-clients", label: "Retours clients", icon: MessageSquare, roles: ["conducteur"] },
      { href: "/alerts", label: "Alertes", icon: Bell, roles: ALL_ROLES },
    ],
  },
];

// Onglets du bas sur téléphone (pouce) : 4 accès directs + « Menu »
const BOTTOM_NAV: Record<"patron" | "chef" | "client", { href: string; label: string; icon: NavItem["icon"] }[]> = {
  patron: [
    { href: "/dashboard", label: "Accueil", icon: LayoutDashboard },
    { href: "/projects", label: "Chantiers", icon: FolderKanban },
    { href: "/tasks", label: "Tâches", icon: ClipboardList },
    { href: "/finances", label: "Finances", icon: Wallet },
  ],
  chef: [
    { href: "/chef", label: "Accueil", icon: LayoutDashboard },
    { href: "/chef/taches", label: "Tâches", icon: ClipboardList },
    { href: "/chef/presences", label: "Présences", icon: Briefcase },
    { href: "/chef/stock", label: "Stock", icon: Package },
  ],
  client: [
    { href: "/client", label: "Accueil", icon: LayoutDashboard },
    { href: "/client/progression", label: "Progression", icon: ClipboardList },
    { href: "/client/medias", label: "Photos", icon: Package },
    { href: "/client/suggestions", label: "Échanges", icon: MessageSquare },
  ],
};

// ── Inner layout (uses context) ────────────────────────────────────────────

function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { role, isPatron, isChef, isClient, loading, organizationName, user } = useUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const isOnClientSpace = isClient || pathname === "/client" || pathname.startsWith("/client/");
  const navGroups = isOnClientSpace ? CLIENT_NAV : (isChef || pathname.startsWith("/chef")) ? CHEF_NAV : PATRON_NAV;
  const filteredGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        !role ? true : item.roles.includes(role) || item.roles.includes("patron") && isPatron
      ),
    }))
    .filter((group) => group.items.length > 0);

  const space = isOnClientSpace ? "client" : (isChef || pathname.startsWith("/chef")) ? "chef" : "patron";
  const bottom = BOTTOM_NAV[space];

  return (
    <div className="flex min-h-screen">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 transform flex-col bg-sidebar text-sidebar-foreground transition-transform duration-300 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:translate-x-0 lg:pb-0 lg:pt-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href={isOnClientSpace ? "/client" : (isChef || pathname.startsWith("/chef")) ? "/chef" : "/dashboard"}>
            <Logo tone="light" />
          </Link>
          <button
            className="rounded-md p-1 hover:bg-white/10 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fermer le menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role badge */}
        <div className="px-5 pb-3">
          <div className="rounded-lg bg-white/5 px-3 py-2">
            <p className="text-[0.68rem] font-semibold uppercase tracking-widest text-primary-300/70">
              {isOnClientSpace ? "Client" : (isChef || pathname.startsWith("/chef")) ? "Chef de chantier" : isPatron ? "Patron" : role || "—"}
            </p>
            <p className="text-xs text-sidebar-foreground/70 truncate">
              {organizationName || user?.email || ""}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {filteredGroups.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-[0.68rem] font-semibold uppercase tracking-widest text-primary-300/70">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-white/10 text-white"
                          : "text-sidebar-foreground/70 hover:bg-white/5 hover:text-white"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          {/* Settings only for patron */}
          {isPatron && (
            <Link
              href="/settings"
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                pathname === "/settings"
                  ? "bg-white/10 text-white"
                  : "text-sidebar-foreground/70 hover:bg-white/5 hover:text-white"
              )}
            >
              <Settings className="h-4 w-4" />
              Paramètres
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/70 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-4 border-b bg-card/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur lg:px-6">
          <button className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          {loading && <span className="text-xs text-muted-foreground" role="status">Chargement…</span>}
        </header>
        <main className="flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:p-6 lg:pb-6">{children}</main>
      </div>

      {/* Navigation basse (téléphone) */}
      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {bottom.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/dashboard" && href !== "/chef" && href !== "/client" && pathname.startsWith(href + "/"));
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.68rem] font-medium", active ? "text-accent-600" : "text-muted-foreground")}>
                  <Icon className="h-5 w-5" />{label}
                </Link>
              </li>
            );
          })}
          <li>
            <button onClick={() => setSidebarOpen(true)} className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[0.68rem] font-medium text-muted-foreground">
              <Menu className="h-5 w-5" />Menu
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}

// ── Wrapper with provider ──────────────────────────────────────────────────

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <DashboardShell>{children}</DashboardShell>
    </UserProvider>
  );
}
