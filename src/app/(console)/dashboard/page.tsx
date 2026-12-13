"use client";

import Link from "next/link";
import { metrics } from "@/lib/admin";
import { fmtMoney, fmtTip } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { ErrorBox, Loading, PageHeader, Stat } from "@/components/ui";
import type { TipStats } from "@/lib/types";

export default function DashboardPage() {
  const { can } = useSession();
  const { data: m, error, reload } = useLoad(() => metrics.get(), []);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!m) return <Loading />;
  const maxSignup = Math.max(...m.signups_7d, 1);
  const maxCity = Math.max(...m.by_city.map((c) => c.users), 1);

  return (
    <>
      <PageHeader title="Overview" subtitle="Queues that need a person, and how the app is doing." />
      <h3 className="section">Needs review</h3>
      <div className="grid4">
        <Link href="/reports" className="link-card"><Stat label="Open reports" value={m.open_reports} /></Link>
        <Link href="/flagged-messages" className="link-card"><Stat label="Flagged messages" value={m.flagged_messages} /></Link>
        <Link href="/photos" className="link-card"><Stat label="Photos to review" value={m.pending_photos} /></Link>
        <Link href="/verifications" className="link-card"><Stat label="Verifications" value={m.pending_verifications} /></Link>
      </div>
      <h3 className="section">Users</h3>
      <div className="grid4">
        <Stat label="Total users" value={m.users_total} />
        <Stat label="Active last 24h" value={m.users_active_24h} />
        <Stat label="Premium active" value={m.premium_active} />
        <Stat label="Unlocks (30 days)" value={m.unlocks_30d} />
      </div>
      {can("payments.view") && (
        <>
          <h3 className="section">Revenue (30 days)</h3>
          <div className="grid4">
            {m.revenue_30d.map((r) => (
              <Stat key={r.currency} label={r.currency} value={fmtMoney(r.amount_minor, r.currency)} />
            ))}
            <Stat label="Top-ups (Ksh, 30 days)" value={m.tokens_sold_30d.toLocaleString()} />
          </div>
        </>
      )}
      {m.tips_30d && <TipsSection t={m.tips_30d} showMoney={can("payments.view")} />}
      <div className="grid2">
        <div className="card">
          <h3>Signups, last 7 days</h3>
          <div className="bars" role="img" aria-label="Signups per day over the last 7 days">
            {m.signups_7d.map((v, i) => (
              <div key={i} className="bar-col">
                <div className="bar" style={{ height: `${(v / maxSignup) * 100}%` }} title={`${v}`} />
                <span className="small muted">{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>Users by city</h3>
          {m.by_city.map((c) => (
            <div key={c.city} className="hbar-row">
              <span className="hbar-label">{c.city}</span>
              <div className="hbar-track"><div className="hbar" style={{ width: `${(c.users / maxCity) * 100}%` }} /></div>
              <span className="small">{c.users}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function pct(n: number, of: number): string | undefined {
  return of > 0 ? `${Math.round((n / of) * 100)}% of requests` : undefined;
}

function TipsSection({ t, showMoney }: { t: TipStats; showMoney: boolean }) {
  const total = t.requests_total;
  return (
    <>
      <h3 className="section">Tips (30 days)</h3>
      <div className="grid4">
        <Stat label="Tip requests" value={total}
          hint={t.requests_by_seed > 0 ? `${t.requests_by_seed} made by seed users` : undefined} />
        <Stat label="Paid" value={t.requests_paid} hint={pct(t.requests_paid, total)} />
        <Stat label="Declined" value={t.requests_declined} hint={pct(t.requests_declined, total)} />
        <Stat label="Cancelled" value={t.requests_cancelled} hint={pct(t.requests_cancelled, total)} />
      </div>
      <div className="grid4">
        <Stat label="Still waiting" value={t.requests_open} hint={pct(t.requests_open, total)} />
        <Stat label="Tips sent without a request" value={t.direct_sent} />
        {showMoney && t.volume.map((v) => (
          <Stat key={v.currency} label={`Tipped (${v.currency})`} value={fmtTip(v.amount, v.currency)}
            hint={`${v.tips} paid tip${v.tips === 1 ? "" : "s"}, ${fmtTip(v.fee, v.currency)} in fees`} />
        ))}
      </div>
    </>
  );
}
