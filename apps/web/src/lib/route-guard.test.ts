import { describe, it, expect } from "vitest";
import { guardRoute, homeFor, pickPrimaryRole } from "./route-guard";

describe("pickPrimaryRole", () => {
  it("le rôle interne prime sur client", () => {
    expect(pickPrimaryRole(["client", "conducteur"])).toBe("conducteur");
    expect(pickPrimaryRole(["client"])).toBe("client");
    expect(pickPrimaryRole([])).toBeNull();
  });
});

describe("guardRoute", () => {
  it("le client est confiné à /client", () => {
    expect(guardRoute("/client/progression", "client")).toBeNull();
    for (const p of ["/dashboard", "/projects", "/finances", "/settings", "/chef", "/tasks"]) {
      expect(guardRoute(p, "client")).toBe("/client");
    }
  });
  it("le chef n'accède pas aux écrans du patron", () => {
    for (const p of ["/dashboard", "/projects", "/finances", "/reports", "/history"]) {
      expect(guardRoute(p, "conducteur")).toBe("/chef");
    }
    expect(guardRoute("/settings", "conducteur")).toBe("/chef");
    expect(guardRoute("/clients", "conducteur")).toBe("/chef");
    expect(guardRoute("/chef/presences", "conducteur")).toBeNull();
    expect(guardRoute("/tasks", "conducteur")).toBeNull();
  });
  it("aucun rôle interne n'entre dans l'espace client", () => {
    for (const r of ["patron", "admin", "conducteur", "comptable", "magasinier"] as const) {
      expect(guardRoute("/client/medias", r)).toBe(homeFor(r));
    }
  });
  it("le patron reste sur ses écrans", () => {
    expect(guardRoute("/dashboard", "patron")).toBeNull();
    expect(guardRoute("/chef", "patron")).toBe("/dashboard");
    expect(guardRoute("/settings", "admin")).toBeNull();
  });
  it("sans adhésion : onboarding ou acceptation d'invitation seulement", () => {
    expect(guardRoute("/dashboard", null)).toBe("/onboarding");
    expect(guardRoute("/onboarding", null)).toBeNull();
    expect(guardRoute("/client/accept", null)).toBeNull();
    expect(guardRoute("/invite/abc", null)).toBeNull();
  });
  it("comptable/magasinier : pas d'écrans réservés au patron", () => {
    expect(guardRoute("/settings", "comptable")).toBe("/finances");
    expect(guardRoute("/clients", "magasinier")).toBe("/stocks");
  });
});
