"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Permission } from "@/lib/permissions";
import { useSession } from "@/lib/session";
import { Badge } from "./ui";

const NAV: { section: string; items: { href: string; label: string; perm: Permission }[] }[] = [
  { section: "", items: [{ href: "/dashboard", label: "Overview", perm: "dashboard.view" }] },
  {
    section: "Trust & safety",
    items: [
      { href: "/reports", label: "Reports", perm: "reports.review" },
      { href: "/flagged-messages", label: "Flagged messages", perm: "messages.review" },
      { href: "/photos", label: "Photo review", perm: "photos.review" },
      { href: "/verifications", label: "Verifications", perm: "verifications.review" },
      { href: "/users", label: "Users", perm: "users.view" },
    ],
  },
  {
    section: "Money",
    items: [
      { href: "/payments", label: "Payments", perm: "payments.view" },
      { href: "/unlocks", label: "Unlocks", perm: "unlocks.view" },
      { href: "/ledger", label: "Wallet ledger", perm: "wallet.view" },
    ],
  },
  {
    section: "Admin",
    items: [
      { href: "/deletions", label: "Pending deletions", perm: "deletions.manage" },
      { href: "/seed-users", label: "Seed users", perm: "seed_users.manage" },
      { href: "/seed-inbox", label: "Seed inbox", perm: "seed_users.manage" },
      { href: "/notifications", label: "Push notifications", perm: "push.send" },
      { href: "/settings", label: "App settings", perm: "settings.edit" },
      { href: "/staff", label: "Staff & roles", perm: "staff.manage" },
      { href: "/audit", label: "Audit log", perm: "audit.view" },
    ],
  },
];

// Screens the API serves today. The others have no backend endpoints yet, so they are hidden rather than shown broken.
const LIVE = new Set(["/dashboard", "/reports", "/flagged-messages", "/users", "/deletions", "/seed-users", "/seed-inbox", "/notifications", "/audit"]);

export function Shell({ children }: { children: ReactNode }) {
  const { me, can, signOut } = useSession();
  const path = usePathname();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          Ndoto <span className="muted">admin</span>
        </div>
        <nav>
          {NAV.map((s) => {
            const items = s.items.filter((i) => can(i.perm) && LIVE.has(i.href));
            if (!items.length) return null;
            return (
              <div key={s.section} className="nav-section">
                {s.section && <div className="nav-label">{s.section}</div>}
                {items.map((i) => (
                  <Link key={i.href} href={i.href} className={`nav-item ${path.startsWith(i.href) ? "nav-on" : ""}`}>
                    {i.label}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="small">{me?.name}</div>
          <div className="row gap-sm">{me?.roles.map((r) => <Badge key={r} value={r} />)}</div>
          <button className="btn btn-sm" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

export function RequirePerm({ perm, children }: { perm: Permission; children: ReactNode }) {
  const { can } = useSession();
  if (!can(perm)) return <div className="card pad">Your role can&apos;t open this page.</div>;
  return <>{children}</>;
}
