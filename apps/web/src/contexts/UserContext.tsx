"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { pickPrimaryRole } from "@/lib/route-guard";

export type UserRole = "patron" | "admin" | "conducteur" | "comptable" | "magasinier" | "client";

export type UserContextValue = {
  user: { id: string; email: string | null; full_name: string | null } | null;
  organizationId: string | null;
  organizationName: string | null;
  role: UserRole | null;
  loading: boolean;
  isPatron: boolean;
  isChef: boolean;
  isComptable: boolean;
  isMagasinier: boolean;
  isClient: boolean;
  /** Project IDs the user can access (null = all for patron, empty array = none) */
  assignedProjectIds: string[] | null;
  refresh: () => Promise<void>;
};

const defaultValue: UserContextValue = {
  user: null,
  organizationId: null,
  organizationName: null,
  role: null,
  loading: true,
  isPatron: false,
  isChef: false,
  isComptable: false,
  isMagasinier: false,
  isClient: false,
  assignedProjectIds: null,
  refresh: async () => {},
};

const UserContext = createContext<UserContextValue>(defaultValue);

export function useUser() {
  return useContext(UserContext);
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState<UserContextValue>(defaultValue);

  const refresh = useCallback(async () => {
    const supabase = createClient();

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setValue({ ...defaultValue, loading: false });
        return;
      }

      // Get profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single();

      // Get active membership (first one)
      const { data: memberships } = await supabase
        .from("organization_members")
        .select("organization_id, role, status, organizations(name)")
        .eq("user_id", user.id)
        .eq("status", "active");

      // Même règle que le middleware : le rôle interne prime sur le rôle client
      const primary = pickPrimaryRole((memberships ?? []).map((m: { role: string }) => m.role));
      const membership = (memberships ?? []).find((m: { role: string }) => m.role === primary);
      const role = (membership?.role as UserRole) || null;
      const organizationId = membership?.organization_id || null;
      const organizationName = (membership?.organizations as { name?: string } | null)?.name || null;

      // Get assigned projects for conducteur
      let assignedProjectIds: string[] | null = null;
      if (role === "conducteur" && organizationId) {
        const { data: projectMembers } = await supabase
          .from("project_members")
          .select("project_id")
          .eq("user_id", user.id)
          .eq("status", "active");

        assignedProjectIds = projectMembers?.map((p: { project_id: string }) => p.project_id) || [];
      }

      setValue({
        user: {
          id: user.id,
          email: user.email || null,
          full_name: profile?.full_name || null,
        },
        organizationId,
        organizationName,
        role,
        loading: false,
        isPatron: role === "patron" || role === "admin",
        isChef: role === "conducteur",
        isComptable: role === "comptable",
        isMagasinier: role === "magasinier",
        isClient: role === "client",
        assignedProjectIds,
        refresh,
      });
    } catch (err) {
      console.error("UserContext error:", err);
      setValue({ ...defaultValue, loading: false });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <UserContext.Provider value={{ ...value, refresh }}>
      {children}
    </UserContext.Provider>
  );
}