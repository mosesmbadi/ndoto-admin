export function fmtDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function fmtMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100);
}

/** A tip amount as the app shows it: whole units (Ksh 500), or cents for US dollars ($20). */
export function fmtTip(units: number, currency: string): string {
  if (currency !== "USD") return `${currency === "KES" ? "Ksh" : currency} ${units.toLocaleString()}`;
  return `$${units % 100 === 0 ? units / 100 : (units / 100).toFixed(2)}`;
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

export const VERIFIED_LABEL = ["None", "Selfie", "ID"];
