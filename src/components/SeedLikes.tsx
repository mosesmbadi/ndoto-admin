"use client";

import Link from "next/link";
import { useState } from "react";
import { seedLikes } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { Badge, ErrorBox, Loading } from "@/components/ui";

/** Who liked a seed user, with a button to like each of them back as that seed user. */
export function SeedLikes({ seedId, seedName, onChanged }: { seedId: string; seedName: string; onChanged: () => void }) {
  const { data, error, reload } = useLoad(() => seedLikes.list(seedId), [seedId]);
  const [busy, setBusy] = useState<string | null>(null);
  const [likeError, setLikeError] = useState<string | null>(null);

  async function likeBack(memberId: string) {
    setBusy(memberId);
    setLikeError(null);
    try {
      await seedLikes.likeBack(seedId, memberId);
      await reload();
      onChanged();
    } catch (e) {
      setLikeError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card flush">
      <h3 className="pad-h">Likes received{data ? ` (${data.total})` : ""}</h3>
      <p className="muted small pad-h">Liking back as {seedName} makes a match and notifies them. It is recorded in the audit log under your name.</p>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {likeError && <ErrorBox error={likeError} />}
      {!data ? !error && <Loading /> : data.items.length === 0 ? <p className="muted pad">Nobody has liked {seedName} yet.</p> : (
        <table>
          <thead><tr><th /><th>Name</th><th>Age</th><th>City</th><th>Liked</th><th /></tr></thead>
          <tbody>
            {data.items.map((m) => (
              <tr key={m.user_id}>
                <td>{m.photo && <img src={m.photo} alt="" width={36} height={36} style={{ objectFit: "cover", borderRadius: 8 }} />}</td>
                <td><Link href={`/users/${m.user_id}`}>{m.name ?? "No name"}</Link></td>
                <td>{m.age}</td>
                <td>{m.city}</td>
                <td>{fmtDate(m.liked_at)}</td>
                <td className="num">
                  {m.liked_back ? <Badge value="liked back" tone="green" /> : !m.can_like_back ? <Badge value={m.status} /> : (
                    <button className="btn btn-sm btn-primary" disabled={busy !== null} onClick={() => likeBack(m.user_id)}>
                      {busy === m.user_id ? "Liking…" : "Like back"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
