import { describe, it, expect } from "vitest";
import { buildCsp } from "./csp";

describe("buildCsp", () => {
  const prod = buildCsp({ nonce: "abc", supabaseUrl: "https://xyz.supabase.co", isDev: false });
  it("interdit les scripts sans nonce, les objets et l'encadrement", () => {
    expect(prod).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(prod).not.toContain("'unsafe-eval'");
    expect(prod).toContain("object-src 'none'");
    expect(prod).toContain("frame-ancestors 'none'");
    expect(prod).toContain("upgrade-insecure-requests");
  });
  it("n'autorise que Supabase comme hôte externe", () => {
    expect(prod).toContain("connect-src 'self' https://xyz.supabase.co wss://xyz.supabase.co");
    expect(prod).not.toMatch(/https?:\/\/(?!xyz\.supabase\.co)[a-z]/);
  });
  it("ignore une URL invalide", () => {
    expect(buildCsp({ nonce: "n", supabaseUrl: "pas une url", isDev: false })).toContain("connect-src 'self'");
  });
});
