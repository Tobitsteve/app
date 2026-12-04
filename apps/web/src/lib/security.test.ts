import { describe, it, expect } from "vitest";
import { safeRedirect, validatePassword } from "./security";

describe("safeRedirect", () => {
  it("accepte les chemins internes", () => {
    expect(safeRedirect("/projects?x=1")).toBe("/projects?x=1");
    expect(safeRedirect("/invite/abc")).toBe("/invite/abc");
  });
  it("bloque les redirections externes et astuces", () => {
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "evil", "/\u0000x"]) {
      expect(safeRedirect(bad)).toBe("/dashboard");
    }
  });
  it("utilise le repli", () => {
    expect(safeRedirect(null, "/chef")).toBe("/chef");
  });
});

describe("validatePassword", () => {
  it("refuse court / sans chiffre / commun", () => {
    expect(validatePassword("abc123")).not.toBeNull();
    expect(validatePassword("abcdefghijkl")).not.toBeNull();
    expect(validatePassword("azerty1234")).not.toBeNull();
  });
  it("accepte un mot de passe correct", () => {
    expect(validatePassword("Chantier2026ok")).toBeNull();
  });
});
