"use client";

import Link from "next/link";
import { useState } from "react";
import { seedUsers, type SeedSyncResult } from "@/lib/admin";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Empty, ErrorBox, Loading, PageHeader } from "@/components/ui";

export default function SeedUsersPage() {
  const { data, error, loading, reload } = useLoad(() => seedUsers.list(), []);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function sync() {
    setSyncing(true);
    setSyncError(null);
    setResult(null);
    try {
      const r: SeedSyncResult = await seedUsers.sync();
      setResult(`${r.total} in the file: ${r.created} added, ${r.updated} updated, ${r.deleted} removed.`);
      await reload();
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setSyncing(false);
    }
  }

  return (
    <RequirePerm perm="seed_users.manage">
      <PageHeader
        title="Seed users"
        subtitle="People loaded from the seed users file (SEED_USERS_FILE). Edit the file, then sync. Removing someone from the file and syncing deletes them."
        actions={
          <div className="row gap-sm">
            <button className="btn" onClick={sync} disabled={syncing || data?.file_configured === false}>
              {syncing ? "Syncing…" : "Sync from file"}
            </button>
            <button className="btn btn-danger" onClick={() => setConfirmDelete(true)} disabled={!data?.items.length}>
              Delete all
            </button>
          </div>
        }
      />
      {data?.file_configured === false && <ErrorBox error="SEED_USERS_FILE is not set on the server, so there is no file to sync from." />}
      {result && <div className="card">{result}</div>}
      {syncError && <ErrorBox error={syncError} />}
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>No seed users.</Empty> : data && (
        <div className="card flush">
          <table>
            <thead><tr><th /><th>Name</th><th>Key</th><th>Gender</th><th>Age</th><th>City</th><th>Status</th></tr></thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s.user_id}>
                  <td>{s.photo && <img src={s.photo} alt="" width={36} height={36} style={{ objectFit: "cover", borderRadius: 8 }} />}</td>
                  <td><Link href={`/users/${s.user_id}`}>{s.name}</Link></td>
                  <td className="mono">{s.key}</td>
                  <td>{s.gender}</td>
                  <td>{s.age}</td>
                  <td>{s.city}</td>
                  <td>{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ActionDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete all seed users" danger
        confirmLabel="Delete all" reasonRequired={false}
        description={`This deletes ${data?.items.length ?? 0} seed users with their likes, chats and photos. Real users are not touched. The file is kept, so a sync brings them back.`}
        onConfirm={async () => { const r = await seedUsers.deleteAll(); setResult(`Deleted ${r.deleted} seed users.`); await reload(); }} />
    </RequirePerm>
  );
}
