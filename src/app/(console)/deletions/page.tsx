"use client";

import Link from "next/link";
import { useState } from "react";
import { deletions } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import type { PendingDeletion } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Empty, ErrorBox, Loading, PageHeader } from "@/components/ui";

export default function DeletionsPage() {
  const { data, error, loading, reload } = useLoad(() => deletions.list(), []);
  const [target, setTarget] = useState<{ d: PendingDeletion; op: "restore" | "purge" } | null>(null);

  return (
    <RequirePerm perm="deletions.manage">
      <PageHeader title="Pending deletions" subtitle="Accounts deleted by the user or by staff. They are erased for good 30 days after the request." />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.length === 0 ? <Empty>No accounts waiting to be deleted.</Empty> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th>User</th><th>Phone</th><th>Requested</th><th>Erased on</th><th /></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.user_id}>
                  <td><Link href={`/users/${d.user_id}`}>{d.name}</Link></td>
                  <td className="mono">{d.phone}</td>
                  <td>{fmtDate(d.requested_at)}</td>
                  <td>{fmtDate(d.hard_delete_at)}</td>
                  <td className="row gap-sm">
                    <button className="btn btn-sm" onClick={() => setTarget({ d, op: "restore" })}>Restore</button>
                    <button className="btn btn-sm btn-danger" onClick={() => setTarget({ d, op: "purge" })}>Erase now</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ActionDialog open={!!target} onClose={() => setTarget(null)}
        title={target?.op === "restore" ? "Restore account" : "Erase account now"}
        danger={target?.op === "purge"} confirmLabel={target?.op === "restore" ? "Restore" : "Erase permanently"}
        description={target?.op === "purge" ? "This removes the profile, photos and messages now. It can't be undone." : undefined}
        onConfirm={async (r) => { if (target!.op === "restore") await deletions.restore(target!.d.user_id, r); else await deletions.purge(target!.d.user_id, r); await reload(); }} />
    </RequirePerm>
  );
}
