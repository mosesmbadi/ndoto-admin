import type { Role } from "./types";

// Moderators handle trust and safety. Admins can do everything a moderator can, plus money,
// configuration and staff.
export type Permission =
  | "dashboard.view"
  | "reports.review"
  | "messages.review"
  | "photos.review"
  | "verifications.review"
  | "users.view"
  | "users.warn"
  | "users.suspend"
  | "users.ban"
  | "users.delete"
  | "users.edit_entitlements"
  | "wallet.view"
  | "wallet.adjust"
  | "payments.view"
  | "payments.refund"
  | "unlocks.view"
  | "unlocks.refund"
  | "deletions.manage"
  | "seed_users.manage"
  | "push.send"
  | "settings.edit"
  | "staff.manage"
  | "audit.view";

const MODERATOR: Permission[] = [
  "dashboard.view",
  "reports.review",
  "messages.review",
  "photos.review",
  "verifications.review",
  "users.view",
  "users.warn",
  "users.suspend",
  "unlocks.view",
];

const ADMIN: Permission[] = [
  ...MODERATOR,
  "users.ban",
  "users.delete",
  "users.edit_entitlements",
  "wallet.view",
  "wallet.adjust",
  "payments.view",
  "payments.refund",
  "unlocks.refund",
  "deletions.manage",
  "seed_users.manage",
  "push.send",
  "settings.edit",
  "staff.manage",
  "audit.view",
];

const BY_ROLE: Record<Role, Permission[]> = { admin: ADMIN, moderator: MODERATOR };

export function can(roles: Role[] | undefined, p: Permission): boolean {
  return !!roles?.some((r) => BY_ROLE[r]?.includes(p));
}
