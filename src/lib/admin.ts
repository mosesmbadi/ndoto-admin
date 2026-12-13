// Every call the dashboard makes to the Spring Boot API. Calls marked NOT BUILT have no backend
// endpoint yet (see MISSING_ENDPOINTS.md); their screens are hidden in the sidebar until they exist.
import { request, newIdempotencyKey } from "./api";
import type {
  AdminUser, AdminUserDetail, AuditEntry, ChatMessage, FlaggedMessage, LedgerEntry, LedgerHealth, Metrics, Page,
  Payment, PendingDeletion, PhotoReview, Report, Role, Settings, StaffMe, StaffMember, TokenPair, Unlock,
  VerificationReview,
} from "./types";

export interface ListParams {
  page?: number;
  size?: number;
  q?: string;
  status?: string;
}

/* ---------------- Auth ---------------- */

export const auth = {
  /** POST /auth/password (seeded staff accounts). */
  password: (email: string, password: string) =>
    request<TokenPair>("/auth/password", { method: "POST", body: { email, password }, auth: false }),
  /** POST /auth/google with the ID token from Google Identity Services. */
  google: (idToken: string) =>
    request<TokenPair>("/auth/google", { method: "POST", body: { id_token: idToken }, auth: false }),
  /** GET /admin/me — who is signed in and which staff roles they hold (403 if not staff). */
  me: (): Promise<StaffMe> => request<StaffMe>("/admin/me"),
  /** GET /health */
  health: () => request<{ status: string }>("/health", { auth: false }),
};

/* ---------------- Overview ---------------- */

export const metrics = {
  /** GET /admin/metrics */
  get: (): Promise<Metrics> => request<Metrics>("/admin/metrics"),
};

/* ---------------- Reports (moderator) ---------------- */

export type ReportAction = "dismiss" | "warn" | "suspend" | "ban" | "remove_photo";

export const reports = {
  /** GET /admin/reports?status=&reason=&q=&page=&size= */
  list: (p: ListParams & { reason?: string }): Promise<Page<Report>> =>
    request("/admin/reports", { query: { ...p } }),
  /** GET /admin/reports/{id} */
  get: (id: string): Promise<Report> =>
    request(`/admin/reports/${id}`),
  /** POST /admin/reports/{id}/resolve {action, reason, suspend_days?} */
  resolve: (id: string, action: ReportAction, reason: string, suspendDays?: number): Promise<Report> =>
    request(`/admin/reports/${id}/resolve`, { method: "POST", body: { action, reason, suspend_days: suspendDays } }),
};

/* ---------------- Conversations (moderator, read-only context) ---------------- */

export const conversations = {
  /** GET /admin/conversations/{id}/messages — only reachable from a report or a flagged message, and audited. */
  messages: (id: string): Promise<ChatMessage[]> =>
    request(`/admin/conversations/${id}/messages`),
};

/* ---------------- Flagged messages (scam detector) ---------------- */

export const flagged = {
  /** GET /admin/messages/flagged?status=pending|cleared|confirmed */
  list: (p: ListParams): Promise<Page<FlaggedMessage>> =>
    request("/admin/messages/flagged", { query: { ...p } }),
  /** POST /admin/messages/{id}/review {decision: clear|confirm, reason} — confirm can also suspend the sender. */
  review: (id: string, decision: "clear" | "confirm", reason: string, suspendSender: boolean): Promise<void> =>
    request(`/admin/messages/${id}/review`, { method: "POST", body: { decision, reason, suspend_sender: suspendSender } }),
};

/* ---------------- Photo moderation ---------------- */

export const photos = {
  /** NOT BUILT: GET /admin/photos?status=pending */
  list: (p: ListParams): Promise<Page<PhotoReview>> =>
    request("/admin/photos", { query: { ...p } }),
  /** NOT BUILT: POST /admin/photos/{id}/review {decision: approve|reject, reason} — reject removes it from the profile. */
  review: (id: string, decision: "approve" | "reject", reason?: string): Promise<void> =>
    request(`/admin/photos/${id}/review`, { method: "POST", body: { decision, reason } }),
};

