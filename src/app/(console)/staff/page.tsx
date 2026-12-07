"use client";

import { useState } from "react";
import { staff } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Role } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { Badge, ErrorBox, Loading, PageHeader } from "@/components/ui";

export default function StaffPage() {
  const { me } = useSession();
  const { data, error, loading, reload } = useLoad(() => staff.list(), []);
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("moderator");
  const [err, setErr] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setErr(null);
    try { await fn(); await reload(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }

  return (
    <RequirePerm perm="staff.manage">
      <PageHeader title="Staff & roles" subtitle="Moderators handle reports, photos, verifications and suspensions. Admins also manage money, settings and staff." />
      <div className="card">
        <h3>Add staff</h3>
        <p className="muted small">The person signs up in the app first, then you add their phone number here.</p>
        <div className="row">
          <input className="grow" placeholder="+2547…" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}><option value="moderator">Moderator</option><option value="admin">Admin</option></select>
          <button className="btn btn-primary" disabled={!phone.trim()} onClick={() => run(async () => { await staff.add(phone.trim(), [role]); setPhone(""); })}>Add</button>
        </div>
      </div>
      {(error || err) && <ErrorBox error={(error || err)!} />}
      {loading && !data ? <Loading /> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Added</th><th>Last active</th><th /></tr></thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.user_id}>
                  <td>{s.name}</td>
                  <td className="mono">{s.phone}</td>
                  <td>
                    {s.user_id === me?.user_id ? s.roles.map((r) => <Badge key={r} value={r} />) : (
                      <select value={s.roles[0]} onChange={(e) => run(() => staff.setRoles(s.user_id, [e.target.value as Role]))}>
                        <option value="moderator">moderator</option><option value="admin">admin</option>
                      </select>
                    )}
                  </td>
                  <td>{fmtDate(s.added_at)}</td>
                  <td>{fmtDate(s.last_active_at)}</td>
                  <td>{s.user_id !== me?.user_id && <button className="btn btn-sm btn-danger" onClick={() => run(() => staff.remove(s.user_id))}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </RequirePerm>
  );
}
