"use client";

import Link from "next/link";
import { useState } from "react";
import { seedUsers, type SeedSyncResult, type SeedUser } from "@/lib/admin";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { SeedAccountDialog } from "@/components/SeedAccountDialog";
import { fmtTip } from "@/lib/format";
import { ActionDialog, Empty, ErrorBox, Loading, PageHeader } from "@/components/ui";

export default function SeedUsersPage() {
  const { data, error, loading, reload } = useLoad(() => seedUsers.list(), []);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [priceFor, setPriceFor] = useState<SeedUser | null>(null);
  const [accountFor, setAccountFor] = useState<SeedUser | null>(null);
  const [price, setPrice] = useState("");
  const priceNum = Number(price);
  const priceValid = Number.isInteger(priceNum) && priceNum >= 1 && priceNum <= 50;

  function editPrice(s: SeedUser) {
    setPriceFor(s);
    setPrice(String(s.unlock_price ?? ""));
  }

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
            <thead><tr><th /><th>Name</th><th>Key</th><th>Gender</th><th>Age</th><th>City</th><th className="num">Unlock price</th><th>Lives in</th><th>Phone sign-in</th><th>Status</th></tr></thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s.user_id}>
                  <td>{s.photo && <img src={s.photo} alt="" width={36} height={36} style={{ objectFit: "cover", borderRadius: 8 }} />}</td>
                  <td><Link href={`/users/${s.user_id}`}>{s.name}</Link></td>
                  <td className="mono">{s.key}</td>
                  <td>{s.gender}</td>
                  <td>{s.age}</td>
                  <td>{s.city}</td>
                  <td className="num">
                    <div className="row gap-sm end">
                      <span>{s.unlock_price != null ? fmtTip(s.unlock_price, s.unlock_currency ?? "KES") : "—"}</span>
                      <button className="btn btn-sm" onClick={() => editPrice(s)}>Edit</button>
                    </div>
                  </td>
                  <td>{s.resident_country ?? "—"}</td>
                  <td>
                    <div className="row gap-sm">
                      <span className={s.email ? "small" : "small muted"}>{s.email ? s.email : "None"}</span>
                      <button className="btn btn-sm" onClick={() => setAccountFor(s)}>{s.email ? "Edit" : "Set up"}</button>
                    </div>
                  </td>
                  <td>{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {accountFor && <SeedAccountDialog seed={accountFor} onClose={() => setAccountFor(null)} onSaved={reload} />}
      <ActionDialog open={!!priceFor} onClose={() => setPriceFor(null)} title={`Unlock price for ${priceFor?.name ?? "seed user"}`}
        confirmLabel="Save" reasonRequired={false}
        description="What members pay to unlock this person, Ksh 1 to 50. A sync keeps it, unless the seed users file sets unlock_price for them."
        onConfirm={async (r) => {
          if (!priceValid) throw new Error("Enter a whole number from 1 to 50.");
          await seedUsers.setUnlockPrice(priceFor!.user_id, priceNum, r);
          await reload();
        }}>
        <label className="field">
          <span>Unlock price (Ksh)</span>
          <input type="number" min={1} max={50} step={1} value={price} onChange={(e) => setPrice(e.target.value)} autoFocus />
        </label>
      </ActionDialog>
      <ActionDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete all seed users" danger
        confirmLabel="Delete all" reasonRequired={false}
        description={`This deletes ${data?.items.length ?? 0} seed users with their likes, chats and photos. Real users are not touched. The file is kept, so a sync brings them back.`}
        onConfirm={async () => { const r = await seedUsers.deleteAll(); setResult(`Deleted ${r.deleted} seed users.`); await reload(); }} />
    </RequirePerm>
  );
}
