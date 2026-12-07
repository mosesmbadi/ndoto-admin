"use client";

import { useState, type ReactNode } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}

const TONE: Record<string, string> = {
  active: "green", approved: "green", succeeded: "green", cleared: "green", actioned: "blue",
  open: "amber", pending: "amber", created: "amber", paused: "gray", dismissed: "gray", expired: "gray",
  suspended: "orange", deleting: "orange", refunded: "purple", revoked: "purple",
  banned: "red", rejected: "red", failed: "red", confirmed: "red",
  admin: "purple", moderator: "blue",
};

export function Badge({ value, tone }: { value: string; tone?: string }) {
  return <span className={`badge badge-${tone ?? TONE[value] ?? "gray"}`}>{value.replace(/_/g, " ")}</span>;
}

export function Loading({ what = "Loading" }: { what?: string }) {
  return <div className="muted pad">{what}…</div>;
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="error-box">
      <span>{error}</span>
      {onRetry && (
        <button className="btn btn-sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Pager({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="pager">
      <span className="muted">
        {total === 0 ? "0" : `${page * size + 1}–${Math.min(total, (page + 1) * size)}`} of {total}
      </span>
      <button className="btn btn-sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <button className="btn btn-sm" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button key={o.value} className={`tab ${o.value === value ? "tab-on" : ""}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="card stat">
      <div className="muted small">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="muted small">{hint}</div>}
    </div>
  );
}

/**
 * Confirm a moderation or admin action. Every action asks for a reason, which goes to the audit log.
 * `children` can render extra inputs (duration, amount) above the reason box.
 */
export function ActionDialog({
  title, description, confirmLabel = "Confirm", danger, open, onClose, onConfirm, children, reasonRequired = true,
}: {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  children?: ReactNode;
  reasonRequired?: boolean;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!open) return null;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      setReason("");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h2>{title}</h2>
        {description && <div className="muted">{description}</div>}
        {children}
        <label className="field">
          <span>Reason{reasonRequired ? "" : " (optional)"}</span>
          <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Recorded in the audit log" />
        </label>
        {error && <ErrorBox error={error} />}
        <div className="row end">
          <button className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} disabled={busy || (reasonRequired && !reason.trim())} onClick={submit}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
