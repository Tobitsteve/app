/** Construit la Content-Security-Policy (avec nonce) pour chaque requête. */
export function buildCsp(opts: { nonce: string; supabaseUrl?: string; isDev: boolean }): string {
  let supaHttp = "";
  let supaWs = "";
  if (opts.supabaseUrl) {
    try {
      const u = new URL(opts.supabaseUrl);
      supaHttp = u.origin;
      supaWs = `wss://${u.host}`;
    } catch {
      /* URL invalide : on ne l'autorise pas */
    }
  }
  const d: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${opts.nonce}'`, "'strict-dynamic'", ...(opts.isDev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", supaHttp].filter(Boolean),
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", supaHttp, supaWs, ...(opts.isDev ? ["ws:", "http://localhost:*"] : [])].filter(Boolean),
    "media-src": ["'self'", "blob:", supaHttp].filter(Boolean),
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(d).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!opts.isDev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}
