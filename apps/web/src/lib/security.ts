/**
 * Utilitaires de sécurité côté client.
 * (La vraie barrière reste la RLS Supabase : ceci ne fait que durcir l'interface.)
 */

/** N'autorise que les chemins internes : bloque //evil.com, https://..., \evil, javascript: */
export function safeRedirect(target: string | null | undefined, fallback = "/dashboard"): string {
  if (!target) return fallback;
  if (!target.startsWith("/") || target.startsWith("//") || target.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(target)) return fallback;
  try {
    const u = new URL(target, "http://localhost");
    if (u.origin !== "http://localhost") return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}

export const PASSWORD_MIN_LENGTH = 10;

/** Retourne un message d'erreur en français, ou null si le mot de passe est acceptable. */
export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (password.length > 128) return "Le mot de passe est trop long (128 caractères maximum).";
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Le mot de passe doit contenir au moins une lettre et un chiffre.";
  }
  const weak = ["password123", "motdepasse1", "azerty1234", "1234567890", "qwerty1234", "buildtrack1"];
  if (weak.includes(password.toLowerCase())) return "Ce mot de passe est trop courant.";
  return null;
}

/** Message générique : ne révèle jamais si c'est l'e-mail ou le mot de passe qui est faux. */
export const GENERIC_LOGIN_ERROR = "E-mail ou mot de passe incorrect.";
