"use client";

import Link from "next/link";
import { useState } from "react";
import { flagged } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import type { FlaggedMessage } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Badge, Empty, ErrorBox, Loading, PageHeader, Pager, Tabs } from "@/components/ui";

export default function FlaggedMessagesPage() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => flagged.list({ status, page }), [status, page]);
  const [target, setTarget] = useState<{ m: FlaggedMessage; decision: "clear" | "confirm" } | null>(null);
  const [suspend, setSuspend] = useState(true);

  return (
    <RequirePerm perm="messages.review">
      <PageHeader title="Flagged messages" subtitle="Messages the scam and contact-detail checks warned about. Confirm to count it against the sender." />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(0); }}
        options={[{ value: "pending", label: "To review" }, { value: "confirmed", label: "Confirmed" }, { value: "cleared", label: "Cleared" }, { value: "", label: "All" }]} />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>No flagged messages.</Empty> : data && (
        <>
          <div className="stack">
            {data.items.map((m) => (
              <div key={m.id} className="card">
                <div className="row between">
                  <div>
                    <Link href={`/users/${m.sender_id}`}><strong>{m.sender_name}</strong></Link> to {m.recipient_name}
                    <span className="muted small"> · {fmtDate(m.created_at)}</span>
                  </div>
                  <Badge value={m.review_status} />
                </div>
                <blockquote>{m.body}</blockquote>
                <div className="small flag-text">{m.warning}</div>
                {m.review_status === "pending" && (
                  <div className="row">
                    <button className="btn" onClick={() => setTarget({ m, decision: "clear" })}>Not a problem</button>
                    <button className="btn btn-danger" onClick={() => setTarget({ m, decision: "confirm" })}>Confirm violation</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />
        </>
      )}
      <ActionDialog
        open={!!target}
        onClose={() => setTarget(null)}
        title={target?.decision === "clear" ? "Clear this flag" : "Confirm violation"}
        danger={target?.decision === "confirm"}
        reasonRequired={target?.decision === "confirm"}
        onConfirm={async (reason) => {
          await flagged.review(target!.m.id, target!.decision, reason, suspend);
          await reload();
        }}
      >
        {target?.decision === "confirm" && (
          <label className="check">
            <input type="checkbox" checked={suspend} onChange={(e) => setSuspend(e.target.checked)} /> Also suspend {target.m.sender_name} for 7 days
          </label>
        )}
      </ActionDialog>
    </RequirePerm>
  );
}
