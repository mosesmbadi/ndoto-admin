"use client";

import Link from "next/link";
import { useState } from "react";
import { verifications } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import type { VerificationReview } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Badge, Empty, ErrorBox, Loading, PageHeader, Pager, Tabs } from "@/components/ui";

export default function VerificationsPage() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => verifications.list({ status, page }), [status, page]);
  const [target, setTarget] = useState<{ v: VerificationReview; decision: "approve" | "reject" } | null>(null);

  return (
    <RequirePerm perm="verifications.review">
      <PageHeader title="Verifications" subtitle="Compare the selfie with the profile photo. Approving gives the user the verified badge." />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(0); }}
        options={[{ value: "pending", label: "To review" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }]} />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <Empty>No verifications waiting.</Empty> : data && (
        <>
          <div className="stack">
            {data.items.map((v) => (
              <div key={v.id} className="card">
                <div className="row between">
                  <div><Link href={`/users/${v.user_id}`}><strong>{v.user_name}</strong></Link> <span className="muted small">asked for {v.level_requested === 2 ? "ID" : "selfie"} verification · {fmtDate(v.submitted_at)}</span></div>
                  <Badge value={v.status} />
                </div>
                <div className="compare">
                  <figure><img src={v.profile_photo_url} alt="Profile photo" /><figcaption>Profile photo</figcaption></figure>
                  <figure><img src={v.selfie_url} alt="Verification selfie" /><figcaption>Selfie</figcaption></figure>
                </div>
                {v.status === "pending" && (
                  <div className="row">
                    <button className="btn btn-primary" onClick={() => setTarget({ v, decision: "approve" })}>Same person</button>
                    <button className="btn btn-danger" onClick={() => setTarget({ v, decision: "reject" })}>Doesn&apos;t match</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />
        </>
      )}
      <ActionDialog open={!!target} onClose={() => setTarget(null)}
        title={target?.decision === "approve" ? "Approve verification" : "Reject verification"}
        danger={target?.decision === "reject"} reasonRequired={target?.decision === "reject"}
        onConfirm={async (reason) => { await verifications.review(target!.v.id, target!.decision, reason); await reload(); }} />
    </RequirePerm>
  );
}
