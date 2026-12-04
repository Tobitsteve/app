/**
 * Garde de routes par rôle (utilisée par le middleware, donc côté SERVEUR).
 * Défense en profondeur : la vraie barrière reste la RLS en base.
 */
export type Role = "patron" | "admin" | "conducteur" | "comptable" | "magasinier" | "client";

const PRIORITY: Role[] = ["patron", "admin", "conducteur", "comptable", "magasinier", "client"];

/** Rôle principal quand un utilisateur a plusieurs adhésions (interne avant client). */
export function pickPrimaryRole(roles: string[]): Role | null {
  for (const r of PRIORITY) if (roles.includes(r)) return r;
  return null;
}

export function homeFor(role: Role | null): string {
  switch (role) {
    case "conducteur": return "/chef";
    case "client": return "/client";
    case "comptable": return "/finances";
    case "magasinier": return "/stocks";
    case null: return "/onboarding";
    default: return "/dashboard";
  }
}

const starts = (p: string, prefix: string) => p === prefix || p.startsWith(prefix + "/");

// Réservé au patron / admin
const OWNER_ONLY = ["/settings", "/clients", "/projects/new"];
// Interdit au chef de chantier (il utilise /chef)
const NOT_FOR_CHEF = ["/dashboard", "/projects", "/finances", "/reports", "/history"];

/** Retourne le chemin de redirection si l'accès est interdit, sinon null. */
export function guardRoute(pathname: string, role: Role | null): string | null {
  // Ouvert à tout utilisateur connecté : acceptation d'invitation
  if (starts(pathname, "/client/accept") || starts(pathname, "/invite") ||
      starts(pathname, "/api/client/accept-invitation")) return null;

  if (role === null) return starts(pathname, "/onboarding") ? null : "/onboarding";

  if (role === "client") {
    return starts(pathname, "/client") || starts(pathname, "/api/client") ? null : "/client";
  }

  // Rôles internes : jamais l'espace client
  if (starts(pathname, "/client") || starts(pathname, "/api/client")) return homeFor(role);

  const isOwner = role === "patron" || role === "admin";
  if (!isOwner && OWNER_ONLY.some((x) => starts(pathname, x))) return homeFor(role);
  if (role === "conducteur" && NOT_FOR_CHEF.some((x) => starts(pathname, x))) return "/chef";
  if (role !== "conducteur" && starts(pathname, "/chef")) return homeFor(role);
  if ((role === "comptable" || role === "magasinier") && starts(pathname, "/dashboard")) return homeFor(role);
  return null;
}
