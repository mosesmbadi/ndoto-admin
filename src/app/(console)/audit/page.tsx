"use client";

import { useState } from "react";
import { audit } from "@/lib/admin";
import { fmtDate, shortId } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ErrorBox, Loading, PageHeader, Pager } from "@/components/ui";

export default function AuditPage() {
  const [action, setAction] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => audit.list({ action, q, page }), [action, q, page]);

  return (
    <RequirePerm perm="audit.view">
      <PageHeader title="Audit log" subtitle="Every staff action, who did it and why." />
      <div className="toolbar">
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }}>
          <option value="">Any action</option>
          {["report", "user", "message", "photo", "verification", "wallet", "payment", "unlock", "settings", "staff"].map((a) => <option key={a} value={a}>{a}.*</option>)}
        </select>
        <input placeholder="Staff name, target id or reason" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      </div>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>When</th><th>Staff</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id}>
                  <td>{fmtDate(a.created_at)}</td>
                  <td>{a.actor_name}</td>
                  <td className="mono small">{a.action}</td>
                  <td className="small">{a.target_type} <span className="mono" title={a.target_id}>{shortId(a.target_id)}</span></td>
                  <td>{a.reason}</td>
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