/* ---------------- Verification ---------------- */

export const verifications = {
  /** NOT BUILT: GET /admin/verifications?status=pending */
  list: (p: ListParams): Promise<Page<VerificationReview>> =>
    request("/admin/verifications", { query: { ...p } }),
  /** NOT BUILT: POST /admin/verifications/{id}/review {decision, reason} — approve sets users.verified_level. */
  review: (id: string, decision: "approve" | "reject", reason?: string): Promise<void> =>
    request(`/admin/verifications/${id}/review`, { method: "POST", body: { decision, reason } }),
};

/* ---------------- Users ---------------- */

export const users = {
  /** GET /admin/users?q=&status=&country=&verified=&page=&size= (q matches name, phone, email, id) */
  list: (p: ListParams & { country?: string; verified?: string }): Promise<Page<AdminUser>> =>
    request("/admin/users", { query: { ...p } }),
  /** GET /admin/users/{id} — full profile including hidden fields, wallet and counters. */
  get: (id: string): Promise<AdminUserDetail> => request(`/admin/users/${id}`),
  /** POST /admin/users/{id}/warn {reason} — sends the user an in-app warning. */
  warn: (id: string, reason: string): Promise<void> =>
    request(`/admin/users/${id}/warn`, { method: "POST", body: { reason } }),
  /** POST /admin/users/{id}/suspend {days, reason} — revokes refresh tokens, hides from discovery. */
  suspend: (id: string, days: number, reason: string): Promise<void> =>
    request(`/admin/users/${id}/suspend`, { method: "POST", body: { days, reason } }),
  /** POST /admin/users/{id}/ban {reason} — permanent; also blocks the phone number from re-registering. */
  ban: (id: string, reason: string): Promise<void> =>
    request(`/admin/users/${id}/ban`, { method: "POST", body: { reason } }),
  /** POST /admin/users/{id}/reinstate {reason} — lifts a suspension or ban. */
  reinstate: (id: string, reason: string): Promise<void> =>
    request(`/admin/users/${id}/reinstate`, { method: "POST", body: { reason } }),
  /** POST /admin/users/{id}/delete {reason} — same as DELETE /me: 30-day soft delete. */
  remove: (id: string, reason: string): Promise<void> =>
    request(`/admin/users/${id}/delete`, { method: "POST", body: { reason } }),
  /** NOT BUILT: PATCH /admin/users/{id}/entitlements {verified_level?, premium_until?, unlock_price?, reason} */
  entitlements: (id: string, patch: { verified_level?: number; premium_until?: string | null; unlock_price?: number }, reason: string): Promise<void> =>
    request(`/admin/users/${id}/entitlements`, { method: "PATCH", body: { ...patch, reason } }),
  /** DELETE /admin/users/{id}/photos/{index} {reason} */
  removePhoto: (id: string, index: number, reason: string): Promise<void> =>
    request(`/admin/users/${id}/photos/${index}`, { method: "DELETE", body: { reason } }),
  /** POST /admin/users/{id}/notes {body} — internal staff notes, never shown to the user. */
  addNote: (id: string, body: string): Promise<void> =>
    request(`/admin/users/${id}/notes`, { method: "POST", body: { body } }),
  /** GET /admin/users/{id}/reports — reports made against the user. */
  reports: (id: string): Promise<Report[]> =>
    request(`/admin/users/${id}/reports`),
};

/* ---------------- Wallet and ledger (admin) ---------------- */

