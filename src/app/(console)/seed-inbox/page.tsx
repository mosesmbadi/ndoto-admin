"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { seedInbox, type SeedChatMessage, type SeedThread, type TipConfig } from "@/lib/admin";
import { newIdempotencyKey } from "@/lib/api";
import { fmtDate, fmtTip } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { Badge, Empty, ErrorBox, Loading, PageHeader, Pager, Tabs } from "@/components/ui";

const POLL_MS = 15_000;

export default function SeedInboxPage() {
  const [filter, setFilter] = useState<"waiting" | "all">("waiting");
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useLoad(() => seedInbox.list({ waiting: filter === "waiting", page }), [filter, page]);

  // Refresh the list now and then so new chats and replies show up without reloading the page.
  const reloadList = list.reload;
  useEffect(() => {
    const t = setInterval(() => void reloadList(), POLL_MS);
    return () => clearInterval(t);
  }, [reloadList]);

  return (
    <RequirePerm perm="seed_users.manage">
      <PageHeader title="Seed inbox"
        subtitle="Chats members started with seed users. Replies are sent as the seed user, and each one is recorded in the audit log under your name." />
      <Tabs value={filter} onChange={(v) => { setFilter(v); setPage(0); }}
        options={[{ value: "waiting", label: "Needs a reply" }, { value: "all", label: "All chats" }]} />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}
      <div className="inbox">
        <div className="card flush inbox-list">
          {list.loading && !list.data ? <Loading /> : list.data && list.data.items.length === 0 ? (
            <Empty>{filter === "waiting" ? "Nothing waiting for a reply." : "No member has messaged a seed user yet."}</Empty>
          ) : list.data && (
            <>
              {list.data.items.map((c) => (
                <button key={c.id} className={`inbox-item ${openId === c.id ? "inbox-on" : ""}`} onClick={() => setOpenId(c.id)}>
                  {c.member.photo ? <img className="avatar" src={c.member.photo} alt="" /> : <span className="avatar" />}
                  <span className="inbox-text">
                    <span className="row gap-sm">
                      <strong>{c.member.name}</strong>
                      <span className="small muted">to {c.seed.name}</span>
                    </span>
                    <span className="small muted" style={{ display: "block" }}>
                      {c.last_from_seed ? "You: " : ""}{c.last_message ?? "No messages yet"}
                    </span>
                    <span className="small muted">{fmtDate(c.last_message_at)}{c.status === "closed" ? " · closed" : ""}</span>
                  </span>
                  {c.unread > 0 && <span className="unread-dot" aria-label={`${c.unread} unread`}>{c.unread}</span>}
                </button>
              ))}
              <Pager page={list.data.page} size={list.data.size} total={list.data.total} onPage={setPage} />
            </>
          )}
        </div>
        {openId ? <Thread key={openId} id={openId} onChanged={list.reload} /> : (
          <div className="card"><p className="muted">Pick a chat to read it and reply.</p></div>
        )}
      </div>
    </RequirePerm>
  );
}

