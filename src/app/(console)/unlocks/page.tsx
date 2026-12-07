"use client";

import Link from "next/link";
import { useState } from "react";
import { unlocks } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Unlock } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Badge, Empty, ErrorBox, Loading, PageHeader, Pager, Tabs } from "@/components/ui";

export default function UnlocksPage() {
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => unlocks.list({ status, q, page }), [status, q, page]);
  const [refund, setRefund] = useState<Unlock | null>(null);

  return (
    <RequirePerm perm="unlocks.view">
      <PageHeader title="Unlocks" subtitle="Who paid to unlock whom. Unanswered unlocks can be refunded." />
      <div className="toolbar">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPage(0); }}
          options={[{ value: "", label: "All" }, { value: "active", label: "Active" }, { value: "refunded", label: "Refunded" }, { value: "revoked", label: "Revoked" }]} />
        <input placeholder="Search names" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      </div>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>No unlocks.</Empty> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>Unlocked by</th><th>Profile</th><th className="num">Ksh</th><th>Source</th><th>Answered</th><th>Status</th><th>When</th><th /></tr></thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u.id}>
                  <td><Link href={`/users/${u.unlocker_id}`}>{u.unlocker_name}</Link></td>
                  <td><Link href={`/users/${u.target_id}`}>{u.target_name}</Link></td>
                  <td className="num">{u.tokens_spent}</td>
                  <td>{u.token_source}</td>
                  <td>{u.answered ? "Yes" : <span className="muted">No reply</span>}</td>
                  <td><Badge value={u.status} /></td>
                  <td>{fmtDate(u.created_at)}</td>
                  <td>{u.status === "active" && can("unlocks.refund") && <button className="btn btn-sm" onClick={() => setRefund(u)}>Refund</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />
        </div>
      )}
      <ActionDialog open={!!refund} onClose={() => setRefund(null)} title="Refund unlock" confirmLabel="Refund"
        description={refund && `Returns Ksh ${refund.tokens_spent} to ${refund.unlocker_name}'s wallet.`}
        onConfirm={async (r) => { await unlocks.refund(refund!.id, r); await reload(); }} />
    </RequirePerm>
  );
}
