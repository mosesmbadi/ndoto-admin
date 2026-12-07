"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { auth } from "@/lib/admin";
import { tokens } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ErrorBox } from "@/components/ui";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

type GoogleId = {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleId;
  }
}

/** Loads Google Identity Services once. */
function loadGsi(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => (window.google ? resolve(window.google) : reject(new Error("Google sign-in didn't load.")));
    s.onerror = () => reject(new Error("Couldn't reach Google. Check your connection."));
    document.head.appendChild(s);
  });
}

export default function LoginPage() {
  const router = useRouter();
  const { reload } = useSession();
  const button = useRef<HTMLDivElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = useCallback(async () => {
    await reload();
    router.replace("/dashboard");
  }, [reload, router]);

  const onCredential = useCallback(
    async ({ credential }: { credential: string }) => {
      setBusy(true);
      setError(null);
      try {
        tokens.set(await auth.google(credential));
        await finish();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [finish],
  );

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      tokens.set(await auth.password(email.trim(), password));
      setPassword("");
      await finish();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return; // email + password still works
    let cancelled = false;
    loadGsi()
      .then((g) => {
        if (cancelled || !button.current) return;
        g.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onCredential });
        g.accounts.id.renderButton(button.current, { theme: "outline", size: "large", text: "signin_with", width: 320 });
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
    };
  }, [onCredential]);

  return (
    <div className="login-wrap">
      <div className="card login">
        <h1>Ndoto admin</h1>
        <p className="muted">Staff sign in with their email and password, or with Google.</p>
        <form onSubmit={signInWithPassword}>
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus required />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          <button type="submit" className="btn btn-primary wide" disabled={busy || !email.trim() || !password}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        {GOOGLE_CLIENT_ID && (
          <>
            <p className="muted small" style={{ textAlign: "center" }}>or</p>
            <div ref={button} style={{ minHeight: 44, display: "flex", justifyContent: "center" }} />
          </>
        )}
        {error && <ErrorBox error={error} />}
      </div>
    </div>
  );
}