export const wallet = {
  /** GET /admin/users/{id}/ledger */
  ledger: (userId: string): Promise<LedgerEntry[]> =>
    request(`/admin/users/${userId}/ledger`),
  /** NOT BUILT: POST /admin/users/{id}/wallet/adjust {bucket: paid|promo, amount (+/-), reason} with Idempotency-Key.
   *  Posts a balanced 'adjustment' transaction against system:adjustments. */
  adjust: (userId: string, bucket: "paid" | "promo", amount: number, reason: string): Promise<void> =>
    request(`/admin/users/${userId}/wallet/adjust`, { method: "POST", body: { bucket, amount, reason }, idempotencyKey: newIdempotencyKey() }),
  /** NOT BUILT: GET /admin/ledger?account=&kind=&txn_id=&page= */
  entries: (p: ListParams & { account?: string; kind?: string }): Promise<Page<LedgerEntry>> =>
    request("/admin/ledger", { query: { ...p } }),
  /** NOT BUILT: GET /admin/ledger/health — txns whose legs don't sum to 0, wallets that don't match the ledger. */
  health: (): Promise<LedgerHealth> =>
    request("/admin/ledger/health"),
};

/* ---------------- Payments (admin) ---------------- */

export const payments = {
  /** NOT BUILT: GET /admin/payments?status=&provider=&q=&page= */
  list: (p: ListParams & { provider?: string }): Promise<Page<Payment>> =>
    request("/admin/payments", { query: { ...p } }),
  /** NOT BUILT: POST /admin/payments/{id}/refund {reason} — reverses the purchase in the ledger (claws back tokens). */
  refund: (id: string, reason: string): Promise<void> =>
    request(`/admin/payments/${id}/refund`, { method: "POST", body: { reason }, idempotencyKey: newIdempotencyKey() }),
  /** NOT BUILT: POST /admin/payments/{id}/reconcile — re-queries the provider (Daraja STK query / Paystack verify). */
  reconcile: (id: string): Promise<Payment> =>
    request(`/admin/payments/${id}/reconcile`, { method: "POST" }),
};

/* ---------------- Unlocks ---------------- */

export const unlocks = {
  /** NOT BUILT: GET /admin/unlocks?status=&q=&page= */
  list: (p: ListParams): Promise<Page<Unlock>> =>
    request("/admin/unlocks", { query: { ...p } }),
  /** NOT BUILT: POST /admin/unlocks/{id}/refund {reason} — returns tokens to the bucket they came from, status=refunded. */
  refund: (id: string, reason: string): Promise<void> =>
    request(`/admin/unlocks/${id}/refund`, { method: "POST", body: { reason }, idempotencyKey: newIdempotencyKey() }),
};

/* ---------------- Deletions (admin) ---------------- */

export const deletions = {
  /** GET /admin/deletions — accounts in the 30-day window. */
  list: (): Promise<PendingDeletion[]> => request("/admin/deletions"),
  /** POST /admin/deletions/{userId}/restore {reason} */
  restore: (userId: string, reason: string): Promise<void> =>
    request(`/admin/deletions/${userId}/restore`, { method: "POST", body: { reason } }),
  /** POST /admin/deletions/{userId}/purge {reason} — hard delete now instead of waiting 30 days. */
  purge: (userId: string, reason: string): Promise<void> =>
    request(`/admin/deletions/${userId}/purge`, { method: "POST", body: { reason } }),
};

/* ---------------- Settings (admin) ---------------- */

export const settings = {
  /** NOT BUILT: GET /admin/settings — today these live in application.yml (ndoto.tokens, ndoto.limits) and TokenPricing.java. */
  get: (): Promise<Settings> => request("/admin/settings"),
  /** NOT BUILT: PUT /admin/settings */
  save: (s: Settings, reason: string): Promise<Settings> =>
    request("/admin/settings", { method: "PUT", body: { ...s, reason } }),
};

/* ---------------- Staff (admin) ---------------- */

