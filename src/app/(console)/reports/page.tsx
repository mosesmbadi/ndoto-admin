"use client";

import Link from "next/link";
import { useState } from "react";
import { reports } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { Badge, Empty, ErrorBox, Loading, PageHeader, Pager, Tabs } from "@/components/ui";

const REASONS = ["", "scam", "fake_profile", "harassment", "nudity", "underage", "violence", "other"];

export default function ReportsPage() {
  const [status, setStatus] = useState("open");
  const [reason, setReason] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => reports.list({ status, reason, q, page }), [status, reason, q, page]);

  return (
    <RequirePerm perm="reports.review">
      <PageHeader title="Reports" subtitle="User reports from profiles and chats. Underage and violence reports come first." />
      <div className="toolbar">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPage(0); }}
          options={[{ value: "open", label: "Open" }, { value: "actioned", label: "Actioned" }, { value: "dismissed", label: "Dismissed" }, { value: "", label: "All" }]} />
        <select value={reason} onChange={(e) => { setReason(e.target.value); setPage(0); }}>
          {REASONS.map((r) => <option key={r} value={r}>{r ? r.replace("_", " ") : "Any reason"}</option>)}
        </select>
        <input placeholder="Search names or details" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      </div>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>Nothing here.</Empty> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>Reported</th><th>Reason</th><th>Reporter</th><th>Received</th><th>Status</th><th /></tr></thead>
            <tbody>
              {[...data.items].sort((a, b) => priority(a.reason) - priority(b.reason)).map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/users/${r.reported_id}`}>{r.reported_name}</Link> <Badge value={r.reported_status} /></td>
                  <td><Badge value={r.reason} tone={priority(r.reason) === 0 ? "red" : "gray"} /></td>
                  <td>{r.reporter_name}</td>
                  <td>{fmtDate(r.created_at)}</td>
                  <td><Badge value={r.status} /></td>
                  <td><Link className="btn btn-sm" href={`/reports/${r.id}`}>Review</Link></td>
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

function priority(reason: string) {
  return reason === "underage" || reason === "violence" ? 0 : reason === "scam" ? 1 : 2;
}
