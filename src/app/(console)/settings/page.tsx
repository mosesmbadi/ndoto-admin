"use client";

import { useEffect, useState } from "react";
import { settings as api } from "@/lib/admin";
import type { Settings } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { ActionDialog, ErrorBox, Loading, PageHeader } from "@/components/ui";

type NumGroup = "tokens" | "limits" | "pricing";

const FIELDS: { group: NumGroup; key: string; label: string; hint?: string }[] = [
  { group: "tokens", key: "signup_bonus", label: "Signup bonus (promo tokens)" },
  { group: "tokens", key: "default_unlock_price", label: "Default unlock price" },
  { group: "tokens", key: "min_unlock_price", label: "Lowest price a user can set" },
  { group: "tokens", key: "max_unlock_price", label: "Highest price a user can set" },
  { group: "limits", key: "likes_per_day", label: "Likes per day (free users)" },
  { group: "limits", key: "unlocks_per_day", label: "Unlocks per day" },
  { group: "limits", key: "messages_before_reply", label: "Messages before a reply" },
  { group: "pricing", key: "mpesa_min_kes", label: "M-Pesa minimum (KES, 1 token per KES)" },
  { group: "pricing", key: "usd_min", label: "Paystack/card minimum (USD)" },
  { group: "pricing", key: "tokens_per_usd_2", label: "Tokens per USD 2" },
  { group: "pricing", key: "premium_usd_monthly", label: "Premium price (USD per month)" },
];

export default function SettingsPage() {
  const { data, error, reload } = useLoad(() => api.get(), []);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => setDraft(data), [data]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!draft) return <Loading />;
  const dirty = JSON.stringify(draft) !== JSON.stringify(data);
  const setNum = (g: NumGroup, k: string, v: number) => setDraft({ ...draft, [g]: { ...draft[g], [k]: v } });

  return (
    <RequirePerm perm="settings.edit">
      <PageHeader title="App settings" subtitle="Token economy, limits and prices. Changes apply to new actions only."
        actions={<button className="btn btn-primary" disabled={!dirty} onClick={() => setConfirm(true)}>Save changes</button>} />
      {saved && !dirty && <div className="card ok-box">Saved.</div>}
      {(["tokens", "limits", "pricing"] as NumGroup[]).map((g) => (
        <div key={g} className="card">
          <h3>{g === "tokens" ? "Tokens" : g === "limits" ? "Limits" : "Prices"}</h3>
          <div className="form-grid">
            {FIELDS.filter((f) => f.group === g).map((f) => (
              <label key={f.key} className="field">
                <span>{f.label}</span>
                <input type="number" min={0} value={(draft[g] as Record<string, number>)[f.key]} onChange={(e) => setNum(g, f.key, Number(e.target.value))} />
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="card">
        <h3>Features</h3>
        {([["guest_deck", "Guest preview deck before sign-up"], ["diaspora_bridge", "Diaspora bridge in discovery"], ["scam_warnings", "Scam and contact-detail warnings in chat"]] as const).map(([k, label]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={draft.features[k]} onChange={(e) => setDraft({ ...draft, features: { ...draft.features, [k]: e.target.checked } })} /> {label}
          </label>
        ))}
      </div>
      <ActionDialog open={confirm} onClose={() => setConfirm(false)} title="Save settings" confirmLabel="Save"
        onConfirm={async (r) => { await api.save(draft, r); await reload(); setSaved(true); }} />
    </RequirePerm>
  );
}