export const staff = {
  /** NOT BUILT: GET /admin/staff */
  list: (): Promise<StaffMember[]> => request("/admin/staff"),
  /** NOT BUILT: POST /admin/staff {phone, roles} — the phone must belong to an existing account. */
  add: (phone: string, roles: Role[]): Promise<void> =>
    request("/admin/staff", { method: "POST", body: { phone, roles } }),
  /** NOT BUILT: PUT /admin/staff/{userId} {roles} */
  setRoles: (userId: string, roles: Role[]): Promise<void> =>
    request(`/admin/staff/${userId}`, { method: "PUT", body: { roles } }),
  /** NOT BUILT: DELETE /admin/staff/{userId} */
  remove: (userId: string): Promise<void> =>
    request(`/admin/staff/${userId}`, { method: "DELETE" }),
};

/* ---------------- Audit log (admin) ---------------- */

export const audit = {
  /** GET /admin/audit?actor=&action=&target_id=&page= */
  list: (p: ListParams & { action?: string }): Promise<Page<AuditEntry>> =>
    request("/admin/audit", { query: { ...p } }),
};

/* ---------------- Seed users ---------------- */

export interface SeedUser {
  user_id: string;
  key: string;
  name: string | null;
  gender: string | null;
  age: number | null;
  city: string | null;
  photo: string | null;
  status: string;
  unlock_price: number | null;
  unlock_currency: string | null; // KES, or USD (in cents) for seed users living abroad
  email: string | null; // how moderators sign in as them on a phone
  has_password: boolean;
  resident_country: string | null;
}

/** Imports only people from the file who are not loaded yet; it never changes or deletes anyone. */
export interface SeedSyncResult {
  created: number;
  skipped: number;
  total: number;
}

export type Gender = "woman" | "man" | "nonbinary";
export type Intent = "marriage" | "long_term" | "short_term" | "friendship" | "open";

/** What the add and edit forms send. Photos are sent separately. */
export interface SeedUserInput {
  name: string;
  gender: Gender;
  interested_in: Gender[];
  age: number;
  city: string;
  origin: string | null;
  intent: Intent;
  job: string | null;
  faith: string | null;
  bio: string | null;
  interests: string[];
  languages: string[];
  prompts: { question: string; answer: string }[];
  looking_in: string[];
  verified: boolean;
  unlock_price: number;
}

export interface SeedUserDetail extends SeedUserInput {
  user_id: string;
  key: string;
  status: string;
  country: string | null;
  photos: { index: number; url: string }[];
}

