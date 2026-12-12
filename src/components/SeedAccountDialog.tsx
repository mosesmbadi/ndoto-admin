"use client";

import { useState } from "react";
import { seedUsers, type SeedUser } from "@/lib/admin";
import { ErrorBox } from "@/components/ui";

/** Countries seed users live in today, plus the current one if it isn't listed. */
const COUNTRIES: [string, string][] = [
  ["KE", "Kenya"], ["UG", "Uganda"], ["TZ", "Tanzania"], ["RW", "Rwanda"], ["NG", "Nigeria"], ["GH", "Ghana"],
  ["ZA", "South Africa"], ["GB", "United Kingdom"], ["US", "United States"], ["AE", "United Arab Emirates"],
  ["DE", "Germany"], ["CA", "Canada"],
];

const MIN_PASSWORD = 12;

function randomPassword(): string {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/**
 * How moderators sign in as a seed user on a phone (the app's "Sign in with email" link) and the country the seed user
 * lives in. The password is never shown again after saving, so copy it before closing.
 */
export function SeedAccountDialog({ seed, onClose, onSaved }: { seed: SeedUser; onClose: () => void; onSaved: () => Promise<void> }) {
  const [email, setEmail] = useState(seed.email ?? "");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState(seed.resident_country ?? "KE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const emailChanged = email.trim().toLowerCase() !== (seed.email ?? "");
  const countryChanged = country !== (seed.resident_country ?? "KE");
  const removing = !email.trim() && !!seed.email;
  const passwordOk = password === "" || password.length >= MIN_PASSWORD;
  const needsPassword = !!email.trim() && !seed.has_password && !password;
  const canSave = !busy && passwordOk && !needsPassword && (emailChanged || countryChanged || password !== "");
  const countries = COUNTRIES.some(([c]) => c === country) ? COUNTRIES : [[country, country] as [string, string], ...COUNTRIES];

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await seedUsers.setAccount(seed.user_id, {
        email: emailChanged ? email.trim() : undefined,
        password: password || undefined,
        resident_country: countryChanged ? country : undefined,
      });
      await onSaved();
      if (password && email.trim()) setSaved(`Sign in on the phone with ${email.trim().toLowerCase()} and ${password}`);
      else onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h2>Sign-in and country for {seed.name ?? "seed user"}</h2>
        {saved ? (
          <>
            <p>Saved. Copy the password now: it isn&apos;t shown again.</p>
            <p className="mono">{saved}</p>
            <div className="row end"><button className="btn btn-primary" onClick={onClose}>Done</button></div>
          </>
        ) : (
          <>
            <p className="muted">
              Moderators sign in as {seed.name ?? "this seed user"} on a phone with the app&apos;s <strong>Sign in with email</strong> link.
              A new password signs out any phone already signed in. Changes are recorded in the audit log, without the password.
            </p>
            <label className="field">
              <span>Sign-in email{seed.email ? " (clear it to remove the sign-in)" : ""}</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={`${seed.key}@seed.ndoto.app`} autoFocus />
            </label>
            <label className="field">
              <span>{seed.has_password ? "New password (leave blank to keep the current one)" : "Password"}</span>
              <div className="row gap-sm">
                <input className="grow mono" type="text" autoComplete="new-password" value={password}
                  onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`} disabled={removing} />
                <button className="btn btn-sm" type="button" onClick={() => setPassword(randomPassword())} disabled={removing}>Generate</button>
              </div>
            </label>
            {!passwordOk && <p className="small danger-text">Use at least {MIN_PASSWORD} characters.</p>}
            {needsPassword && <p className="small muted">Set a password too, so they can sign in.</p>}
            <label className="field">
              <span>Country of residence</span>
              <select value={country} onChange={(e) => setCountry(e.target.value)}>
                {countries.map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
              </select>
            </label>
            {countryChanged && (
              <p className="small muted">
                {country === "KE"
                  ? "In Kenya their wallet and unlock price are in shillings."
                  : "Outside Kenya their wallet and unlock price switch to US dollars, as for members who move."}{" "}
                Tips only work between people living in the same country.
              </p>
            )}
            {error && <ErrorBox error={error} />}
            <div className="row end">
              <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
              <button className={`btn ${removing ? "btn-danger" : "btn-primary"}`} onClick={save} disabled={!canSave}>
                {busy ? "Saving…" : removing ? "Remove sign-in" : "Save"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
