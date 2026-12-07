"use client";

import Link from "next/link";
import { useState } from "react";
import { payments } from "@/lib/admin";
import { fmtDate, fmtMoney, shortId } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Payment } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Badge, Empty, ErrorBox, Loading, PageHeader, Pager } from "@/components/ui";

export default function PaymentsPage() {
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const [provider, setProvider] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => payments.list({ status, provider, q, page }), [status, provider, q, page]);
  const [refund, setRefund] = useState<Payment | null>(null);

  return (
    <RequirePerm perm="payments.view">
      <PageHeader title="Payments" subtitle="Wallet top-ups through M-Pesa." />
      <div className="toolbar">
        <input placeholder="Name, receipt, phone or id" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          <option value="">Any status</option>
          {["created", "pending", "succeeded", "failed", "expired", "refunded"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={provider} onChange={(e) => { setProvider(e.target.value); setPage(0); }}>
          <option value="">Any provider</option>
          {["mpesa", "paystack", "card", "apple", "google"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>No payments.</Empty> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>Id</th><th>User</th><th>Provider</th><th className="num">Amount</th><th className="num">Credited (Ksh)</th><th>Receipt</th><th>Status</th><th>Created</th><th /></tr></thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td className="mono small" title={p.id}>{shortId(p.id)}</td>
                  <td><Link href={`/users/${p.user_id}`}>{p.user_name}</Link></td>
                  <td>{p.provider}{p.msisdn ? <div className="small muted mono">{p.msisdn}</div> : null}</td>
                  <td className="num">{fmtMoney(p.amount_minor, p.currency)}</td>
                  <td className="num">{p.tokens}</td>
                  <td className="mono small">{p.provider_ref ?? "—"}</td>
                  <td><Badge value={p.status} />{p.failure_reason && <div className="small muted">{p.failure_reason}</div>}</td>
                  <td>{fmtDate(p.created_at)}</td>
                  <td className="row gap-sm">
                    {(p.status === "pending" || p.status === "created") && (
                      <button className="btn btn-sm" onClick={async () => { await payments.reconcile(p.id); await reload(); }}>Re-check</button>
                    )}
                    {p.status === "succeeded" && can("payments.refund") && <button className="btn btn-sm btn-danger" onClick={() => setRefund(p)}>Refund</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />
        </div>
      )}
      <ActionDialog open={!!refund} onClose={() => setRefund(null)} title="Refund payment" danger confirmLabel="Refund"
        description={refund && `Returns ${fmtMoney(refund.amount_minor, refund.currency)} through ${refund.provider} and takes Ksh ${refund.tokens} back out of ${refund.user_name}'s wallet.`}
        onConfirm={async (r) => { await payments.refund(refund!.id, r); await reload(); }} />
    </RequirePerm>
  );
}