export const seedUsers = {
  /** GET /admin/seed-users: also the cities a seed user can live or look in. */
  list: (): Promise<{ items: SeedUser[]; total: number; file_configured: boolean; cities: string[] }> =>
    request("/admin/seed-users"),
  /** GET /admin/seed-users/{id} */
  get: (id: string): Promise<SeedUserDetail> => request(`/admin/seed-users/${id}`),
  /** POST /admin/seed-users (multipart: "data" JSON + 1 to 9 "photos"). */
  create: (data: SeedUserInput, photos: Blob[]): Promise<SeedUserDetail> => {
    const form = new FormData();
    form.append("data", new Blob([JSON.stringify(data)], { type: "application/json" }));
    photos.forEach((p, i) => form.append("photos", p, `photo-${i + 1}.jpg`));
    return request("/admin/seed-users", { method: "POST", form });
  },
  /** PUT /admin/seed-users/{id}: replaces the details (not photos). */
  update: (id: string, data: SeedUserInput): Promise<SeedUserDetail> =>
    request(`/admin/seed-users/${id}`, { method: "PUT", body: data }),
  /** DELETE /admin/seed-users/{id}: deletes one seed user with their likes, chats and photos. */
  remove: (id: string): Promise<{ deleted: number }> => request(`/admin/seed-users/${id}`, { method: "DELETE" }),
  /** POST /admin/seed-users/{id}/photos (multipart "file"). */
  addPhoto: (id: string, photo: Blob): Promise<SeedUserDetail> => {
    const form = new FormData();
    form.append("file", photo, "photo.jpg");
    return request(`/admin/seed-users/${id}/photos`, { method: "POST", form });
  },
  /** DELETE /admin/seed-users/{id}/photos/{index}: the last photo can't be removed. */
  removePhoto: (id: string, index: number): Promise<SeedUserDetail> =>
    request(`/admin/seed-users/${id}/photos/${index}`, { method: "DELETE" }),
  /** PUT /admin/seed-users/{id}/photos/order {order}: current indexes in their new order; the first is the preview. */
  reorderPhotos: (id: string, order: number[]): Promise<SeedUserDetail> =>
    request(`/admin/seed-users/${id}/photos/order`, { method: "PUT", body: { order } }),
  /** PATCH /admin/seed-users/{id}/unlock-price {unlock_price, reason?}: Ksh 1 to 50. */
  setUnlockPrice: (id: string, unlockPrice: number, reason?: string): Promise<{ user_id: string; unlock_price: number }> =>
    request(`/admin/seed-users/${id}/unlock-price`, { method: "PATCH", body: { unlock_price: unlockPrice, reason: reason || undefined } }),
  /** PATCH /admin/seed-users/{id}/account {email?, password?, resident_country?}: fields left out are kept; a blank email removes the sign-in. */
  setAccount: (id: string, body: { email?: string; password?: string; resident_country?: string }): Promise<unknown> =>
    request(`/admin/seed-users/${id}/account`, { method: "PATCH", body }),
  /** POST /admin/seed-users/sync: imports people from SEED_USERS_FILE who are not loaded yet. */
  sync: (): Promise<SeedSyncResult> =>
    request("/admin/seed-users/sync", { method: "POST" }),
  /** DELETE /admin/seed-users: deletes every seed user. */
  deleteAll: (): Promise<{ deleted: number }> =>
    request("/admin/seed-users", { method: "DELETE" }),
};

export interface SeedPerson {
  id: string;
  name: string;
  photo: string | null;
}

export interface SeedChat {
  id: string;
  status: "open" | "closed";
  seed: SeedPerson;
  member: SeedPerson;
  last_message: string | null;
  last_message_at: string;
  last_from_seed: boolean;
  unread: number;
}

export interface SeedTip {
  id: string;
  amount: number; // whole units, or cents for USD
  fee: number;
  net: number;
  currency: string;
  note?: string;
  status: "requested" | "paying" | "sent" | "declined" | "cancelled";
  is_request: boolean;
  can_cancel: boolean; // the seed user's own open request
  created_at: string;
  sent_at?: string;
}

export interface TipConfig {
  available: boolean;
  method: "wallet" | "card" | null;
  currency: string;
  symbol: string;
  min: number;
  max: number;
  fee_percent: number;
}

export interface SeedChatMessage {
  id: string;
  sender_id: string;
  mine: boolean; // sent by the seed user
  kind: "text" | "tip" | "tip_request";
  body: string | null;
  tip?: SeedTip;
  warning?: string;
  created_at: string;
  status: "sent" | "delivered" | "read";
}

export interface SeedThread {
  id: string;
  status: "open" | "closed";
  seed: SeedPerson;
  other: { id: string; first_name: string | null; photo: string | null; online: boolean };
  can_send: boolean;
  awaiting_reply: boolean;
  messages: SeedChatMessage[];
}

