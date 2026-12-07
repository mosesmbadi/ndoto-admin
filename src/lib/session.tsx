"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { auth } from "./admin";
import { ApiError, tokens } from "./api";
import { can, type Permission } from "./permissions";
import type { StaffMe } from "./types";

interface SessionValue {
  me: StaffMe | null;
  loading: boolean;
  error: string | null;
  can: (p: Permission) => boolean;
  reload: () => Promise<void>;
  signOut: () => void;
}

const Ctx = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<StaffMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!tokens.access()) {
        setMe(null);
        return;
      }
      setMe(await auth.me());
    } catch (e) {
      setMe(null);
      if (e instanceof ApiError && e.status === 403) setError("This account is not on the staff list.");
      else if (e instanceof ApiError && e.status === 401) tokens.clear();
      else setError(e instanceof Error ? e.message : "Could not load your session.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const signOut = useCallback(() => {
    tokens.clear();
    setMe(null);
    window.location.href = "/login";
  }, []);

  return (
    <Ctx.Provider value={{ me, loading, error, reload, signOut, can: (p) => can(me?.roles, p) }}>{children}</Ctx.Provider>
  );
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}
