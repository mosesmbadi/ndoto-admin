"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { newIdempotencyKey } from "@/lib/api";
import { pushes, type Gender, type PushAudienceFilter } from "@/lib/admin";
import { fmtDate } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, Empty, ErrorBox, Loading, PageHeader, Pager, Tabs } from "@/components/ui";

type Mode = "everyone" | "filter" | "user";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENDERS: { value: Gender; label: string }[] = [
  { value: "woman", label: "Women" },
  { value: "man", label: "Men" },
  { value: "nonbinary", label: "Non-binary" },
];

// useSearchParams needs a Suspense boundary, or the production build fails (Next 16).
export default function NotificationsPage() {
  return (
    <RequirePerm perm="push.send">
      <Suspense fallback={<Loading />}>
        <Notifications />
      </Suspense>
    </RequirePerm>
  );
}

function Notifications() {
  const params = useSearchParams();
  const linkedUser = params.get("user") ?? "";

  const [mode, setMode] = useState<Mode>(linkedUser ? "user" : "everyone");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [userId, setUserId] = useState(linkedUser);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sentNote, setSentNote] = useState<string | null>(null);
  // One key per message: a retried request after a timeout returns the first send instead of notifying twice.
  const [idemKey, setIdemKey] = useState(newIdempotencyKey);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (linkedUser) {
      setMode("user");
      setUserId(linkedUser);
    }
  }, [linkedUser]);

  const userValid = UUID_RE.test(userId.trim());
  const filter: PushAudienceFilter =
    mode === "user" ? { user_id: userValid ? userId.trim() : undefined }
      : mode === "filter" ? { country: country || undefined, city: city || undefined, gender: gender || undefined }
        : {};
  const filterKey = JSON.stringify(filter);
  const audience = useLoad(() => pushes.audience(filter), [filterKey]);
  const history = useLoad(() => pushes.list({ page, size: 20 }), [page]);

  const limits = audience.data?.limits ?? { title: 65, body: 240 };
  const recipients = mode === "user" && !userValid ? 0 : audience.data?.recipients ?? 0;
  const tooLong = title.length > limits.title || body.length > limits.body;
  const canSend = title.trim() && body.trim() && !tooLong && recipients > 0 && !audience.loading && (mode !== "user" || userValid);

  const who = mode === "user" ? "this member" : `${recipients.toLocaleString()} member${recipients === 1 ? "" : "s"}`;

  return (
    <>
      <PageHeader title="Push notifications"
        subtitle="Send an announcement to members' phones. It goes only to members with notifications on, and they can turn announcements off in the app." />

      {sentNote && <div className="card ok-box">{sentNote}</div>}

      <div className="row top">
        <div className="card grow stack">
          <h3>Who gets it</h3>
          <div>
            <Tabs value={mode} onChange={setMode} options={[
              { value: "everyone", label: "Everyone" },
              { value: "filter", label: "Some members" },
              { value: "user", label: "One member" },
            ]} />
          </div>

          {mode === "filter" && (
            <div className="form-grid">
              <label className="field">
                <span>Country</span>
                <select value={country} onChange={(e) => setCountry(e.target.value)}>
                  <option value="">Any country</option>
                  {audience.data?.countries.map((c) => (
                    <option key={c.value} value={c.value}>{c.value} ({c.members})</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>City</span>
                <select value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="">Any city</option>
                  {audience.data?.cities.map((c) => (
                    <option key={c.value} value={c.value}>{c.value} ({c.members})</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Gender</span>
                <select value={gender} onChange={(e) => setGender(e.target.value as Gender | "")}>
                  <option value="">Anyone</option>
                  {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
              </label>
            </div>
          )}

          {mode === "user" && (
            <label className="field">
              <span>Member ID</span>
              <input className="mono" value={userId} onChange={(e) => setUserId(e.target.value)}
                placeholder="Paste the ID from the member's page" />
              {userId && !userValid && <span className="danger-text">That isn&apos;t a member ID.</span>}
            </label>
          )}

          {audience.error ? <ErrorBox error={audience.error} onRetry={audience.reload} /> : (
            <div className="muted">
              {audience.loading ? "Counting…" : mode === "user"
                ? !userValid ? "Enter a member ID."
                  : recipients > 0 ? "This member will get it."
                    : "This member can't get it: no phone registered for notifications, announcements turned off, or the account isn't active."
                : <>Reaches <strong>{recipients.toLocaleString()}</strong> member{recipients === 1 ? "" : "s"}.</>}
            </div>
          )}

          <h3>Message</h3>
          <label className="field">
            <span>Title ({title.length}/{limits.title})</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Valentine's week on Ndoto" />
            {title.length > limits.title && <span className="danger-text">Too long by {title.length - limits.title}.</span>}
          </label>
          <label className="field">
            <span>Message ({body.length}/{limits.body})</span>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)}
              placeholder="Unlocks are half price until Sunday. See who's new near you." />
            {body.length > limits.body && <span className="danger-text">Too long by {body.length - limits.body}.</span>}
          </label>
          <div className="row end">
            <button className="btn btn-primary" disabled={!canSend} onClick={() => { setSentNote(null); setConfirming(true); }}>
              Send to {who}
            </button>
          </div>
        </div>

        <div className="card" style={{ width: 320, flexShrink: 0 }}>
          <h3>Preview</h3>
          <div className="push-preview">
            <div className="small muted">Ndoto · now</div>
            <div className="push-title">{title || "Title"}</div>
            <div className="push-body">{body || "Your message appears here."}</div>
          </div>
          <p className="small muted">Phones shorten long text. Tapping it opens the app.</p>
        </div>
      </div>

      <ActionDialog open={confirming} onClose={() => setConfirming(false)} reasonRequired={false}
        title="Send push notification" confirmLabel={`Send to ${who}`}
        description={<>It goes out now and can&apos;t be called back. The message and who it went to are kept in the audit log.</>}
        onConfirm={async (reason) => {
          const b = await pushes.send(title.trim(), body.trim(), filter, reason, idemKey);
          setSentNote(`Sent “${b.title}” to ${b.recipients.toLocaleString()} member${b.recipients === 1 ? "" : "s"}. Delivery counts update below.`);
          setTitle("");
          setBody("");
          setIdemKey(newIdempotencyKey());
          setPage(0);
          await history.reload();
        }} />

      <h3 className="section">Sent</h3>
      {history.error && <ErrorBox error={history.error} onRetry={history.reload} />}
      {history.loading && !history.data ? <Loading /> : history.data && history.data.items.length === 0 ? <Empty>No announcements sent yet.</Empty> : history.data && (
        <>
          <div className="card flush">
            <table>
              <thead><tr><th>Sent</th><th>Message</th><th>To</th><th className="num">Members</th><th>Delivery</th></tr></thead>
              <tbody>
                {history.data.items.map((b) => (
                  <tr key={b.id}>
                    <td>{fmtDate(b.created_at)}</td>
                    <td><strong>{b.title}</strong><div className="small muted">{b.body}</div></td>
                    <td>{b.audience}</td>
                    <td className="num">{b.recipients.toLocaleString()}</td>
                    <td className="small">
                      {b.delivery ? (
                        <>
                          {b.delivery.sent} sent
                          {b.delivery.waiting > 0 && <>, {b.delivery.waiting} waiting</>}
                          {b.delivery.skipped > 0 && <span className="muted">, {b.delivery.skipped} skipped</span>}
                          {b.delivery.failed > 0 && <span className="danger-text">, {b.delivery.failed} failed</span>}
                        </>
                      ) : <span className="muted">Not kept after 14 days</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row between">
            <button className="btn btn-sm" onClick={() => history.reload()}>Refresh delivery</button>
            <Pager page={page} size={20} total={history.data.total} onPage={setPage} />
          </div>
        </>
      )}
    </>
  );
}
