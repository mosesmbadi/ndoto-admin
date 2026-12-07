"use client";

import Link from "next/link";
import { useState } from "react";
import { photos } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import type { PhotoReview } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Badge, Empty, ErrorBox, Loading, PageHeader, Pager, Tabs } from "@/components/ui";

export default function PhotosPage() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => photos.list({ status, page }), [status, page]);
  const [rejecting, setRejecting] = useState<PhotoReview | null>(null);

  async function approve(p: PhotoReview) {
    await photos.review(p.id, "approve");
    await reload();
  }

  return (
    <RequirePerm perm="photos.review">
      <PageHeader title="Photo review" subtitle="New and changed profile photos. Reject fake, explicit or no-face photos." />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(0); }}
        options={[{ value: "pending", label: "To review" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }]} />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>Queue is empty.</Empty> : data && (
        <>
          <div className="photo-grid">
            {data.items.map((p) => (
              <div key={p.id} className="card photo-card">
                <img src={p.url} alt={`Photo ${p.index + 1} of ${p.user_name}`} />
                <div className="row between">
                  <Link href={`/users/${p.user_id}`}>{p.user_name}</Link>
                  <span className="small muted">#{p.index + 1}</span>
                </div>
                <div className="small muted">{fmtDate(p.uploaded_at)}</div>
                <div className="row wrap gap-sm">{p.auto_flags?.map((f) => <Badge key={f} value={f} tone="amber" />)}</div>
                {p.status === "pending" ? (
                  <div className="row">
                    <button className="btn btn-sm btn-primary" onClick={() => approve(p)}>Approve</button>
                    <button className="btn btn-sm btn-danger" onClick={() => setRejecting(p)}>Reject</button>
                  </div>
                ) : <Badge value={p.status} />}
              </div>
            ))}
          </div>
          <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />
        </>
      )}
      <ActionDialog open={!!rejecting} onClose={() => setRejecting(null)} title="Reject photo" danger confirmLabel="Reject"
        description="The photo is removed from the profile and the user is asked to upload another."
        onConfirm={async (reason) => { await photos.review(rejecting!.id, "reject", reason); await reload(); }} />
    </RequirePerm>
  );
}
