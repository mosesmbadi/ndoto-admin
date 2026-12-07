"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Shell } from "@/components/Shell";
import { ErrorBox, Loading } from "@/components/ui";
import { useSession } from "@/lib/session";

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  const { me, loading, error, signOut } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !me && !error) router.replace("/login");
  }, [loading, me, error, router]);

  if (loading) return <Loading what="Checking your session" />;
  if (error)
    return (
      <div className="login-wrap">
        <div className="card login">
          <ErrorBox error={error} />
          <button className="btn" onClick={signOut}>
            Sign in with another account
          </button>
        </div>
      </div>
    );
  if (!me) return null;
  return <Shell>{children}</Shell>;
}