function Thread({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [thread, setThread] = useState<SeedThread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    try {
      const t = await seedInbox.thread(id);
      setThread(t);
      setError(null);
      // Opening the chat reads the member's messages, as the seed user would.
      if (t.messages.some((m) => !m.mine && m.status !== "read")) {
        await seedInbox.markRead(id);
        onChanged();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [id, onChanged]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  // Keep the newest message in view when messages arrive.
  useEffect(() => {
    const n = thread?.messages.length ?? 0;
    if (n !== lastCount.current && chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
    lastCount.current = n;
  }, [thread]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await seedInbox.reply(id, body);
      setDraft("");
      await load();
      onChanged();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  if (error && !thread) return <div className="card"><ErrorBox error={error} onRetry={load} /></div>;
  if (!thread) return <div className="card"><Loading /></div>;

  return (
    <div className="card stack">
      <div className="row gap-sm">
        <strong><Link href={`/users/${thread.other.id}`}>{thread.other.first_name ?? "Member"}</Link></strong>
        <span className="muted">with</span>
        <strong><Link href={`/users/${thread.seed.id}`}>{thread.seed.name}</Link></strong>
        <Badge value="seed" tone="purple" />
        {thread.other.online && <Badge value="online" tone="green" />}
        {thread.status === "closed" && <Badge value="closed" tone="gray" />}
      </div>
      <div className="chat" ref={chatRef}>
        {thread.messages.length === 0 && <p className="muted">No messages yet.</p>}
        {thread.messages.map((m) => (
          <div key={m.id} className={`bubble ${m.mine ? "bubble-me bubble-seed" : ""} ${m.warning ? "bubble-flag" : ""}`}>
            {m.tip ? <TipCard m={m} chatId={id} onChanged={load} /> : <div>{m.body}</div>}
            {m.warning && <div className="small flag-text">Flagged: {m.warning}</div>}
            <div className="small" style={{ opacity: 0.75 }}>{fmtDate(m.created_at)}{m.mine ? ` · ${m.status}` : ""}</div>
          </div>
        ))}
      </div>
      {thread.can_send ? (
        <div className="stack">
          <TipRequest chatId={id} seedName={thread.seed.name} memberName={thread.other.first_name ?? "the member"}
            onSent={async () => { await load(); onChanged(); }} />
          <textarea rows={3} maxLength={2000} value={draft} placeholder={`Reply as ${thread.seed.name}`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
          {sendError && <ErrorBox error={sendError} />}
          <div className="row gap-sm">
            <span className="small muted grow">Enter sends, Shift+Enter adds a new line.</span>
            <button className="btn btn-primary" onClick={send} disabled={sending || !draft.trim()}>{sending ? "Sending…" : "Send"}</button>
          </div>
        </div>
      ) : (
        <p className="muted">{thread.status === "closed" ? "This chat was closed, so no more messages can be sent." : "You can't send in this chat right now."}</p>
      )}
    </div>
  );
}

const TIP_STATUS: Record<string, { label: string; tone: string }> = {
  requested: { label: "waiting", tone: "amber" },
  paying: { label: "paying", tone: "amber" },
  sent: { label: "paid", tone: "green" },
  declined: { label: "declined", tone: "red" },
  cancelled: { label: "cancelled", tone: "gray" },
};

/** A tip or tip request in the chat, as the seed user sees it. */
function TipCard({ m, chatId, onChanged }: { m: SeedChatMessage; chatId: string; onChanged: () => Promise<void> }) {
  const tip = m.tip!;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = fmtTip(tip.amount, tip.currency);
  const st = TIP_STATUS[tip.status] ?? { label: tip.status, tone: "gray" };
  const title = m.kind === "tip_request"
    ? (m.mine ? `Asked for a tip of ${amount}` : `Asked you for a tip of ${amount}`)
    : (m.mine ? `Sent a tip of ${amount}` : `Sent you a tip of ${amount}`);

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      await seedInbox.cancelTip(chatId, tip.id);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row gap-sm"><strong>{title}</strong>{m.kind === "tip_request" && <Badge value={st.label} tone={st.tone} />}</div>
      {tip.note && <div>{tip.note}</div>}
      {tip.status === "sent" && !m.mine && tip.fee > 0 && (
        <div className="small">{fmtTip(tip.net, tip.currency)} after the {fmtTip(tip.fee, tip.currency)} fee</div>
      )}
      {tip.can_cancel && (
        <div><button className="btn btn-sm" onClick={cancel} disabled={busy}>{busy ? "Cancelling…" : "Cancel request"}</button></div>
      )}
      {error && <ErrorBox error={error} />}
    </div>
  );
}

/** Ask the member for a tip as the seed user. Opens a small form; the limits come from the server. */
function TipRequest({ chatId, seedName, memberName, onSent }: { chatId: string; seedName: string; memberName: string; onSent: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [config, setConfig] = useState<TipConfig | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per request typed: a double click or a retry after a timeout asks only once.
  const idemKey = useRef(newIdempotencyKey());

  async function show() {
    setOpen(true);
    setError(null);
    try {
      setConfig(await seedInbox.tipConfig(chatId));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (!open) {
    return <div><button className="btn btn-sm" onClick={show}>Request a tip as {seedName}</button></div>;
  }

  const cents = config?.currency === "USD"; // card tips are in US cents; the form takes dollars
  const units = Math.round(Number(amount) * (cents ? 100 : 1));
  const valid = !!config && amount !== "" && Number.isFinite(units) && units >= config.min && units <= config.max;

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await seedInbox.requestTip(chatId, units, note.trim() || undefined, idemKey.current);
      idemKey.current = newIdempotencyKey();
      setAmount("");
      setNote("");
      setOpen(false);
      await onSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function changed(set: (v: string) => void) {
    return (e: { target: { value: string } }) => { set(e.target.value); idemKey.current = newIdempotencyKey(); };
  }

  return (
    <div className="card stack">
      <strong>Ask {memberName} for a tip</strong>
      {config && !config.available && <p className="muted small">Tips aren&apos;t available in {seedName}&apos;s country.</p>}
      {config?.available && (
        <>
          <p className="muted small">
            {fmtTip(config.min, config.currency)} to {fmtTip(config.max, config.currency)}.
            {config.fee_percent > 0 ? ` Ndoto keeps ${config.fee_percent}%.` : ""} {memberName} gets a card in the chat and a push, and can pay or decline.
          </p>
          <div className="row gap-sm wrap">
            <label className="field"><span>Amount ({config.symbol})</span>
              <input type="number" min={cents ? config.min / 100 : config.min} max={cents ? config.max / 100 : config.max}
                step={1} value={amount} onChange={changed(setAmount)} autoFocus />
            </label>
            <label className="field grow"><span>Note (optional)</span>
              <input maxLength={140} value={note} onChange={changed(setNote)} />
            </label>
          </div>
        </>
      )}
      {!config && !error && <Loading />}
      {error && <ErrorBox error={error} />}
      <div className="row gap-sm end">
        <button className="btn" onClick={() => { setOpen(false); setError(null); }} disabled={busy}>Cancel</button>
        {config?.available && (
          <button className="btn btn-primary" onClick={submit} disabled={!valid || busy}>{busy ? "Sending…" : "Send request"}</button>
        )}
      </div>
    </div>
  );
}