export const seedInbox = {
  /** GET /admin/seed-users/inbox?waiting= — chats members opened with seed users; waiting=true: last message is the member's. */
  list: (p: { waiting?: boolean; page?: number }): Promise<Page<SeedChat>> =>
    request("/admin/seed-users/inbox", { query: { waiting: p.waiting ? "true" : undefined, page: p.page } }),
  /** GET /admin/seed-users/inbox/{id} — the latest 50 messages, as the seed user sees them. */
  thread: (id: string): Promise<SeedThread> => request(`/admin/seed-users/inbox/${id}`),
  /** POST /admin/seed-users/inbox/{id}/read — the member sees a read receipt. */
  markRead: (id: string): Promise<{ read: boolean }> =>
    request(`/admin/seed-users/inbox/${id}/read`, { method: "POST" }),
  /** POST /admin/seed-users/inbox/{id}/messages {body} — sent as the seed user; audited. */
  reply: (id: string, body: string): Promise<SeedChatMessage> =>
    request(`/admin/seed-users/inbox/${id}/messages`, { method: "POST", body: { body } }),
  /** GET /admin/seed-users/inbox/{id}/tips/config — the seed user's tip limits and currency. */
  tipConfig: (id: string): Promise<TipConfig> => request(`/admin/seed-users/inbox/${id}/tips/config`),
  /** POST /admin/seed-users/inbox/{id}/tip-requests {amount, note?} — asks the member for a tip as the seed user; audited. */
  requestTip: (id: string, amount: number, note: string | undefined, idempotencyKey: string): Promise<SeedTip> =>
    request(`/admin/seed-users/inbox/${id}/tip-requests`, { method: "POST", body: { amount, note }, idempotencyKey }),
  /** POST /admin/seed-users/inbox/{id}/tips/{tipId}/cancel — withdraws the seed user's open request; audited. */
  cancelTip: (id: string, tipId: string): Promise<SeedTip> =>
    request(`/admin/seed-users/inbox/${id}/tips/${tipId}/cancel`, { method: "POST" }),
};

export interface SeedLike {
  user_id: string;
  name: string | null;
  age: number | null;
  city: string | null;
  photo: string | null;
  status: string;
  liked_at: string;
  liked_back: boolean;
  can_like_back: boolean;
}

export const seedLikes = {
  /** GET /admin/seed-users/{id}/likes — everyone who likes this seed user, newest first. */
  list: (seedId: string): Promise<{ items: SeedLike[]; total: number }> =>
    request(`/admin/seed-users/${seedId}/likes`),
  /** POST /admin/seed-users/{id}/likes/{memberId} — likes them back as the seed user (a match); audited. */
  likeBack: (seedId: string, memberId: string): Promise<{ user_id: string; liked_back: boolean }> =>
    request(`/admin/seed-users/${seedId}/likes/${memberId}`, { method: "POST" }),
};

/* ---------------- Push announcements (admin) ---------------- */

/** Who an announcement goes to. Leave every field out for everyone; with user_id the other filters are ignored. */
export interface PushAudienceFilter {
  country?: string; // 2-letter code, e.g. KE
  city?: string;
  gender?: Gender;
  user_id?: string;
}

export interface PushAudience {
  /** Members it would reach: active, not seed users, with a phone registered and announcements switched on. */
  recipients: number;
  limits: { title: number; body: number };
  countries: { value: string; members: number }[];
  cities: { value: string; members: number }[];
}

export interface PushBroadcast {
  id: string;
  title: string;
  body: string;
  audience: string; // in words, e.g. "Women in Nairobi, KE"
  recipients: number;
  sent_by: string;
  created_at: string;
  /** Live outbox counts. Missing once the outbox rows are cleaned up, 14 days after sending. */
  delivery?: { waiting: number; sent: number; skipped: number; failed: number };
}

export const pushes = {
  /** GET /admin/push/audience?country=&city=&gender=&user_id= */
  audience: (f: PushAudienceFilter): Promise<PushAudience> =>
    request("/admin/push/audience", { query: { ...f } }),
  /** POST /admin/push {title, body, ...filter, reason?} with Idempotency-Key, so a retry can't send twice. Audited. */
  send: (title: string, body: string, f: PushAudienceFilter, reason: string, idempotencyKey: string): Promise<PushBroadcast> =>
    request("/admin/push", { method: "POST", body: { title, body, ...f, reason: reason || undefined }, idempotencyKey }),
  /** GET /admin/push?page=&size= — announcements sent, newest first. */
  list: (p: ListParams): Promise<Page<PushBroadcast>> =>
    request("/admin/push", { query: { ...p } }),
};
