// Shapes the dashboard expects from the API. The backend serialises with SNAKE_CASE (application.yml),
// so every field here is snake_case too.

export type Role = "admin" | "moderator";
export type UserStatus = "active" | "paused" | "suspended" | "banned" | "deleting";
export type ReportReason = "fake_profile" | "scam" | "harassment" | "nudity" | "underage" | "violence" | "other";
export type ReportStatus = "open" | "actioned" | "dismissed";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type PaymentStatus = "created" | "pending" | "succeeded" | "failed" | "expired" | "refunded";
export type PaymentProvider = "mpesa" | "paystack" | "card" | "apple" | "google";
export type UnlockStatus = "active" | "refunded" | "revoked";
export type LedgerKind = "purchase" | "unlock" | "refund" | "promo_grant" | "promo_expiry" | "adjustment";

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
}

export interface StaffMe {
  user_id: string;
  name: string;
  phone: string;
  roles: Role[];
}

export interface AdminUser {
  id: string;
  phone: string;
  email?: string;
  country_code: string;
  first_name?: string;
  gender?: string;
  age?: number;
  city?: string;
  status: UserStatus;
  suspended_until?: string;
  verified_level: number; // 0 none, 1 selfie, 2 ID
  premium_until?: string;
  risk_score: number;
  photo_url?: string;
  reports_against: number;
  likes_received: number; // likes only, passes not counted
  likes_sent: number;
  // "Match" in the app is a paid unlock: people this user matched with, and people who matched with them.
  matches_made: number;
  matches_received: number;
  created_at: string;
  last_active_at?: string;
  deleted_at?: string;
}

export interface StaffNote {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface Wallet {
  balance_paid: number;
  balance_promo: number;
}

export interface AdminUserDetail extends AdminUser {
  seed?: boolean; // a seed (demo) user, not a real person
  bio?: string;
  intent?: string;
  origin_country?: string;
  unlock_price: number;
  interests: string[];
  photos: string[];
  wallet: Wallet;
  blocks_made: number;
  blocks_received: number;
  matches: number;
  notes: StaffNote[];
}

export interface Report {
  id: string;
  reporter_id: string;
  reporter_name: string;
  reported_id: string;
  reported_name: string;
  reported_status: UserStatus;
  reason: ReportReason;
  details?: string;
  conversation_id?: string;
  status: ReportStatus;
  resolution?: string;
  resolved_by?: string;
  resolved_at?: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  kind: "text" | "image" | "system";
  body?: string;
  media_url?: string;
  flagged: boolean;
  warning?: string;
  created_at: string;
}

export interface FlaggedMessage extends ChatMessage {
  conversation_id: string;
  recipient_id: string;
  recipient_name: string;
  review_status: "pending" | "cleared" | "confirmed";
}

export interface PhotoReview {
  id: string;
  user_id: string;
  user_name: string;
  index: number;
  url: string;
  uploaded_at: string;
  status: ReviewStatus;
  auto_flags?: string[];
}

export interface VerificationReview {
  id: string;
  user_id: string;
  user_name: string;
  selfie_url: string;
  profile_photo_url: string;
  level_requested: 1 | 2;
  submitted_at: string;
  status: ReviewStatus;
}

export interface Payment {
  id: string;
  user_id: string;
  user_name: string;
  pack_id: string;
  tokens: number;
  amount_minor: number;
  currency: string;
  provider: PaymentProvider;
  provider_ref?: string;
  msisdn?: string;
  status: PaymentStatus;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface LedgerEntry {
  id: number;
  txn_id: string;
  account: string;
  amount: number;
  kind: LedgerKind;
  ref_type?: string;
  ref_id?: string;
  memo?: string;
  created_at: string;
}

export interface LedgerHealth {
  unbalanced_txns: string[];
  wallet_mismatches: { user_id: string; wallet_total: number; ledger_total: number }[];
  checked_at: string;
}

export interface Unlock {
  id: string;
  unlocker_id: string;
  unlocker_name: string;
  target_id: string;
  target_name: string;
  tokens_spent: number;
  token_source: "promo" | "paid" | "mixed" | "premium";
  status: UnlockStatus;
  answered: boolean;
  created_at: string;
}

export interface PendingDeletion {
  user_id: string;
  name: string;
  phone: string;
  requested_at: string;
  hard_delete_at: string;
}

export interface Settings {
  tokens: { signup_bonus: number; default_unlock_price: number; min_unlock_price: number; max_unlock_price: number };
  limits: { likes_per_day: number; unlocks_per_day: number; messages_before_reply: number };
  pricing: { mpesa_min_kes: number; usd_min: number; tokens_per_usd_2: number; premium_usd_monthly: number };
  features: { guest_deck: boolean; diaspora_bridge: boolean; scam_warnings: boolean };
}

export interface StaffMember {
  user_id: string;
  name: string;
  phone: string;
  roles: Role[];
  added_at: string;
  last_active_at?: string;
}

export interface AuditEntry {
  id: string;
  actor_id: string;
  actor_name: string;
  action: string;
  target_type: string;
  target_id: string;
  reason?: string;
  created_at: string;
}

export interface Metrics {
  users_total: number;
  users_active_24h: number;
  signups_7d: number[];
  open_reports: number;
  pending_photos: number;
  pending_verifications: number;
  flagged_messages: number;
  revenue_30d: { currency: string; amount_minor: number }[];
  tokens_sold_30d: number;
  unlocks_30d: number;
  premium_active: number;
  by_city: { city: string; users: number }[];
  /** Absent until the backend with tip stats is deployed. */
  tips_30d?: TipStats;
}

/** Tips over the last 30 days. Request counts are by outcome; "open" requests are still waiting to be paid. */
export interface TipStats {
  requests_total: number;
  requests_open: number;
  requests_paid: number;
  requests_declined: number;
  requests_cancelled: number;
  requests_by_seed: number;
  direct_sent: number;
  /** Paid tips only. amount and fee are whole Ksh, or cents for USD. */
  volume: { currency: string; tips: number; amount: number; fee: number }[];
}
