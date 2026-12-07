"use client";

import Link from "next/link";
import { useState } from "react";
import { users } from "@/lib/admin";
import { fmtDate, VERIFIED_LABEL } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { Badge, Empty, ErrorBox, Loading, PageHeader, Pager } from "@/components/ui";

export default function UsersPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [country, setCountry] = useState("");
  const [verified, setVerified] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => users.list({ q, status, country, verified, page }), [q, status, country, verified, page]);
  const reset = () => setPage(0);

  return (
    <RequirePerm perm="users.view">
      <PageHeader title="Users" subtitle="Search by name, phone, email or user id." />
      <div className="toolbar">
        <input placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); reset(); }} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); reset(); }}>
          <option value="">Any status</option>
          {["active", "paused", "suspended", "banned", "deleting"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={country} onChange={(e) => { setCountry(e.target.value); reset(); }}>
          <option value="">Any country</option>
          {["KE", "NG", "GH", "ZA", "GB", "US"].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={verified} onChange={(e) => { setVerified(e.target.value); reset(); }}>
          <option value="">Any verification</option>
          {VERIFIED_LABEL.map((l, i) => <option key={l} value={i}>{l}</option>)}
        </select>
      </div>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>No users match.</Empty> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>User</th><th>Phone</th><th>Location</th><th>Status</th><th>Verified</th><th className="num" title="Likes this person received">Likes received</th><th className="num" title="People this person liked">Liked</th><th className="num" title="Paid matches (unlocks) this person made">Matched</th><th className="num" title="People who paid to match with this person">Matched by</th><th>Reports</th><th>Risk</th><th>Last active</th></tr></thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Link href={`/users/${u.id}`} className="row gap-sm">
                      {u.photo_url && <img className="avatar" src={u.photo_url} alt="" />}
                      {u.first_name ?? "No name"}{u.age ? `, ${u.age}` : ""}
                    </Link>
                  </td>
                  <td className="mono">{u.phone}</td>
                  <td>{[u.city, u.country_code].filter(Boolean).join(", ")}</td>
                  <td><Badge value={u.status} /></td>
                  <td>{VERIFIED_LABEL[u.verified_level]}</td>
                  <td className="num">{u.likes_received}</td>
                  <td className="num">{u.likes_sent}</td>
                  <td className="num">{u.matches_made}</td>
                  <td className="num">{u.matches_received}</td>
                  <td>{u.reports_against || ""}</td>
                  <td className={u.risk_score > 0.5 ? "danger-text" : ""}>{u.risk_score.toFixed(2)}</td>
                  <td>{fmtDate(u.last_active_at)}</td>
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
