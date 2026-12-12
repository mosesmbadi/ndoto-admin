"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import type { Gender, Intent, SeedUserInput } from "@/lib/admin";
import { ErrorBox } from "@/components/ui";

const GENDERS: { value: Gender; label: string }[] = [
  { value: "woman", label: "Woman" },
  { value: "man", label: "Man" },
  { value: "nonbinary", label: "Non-binary" },
];
const INTENTS: { value: Intent; label: string }[] = [
  { value: "marriage", label: "Marriage" },
  { value: "long_term", label: "Long-term" },
  { value: "short_term", label: "Short-term" },
  { value: "friendship", label: "Friendship" },
  { value: "open", label: "Open" },
];

export const EMPTY_SEED_USER: SeedUserInput = {
  name: "", gender: "woman", interested_in: ["man"], age: 25, city: "Nairobi", origin: "KE", intent: "long_term",
  job: "", faith: "", bio: "", interests: [], languages: ["English", "Swahili"], prompts: [], looking_in: [],
  verified: false, unlock_price: 2,
};

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/**
 * The details of a seed user, for adding and editing. Photos are handled by the page: `children` renders above the
 * buttons. Checks here mirror the API's, so most mistakes show before saving.
 */
export function SeedUserForm({
  initial, cities, submitLabel, onSubmit, onCancel, children, extraProblems = [],
}: {
  initial: SeedUserInput;
  cities: string[];
  submitLabel: string;
  onSubmit: (data: SeedUserInput) => Promise<void>;
  onCancel: () => void;
  children?: ReactNode;
  extraProblems?: string[];
}) {
  const [v, setV] = useState<SeedUserInput>(initial);
  // Interests and languages are typed as comma-separated text, so a trailing comma doesn't vanish while typing.
  const [interests, setInterests] = useState(initial.interests.join(", "));
  const [languages, setLanguages] = useState(initial.languages.join(", "));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof SeedUserInput>(k: K, value: SeedUserInput[K]) => setV((o) => ({ ...o, [k]: value }));
  const toggle = <T,>(arr: T[], x: T) => (arr.includes(x) ? arr.filter((y) => y !== x) : [...arr, x]);

  // A city from the file that isn't a known one (custom location) stays selectable so editing keeps it.
  const cityOptions = cities.includes(initial.city) || !initial.city ? cities : [initial.city, ...cities];

  const data: SeedUserInput = {
    ...v,
    name: v.name.trim(),
    origin: v.origin?.trim().toUpperCase() || null,
    job: v.job?.trim() || null,
    faith: v.faith?.trim() || null,
    bio: v.bio?.trim() || null,
    interests: list(interests),
    languages: list(languages),
    prompts: v.prompts.map((p) => ({ question: p.question.trim(), answer: p.answer.trim() })),
  };
  const problems = [
    !data.name && "Name is required.",
    data.name.length > 40 && "Name is up to 40 characters.",
    data.interested_in.length === 0 && "Pick who they're interested in.",
    !(Number.isInteger(data.age) && data.age >= 18 && data.age <= 99) && "Age must be 18 to 99.",
    data.origin && !/^[A-Z]{2}$/.test(data.origin) && "Originally from must be a 2-letter country code, e.g. KE.",
    (data.bio?.length ?? 0) > 500 && "Bio is up to 500 characters.",
    (data.job?.length ?? 0) > 80 && "Job is up to 80 characters.",
    data.interests.length > 10 && "Up to 10 interests.",
    data.languages.length > 10 && "Up to 10 languages.",
    data.prompts.some((p) => !p.question || !p.answer) && "Each prompt needs a question and an answer.",
    data.prompts.some((p) => p.answer.length > 300) && "Prompt answers are up to 300 characters.",
    !(Number.isInteger(data.unlock_price) && data.unlock_price >= 1 && data.unlock_price <= 50) && "Unlock price must be Ksh 1 to 50.",
    ...extraProblems,
  ].filter(Boolean) as string[];

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (problems.length) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="card stack">
        <h3>About</h3>
        <div className="form-grid">
          <label className="field"><span>First name</span>
            <input value={v.name} maxLength={40} onChange={(e) => set("name", e.target.value)} required />
          </label>
          <label className="field"><span>Age</span>
            <input type="number" min={18} max={99} value={Number.isNaN(v.age) ? "" : v.age} onChange={(e) => set("age", e.target.valueAsNumber)} required />
          </label>
          <label className="field"><span>Gender</span>
            <select value={v.gender} onChange={(e) => set("gender", e.target.value as Gender)}>
              {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </label>
          <fieldset className="field"><span>Interested in</span>
            <div className="row wrap">
              {GENDERS.map((g) => (
                <label key={g.value} className="row gap-sm">
                  <input type="checkbox" checked={v.interested_in.includes(g.value)} onChange={() => set("interested_in", toggle(v.interested_in, g.value))} />
                  {g.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field"><span>Looking for</span>
            <select value={v.intent} onChange={(e) => set("intent", e.target.value as Intent)}>
              {INTENTS.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
          </label>
          <label className="field"><span>Occupation</span>
            <input value={v.job ?? ""} maxLength={80} onChange={(e) => set("job", e.target.value)} placeholder="e.g. Nurse" />
          </label>
          <label className="field"><span>Faith</span>
            <input value={v.faith ?? ""} maxLength={40} onChange={(e) => set("faith", e.target.value)} placeholder="e.g. Christian" />
          </label>
          <label className="field"><span>Unlock price (Ksh)</span>
            <input type="number" min={1} max={50} value={Number.isNaN(v.unlock_price) ? "" : v.unlock_price} onChange={(e) => set("unlock_price", e.target.valueAsNumber)} />
          </label>
        </div>
        <label className="field"><span>Bio <span className="muted small">({(v.bio ?? "").trim().length}/500)</span></span>
          <textarea rows={4} value={v.bio ?? ""} onChange={(e) => set("bio", e.target.value)} />
        </label>
        <div className="form-grid">
          <label className="field"><span>Interests <span className="muted small">(comma separated, up to 10)</span></span>
            <input value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="Books, Travel, Art" />
          </label>
          <label className="field"><span>Languages <span className="muted small">(comma separated)</span></span>
            <input value={languages} onChange={(e) => setLanguages(e.target.value)} placeholder="English, Swahili" />
          </label>
        </div>
        <label className="row gap-sm"><input type="checkbox" checked={v.verified} onChange={(e) => set("verified", e.target.checked)} /> Show as verified</label>
      </div>

      <div className="card stack">
        <h3>Location</h3>
        <div className="form-grid">
          <label className="field"><span>Lives in</span>
            <select value={v.city} onChange={(e) => set("city", e.target.value)}>
              {cityOptions.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="field"><span>Originally from <span className="muted small">(country code)</span></span>
            <input value={v.origin ?? ""} maxLength={2} onChange={(e) => set("origin", e.target.value)} placeholder="KE" />
          </label>
        </div>
        <fieldset className="field"><span>Also looking in <span className="muted small">(up to 3)</span></span>
          <div className="row wrap">
            {cities.map((c) => (
              <label key={c} className="row gap-sm">
                <input type="checkbox" checked={v.looking_in.includes(c)} disabled={!v.looking_in.includes(c) && v.looking_in.length >= 3}
                  onChange={() => set("looking_in", toggle(v.looking_in, c))} />
                {c}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="card stack">
        <div className="row between">
          <h3>Prompts <span className="muted small">(up to 3)</span></h3>
          <button type="button" className="btn btn-sm" disabled={v.prompts.length >= 3}
            onClick={() => set("prompts", [...v.prompts, { question: "", answer: "" }])}>Add prompt</button>
        </div>
        {v.prompts.length === 0 && <div className="muted">No prompts.</div>}
        {v.prompts.map((p, i) => (
          <div key={i} className="row top">
            <div className="grow stack">
              <input value={p.question} maxLength={200} placeholder="Question, e.g. My perfect Sunday"
                onChange={(e) => set("prompts", v.prompts.map((q, j) => (j === i ? { ...q, question: e.target.value } : q)))} />
              <textarea rows={2} value={p.answer} maxLength={300} placeholder="Answer"
                onChange={(e) => set("prompts", v.prompts.map((q, j) => (j === i ? { ...q, answer: e.target.value } : q)))} />
            </div>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => set("prompts", v.prompts.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
      </div>

      {children}

      {problems.length > 0 && (
        <div className="error-box"><ul className="plain">{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>
      )}
      {error && <ErrorBox error={error} />}
      <div className="row end">
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy || problems.length > 0}>{busy ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  );
}
