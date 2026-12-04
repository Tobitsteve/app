import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp } from "@/lib/csp";
import { guardRoute, homeFor, pickPrimaryRole } from "@/lib/route-guard";

const PROTECTED = [
  "/dashboard", "/projects", "/finances", "/stocks", "/personnel", "/tasks", "/alerts",
  "/history", "/reports", "/settings", "/onboarding", "/chef", "/client", "/clients", "/invite",
  "/api/client",
];

const DEV_MOCK = process.env.NEXT_PUBLIC_ENABLE_MOCK === "1" && process.env.NODE_ENV !== "production";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // CSP avec nonce, transmis à Next pour ses scripts inline
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp({ nonce, supabaseUrl, isDev: process.env.NODE_ENV !== "production" });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);
  const next = () => {
    const r = NextResponse.next({ request: { headers: requestHeaders } });
    r.headers.set("Content-Security-Policy", csp);
    return r;
  };

  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"));

  // Mode démo local explicitement activé (jamais en production)
  if (DEV_MOCK && (!supabaseUrl || !supabaseAnonKey)) return next();

  // FAIL-CLOSED : sans configuration, aucune route métier n'est accessible
  if (!supabaseUrl || !supabaseAnonKey) {
    if (!isProtected) return next();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  let response = next();
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = next();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Sans cookie de session Supabase, inutile d'interroger le réseau : visiteur anonyme.
  // Si Supabase est injoignable (5 s), on traite l'utilisateur comme NON connecté (fail-closed).
  const hasSessionCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  const user = hasSessionCookie
    ? await Promise.race([
        supabase.auth.getUser().then((r) => r.data.user).catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
      ])
    : null;

  if (!user) {
    if (!isProtected) return response;
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("redirect", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  // Rôle principal de l'utilisateur (RLS : il ne peut lire que ses propres adhésions)
  const { data: rows } = await supabase
    .from("organization_members")
    .select("role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .is("deleted_at", null);
  const role = pickPrimaryRole((rows ?? []).map((r: { role: string }) => r.role));

  if (pathname === "/login" || pathname === "/signup") {
    const url = request.nextUrl.clone();
    url.pathname = homeFor(role);
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (isProtected) {
    const target = guardRoute(pathname, role);
    if (target && target !== pathname) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ ok: false, error: "Accès refusé" }, { status: 403 });
      }
      const url = request.nextUrl.clone();
      url.pathname = target;
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
