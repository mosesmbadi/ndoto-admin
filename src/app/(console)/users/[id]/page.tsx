"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { users, wallet } from "@/lib/admin";
import { fmtDate, VERIFIED_LABEL } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { SeedLikes } from "@/components/SeedLikes";
import { ActionDialog, Badge, ErrorBox, Loading, PageHeader } from "@/components/ui";

type Dialog =
  | { kind: "warn" | "suspend" | "ban" | "reinstate" | "delete" }
  | { kind: "photo"; index: number };

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const { data: u, error, reload } = useLoad(() => users.get(id), [id]);
  const ledger = useLoad(() => (can("wallet.view") ? wallet.ledger(id) : Promise.resolve([])), [id]);
  const reps = useLoad(() => users.reports(id), [id]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [days, setDays] = useState(7);
  const [note, setNote] = useState("");

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!u) return <Loading />;
  const restricted = u.status === "suspended" || u.status === "banned";
  const after = async () => { await reload(); await ledger.reload(); };

  return (
    <RequirePerm perm="users.view">
      <PageHeader
        title={`${u.first_name ?? "No name"}${u.age ? `, ${u.age}` : ""}`}
        subtitle={`${u.phone} · ${[u.city, u.country_code].filter(Boolean).join(", ") || "No location"} · joined ${fmtDate(u.created_at)}`}
        actions={<Link className="btn" href="/users">All users</Link>}
      />
      <div className="row wrap">
        <Badge value={u.status} />
        {u.suspended_until && <span className="small muted">until {fmtDate(u.suspended_until)}</span>}
        <Badge value={`verified: ${VERIFIED_LABEL[u.verified_level]}`} tone={u.verified_level ? "green" : "gray"} />
        {u.premium_until && new Date(u.premium_until) > new Date() && <Badge value="premium" tone="purple" />}
        <span className="small muted mono">{u.id}</span>
      </div>

      <div className="card">
        <h3>Actions</h3>
        <div className="row wrap">
          {can("users.warn") && <button className="btn" onClick={() => setDialog({ kind: "warn" })}>Warn</button>}
          {can("users.suspend") && !restricted && <button className="btn btn-danger" onClick={() => setDialog({ kind: "suspend" })}>Suspend</button>}
          {can("users.ban") && u.status !== "banned" && <button className="btn btn-danger" onClick={() => setDialog({ kind: "ban" })}>Ban</button>}
          {restricted && (u.status === "suspended" ? can("users.suspend") : can("users.ban")) && (
            <button className="btn btn-primary" onClick={() => setDialog({ kind: "reinstate" })}>Reinstate</button>
          )}
          {can("users.delete") && u.status !== "deleting" && <button className="btn btn-danger" onClick={() => setDialog({ kind: "delete" })}>Delete account</button>}
          {can("push.send") && <Link className="btn" href={`/notifications?user=${u.id}`}>Send push notification</Link>}
        </div>
      </div>

      {u.seed && can("seed_users.manage") && <SeedLikes seedId={u.id} seedName={u.first_name ?? "this seed user"} onChanged={reload} />}

      <div className="grid2">
        <div className="card">
          <h3>Profile</h3>
          <dl className="kv">
            <dt>Gender</dt><dd>{u.gender}</dd>
            <dt>Intent</dt><dd>{u.intent?.replace("_", " ")}</dd>
            <dt>Originally from</dt><dd>{u.origin_country}</dd>
            <dt>Bio</dt><dd>{u.bio}</dd>
            <dt>Interests</dt><dd>{u.interests.join(", ")}</dd>
            <dt>Unlock price</dt><dd>Ksh {u.unlock_price}</dd>
            <dt>Likes received / sent</dt><dd>{u.likes_received} / {u.likes_sent}</dd>
            <dt>Matched with / matched by</dt><dd>{u.matches_made} / {u.matches_received}</dd>
            <dt>Mutual likes</dt><dd>{u.matches}</dd>
            <dt>Blocks made / received</dt><dd>{u.blocks_made} / {u.blocks_received}</dd>
            <dt>Risk score</dt><dd className={u.risk_score > 0.5 ? "danger-text" : ""}>{u.risk_score.toFixed(2)}</dd>
            <dt>Last active</dt><dd>{fmtDate(u.last_active_at)}</dd>
          </dl>
        </div>
        <div className="card">
          <h3>Photos</h3>
          <div className="photo-strip">
            {u.photos.map((p, i) => (
              <div key={p + i} className="photo-thumb">
                <img src={p} alt={`Photo ${i + 1}`} />
                {can("photos.review") && <button className="btn btn-sm btn-danger" onClick={() => setDialog({ kind: "photo", index: i })}>Remove</button>}
              </div>
            ))}
          </div>
          {can("wallet.view") && (
            <>
              <h3>Wallet</h3>
              <p><strong>Ksh {u.wallet.balance_paid + u.wallet.balance_promo}</strong> <span className="muted">(Ksh {u.wallet.balance_paid} topped up, Ksh {u.wallet.balance_promo} free credit)</span></p>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <h3>Reports</h3>
        <ul className="plain">
          {(reps.data ?? []).map((r) => (
            <li key={r.id}>
              <Link href={`/reports/${r.id}`}>{r.reason}</Link>{" "}
              {r.reported_id === u.id ? `against them by ${r.reporter_name}` : `made by them against ${r.reported_name}`}, {fmtDate(r.created_at)} <Badge value={r.status} />
            </li>
          ))}
          {reps.data?.length === 0 && <li className="muted">No reports.</li>}
        </ul>
      </div>

      {can("wallet.view") && (
        <div className="card flush">
          <h3 className="pad-h">Wallet ledger</h3>
          <table>
            <thead><tr><th>When</th><th>Kind</th><th>Account</th><th className="num">Amount</th><th>Memo</th></tr></thead>
            <tbody>
              {(ledger.data ?? []).map((e) => (
                <tr key={e.id}>
                  <td>{fmtDate(e.created_at)}</td><td><Badge value={e.kind} /></td>
                  <td className="mono small">{e.account.split(":").pop()}</td>
                  <td className={`num ${e.amount < 0 ? "danger-text" : ""}`}>{e.amount > 0 ? "+" : ""}{e.amount}</td>
                  <td>{e.memo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h3>Staff notes</h3>
        <p className="muted small">Only staff see these.</p>
        <div className="row">
          <input className="grow" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" />
          <button className="btn" disabled={!note.trim()} onClick={async () => { await users.addNote(u.id, note.trim()); setNote(""); await reload(); }}>Add</button>
        </div>
        <ul className="plain">
          {u.notes.map((n) => <li key={n.id}><strong>{n.author_name}</strong> <span className="muted small">{fmtDate(n.created_at)}</span><br />{n.body}</li>)}
        </ul>
      </div>

      <ActionDialog open={dialog?.kind === "warn"} onClose={() => setDialog(null)} title="Warn user" confirmLabel="Send warning"
        description="The user gets an in-app notice quoting the reason." onConfirm={async (r) => { await users.warn(u.id, r); await after(); }} />
      <ActionDialog open={dialog?.kind === "suspend"} onClose={() => setDialog(null)} title="Suspend user" danger confirmLabel="Suspend"
        description="They are signed out, hidden from discovery and can't message until the suspension ends."
        onConfirm={async (r) => { await users.suspend(u.id, days, r); await after(); }}>
        <label className="field"><span>Days</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[1, 3, 7, 14, 30].map((d) => <option key={d}>{d}</option>)}</select>
        </label>
      </ActionDialog>
      <ActionDialog open={dialog?.kind === "ban"} onClose={() => setDialog(null)} title="Ban user" danger confirmLabel="Ban permanently"
        description="Permanent. The phone number can't sign up again." onConfirm={async (r) => { await users.ban(u.id, r); await after(); }} />
      <ActionDialog open={dialog?.kind === "reinstate"} onClose={() => setDialog(null)} title="Reinstate user" confirmLabel="Reinstate"
        onConfirm={async (r) => { await users.reinstate(u.id, r); await after(); }} />
      <ActionDialog open={dialog?.kind === "delete"} onClose={() => setDialog(null)} title="Delete account" danger confirmLabel="Delete"
        description="Starts the 30-day deletion window. It can be restored from Pending deletions until then."
        onConfirm={async (r) => { await users.remove(u.id, r); await after(); }} />
      <ActionDialog open={dialog?.kind === "photo"} onClose={() => setDialog(null)} title="Remove photo" danger confirmLabel="Remove"
        onConfirm={async (r) => { if (dialog?.kind === "photo") await users.removePhoto(u.id, dialog.index, r); await after(); }} />
    </RequirePerm>
  );
}
