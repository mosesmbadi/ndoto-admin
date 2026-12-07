"use client";

import { useState } from "react";
import { wallet } from "@/lib/admin";
import { fmtDate, shortId } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { Badge, ErrorBox, Loading, PageHeader, Pager } from "@/components/ui";

export default function LedgerPage() {
  const [kind, setKind] = useState("");
  const [account, setAccount] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => wallet.entries({ kind, account, page }), [kind, account, page]);
  const health = useLoad(() => wallet.health(), []);
  const ok = health.data && health.data.unbalanced_txns.length === 0 && health.data.wallet_mismatches.length === 0;

  return (
    <RequirePerm perm="wallet.view">
      <PageHeader title="Wallet ledger" subtitle="Double-entry ledger, in whole Ksh. Every transaction's legs must add up to zero." actions={<button className="btn" onClick={health.reload}>Run check</button>} />
      {health.data && (
        <div className={`card ${ok ? "ok-box" : "error-box"}`}>
          {ok ? "Ledger balanced and every wallet matches its entries." : (
            <>
              <strong>Problems found.</strong>{" "}
              {health.data.unbalanced_txns.length} unbalanced transactions, {health.data.wallet_mismatches.length} wallet mismatches.
              <ul>{health.data.wallet_mismatches.map((m) => <li key={m.user_id} className="mono small">{m.user_id}: wallet {m.wallet_total}, ledger {m.ledger_total}</li>)}</ul>
            </>
          )}
          <div className="small muted">Checked {fmtDate(health.data.checked_at)}</div>
        </div>
      )}
      <div className="toolbar">
        <input placeholder="Account (e.g. system:sales or a user id) or txn id" value={account} onChange={(e) => { setAccount(e.target.value); setPage(0); }} />
        <select value={kind} onChange={(e) => { setKind(e.target.value); setPage(0); }}>
          <option value="">Any kind</option>
          {["purchase", "unlock", "refund", "promo_grant", "promo_expiry", "adjustment"].map((k) => <option key={k}>{k}</option>)}
        </select>
      </div>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>#</th><th>Txn</th><th>When</th><th>Kind</th><th>Account</th><th className="num">Amount</th><th>Ref</th><th>Memo</th></tr></thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id}>
                  <td>{e.id}</td>
                  <td className="mono small" title={e.txn_id}>{shortId(e.txn_id)}</td>
                  <td>{fmtDate(e.created_at)}</td>
                  <td><Badge value={e.kind} /></td>
                  <td className="mono small">{e.account}</td>
                  <td className={`num ${e.amount < 0 ? "danger-text" : ""}`}>{e.amount > 0 ? "+" : ""}{e.amount}</td>
                  <td className="small">{e.ref_type}{e.ref_id ? ` ${shortId(e.ref_id)}` : ""}</td>
                  <td className="small">{e.memo}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />
        </div>
      )}
    </RequirePerm>
  );
}
