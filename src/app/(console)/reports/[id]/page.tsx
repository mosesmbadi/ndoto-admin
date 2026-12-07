"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { conversations, reports, users, type ReportAction } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Badge, ErrorBox, Loading, PageHeader } from "@/components/ui";

export default function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const { data: r, error, reload } = useLoad(() => reports.get(id), [id]);
  const reported = useLoad(() => (r ? users.get(r.reported_id) : Promise.resolve(null)), [r?.reported_id]);
  const chat = useLoad(() => (r?.conversation_id ? conversations.messages(r.conversation_id) : Promise.resolve([])), [r?.conversation_id]);
  const history = useLoad(() => (r ? users.reports(r.reported_id) : Promise.resolve([])), [r?.reported_id]);
  const [action, setAction] = useState<ReportAction | null>(null);
  const [days, setDays] = useState(7);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!r) return <Loading />;
  const u = reported.data;

  const ACTIONS: { a: ReportAction; label: string; danger?: boolean; show: boolean }[] = [
    { a: "dismiss", label: "Dismiss", show: true },
    { a: "warn", label: "Warn user", show: can("users.warn") },
    { a: "suspend", label: "Suspend", danger: true, show: can("users.suspend") },
    { a: "ban", label: "Ban", danger: true, show: can("users.ban") },
  ];

  return (
    <RequirePerm perm="reports.review">
      <PageHeader
        title={`Report: ${r.reason.replace("_", " ")}`}
        subtitle={`${r.reporter_name} reported ${r.reported_name} on ${fmtDate(r.created_at)}`}
        actions={<Link className="btn" href="/reports">Back to reports</Link>}
      />
      <div className="grid2">
        <div className="card">
          <h3>Report</h3>
          <dl className="kv">
            <dt>Status</dt><dd><Badge value={r.status} /></dd>
            <dt>Reason</dt><dd>{r.reason}</dd>
            <dt>Details</dt><dd>{r.details ?? <span className="muted">None given</span>}</dd>
            {r.resolution && (<><dt>Resolution</dt><dd>{r.resolution} ({r.resolved_by}, {fmtDate(r.resolved_at)})</dd></>)}
          </dl>
          {r.status === "open" && (
            <div className="row wrap">
              {ACTIONS.filter((x) => x.show).map((x) => (
                <button key={x.a} className={`btn ${x.danger ? "btn-danger" : ""}`} onClick={() => setAction(x.a)}>{x.label}</button>
              ))}
            </div>
          )}
          {!can("users.ban") && r.status === "open" && <p className="muted small">Moderators can suspend for up to 30 days. Bans need an admin.</p>}
        </div>
        <div className="card">
          <h3>Reported user</h3>
          {!u ? <Loading /> : (
            <div className="row top">
              {u.photo_url && <img className="avatar-lg" src={u.photo_url} alt="" />}
              <dl className="kv">
                <dt>Name</dt><dd><Link href={`/users/${u.id}`}>{u.first_name}</Link>, {u.age}</dd>
                <dt>Status</dt><dd><Badge value={u.status} /></dd>
                <dt>Location</dt><dd>{[u.city, u.country_code].filter(Boolean).join(", ")}</dd>
                <dt>Joined</dt><dd>{fmtDate(u.created_at)}</dd>
                <dt>Risk score</dt><dd>{u.risk_score.toFixed(2)}</dd>
                <dt>Reports against</dt><dd>{u.reports_against}</dd>
                <dt>Verified</dt><dd>{["No", "Selfie", "ID"][u.verified_level]}</dd>
              </dl>
            </div>
          )}
        </div>
      </div>
      {r.conversation_id && (
        <div className="card">
          <h3>Conversation</h3>
          <p className="muted small">Shown only because it is attached to this report. Opening it is recorded in the audit log.</p>
          <div className="chat">
            {(chat.data ?? []).map((m) => (
              <div key={m.id} className={`bubble ${m.sender_id === r.reported_id ? "bubble-them" : "bubble-me"} ${m.flagged ? "bubble-flag" : ""}`}>
                <div className="small muted">{m.sender_name} · {fmtDate(m.created_at)}</div>
                <div>{m.body}</div>
                {m.warning && <div className="small flag-text">Flagged: {m.warning}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="card">
        <h3>Other reports involving {r.reported_name}</h3>
        <ul className="plain">
          {(history.data ?? []).filter((x) => x.id !== r.id).map((x) => (
            <li key={x.id}><Link href={`/reports/${x.id}`}>{x.reason}</Link> by {x.reporter_name}, {fmtDate(x.created_at)} <Badge value={x.status} /></li>
          ))}
          {history.data && history.data.filter((x) => x.id !== r.id).length === 0 && <li className="muted">None</li>}
        </ul>
      </div>
      <ActionDialog
        open={action !== null}
        onClose={() => setAction(null)}
        title={action === "dismiss" ? "Dismiss report" : action === "warn" ? "Warn user" : action === "suspend" ? "Suspend user" : "Ban user"}
        danger={action === "suspend" || action === "ban"}
        confirmLabel={action === "dismiss" ? "Dismiss" : "Apply"}
        description={action === "ban" ? "Bans are permanent and stop the phone number from signing up again." : undefined}
        onConfirm={async (reason) => {
          await reports.resolve(r.id, action!, reason, action === "suspend" ? days : undefined);
          await reload();
          await reported.reload();
        }}
      >
        {action === "suspend" && (
          <label className="field">
            <span>Days</span>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[1, 3, 7, 14, 30].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
        )}
      </ActionDialog>
    </RequirePerm>
  );
}
