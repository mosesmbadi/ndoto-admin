# Backend work the admin dashboard needs

## Built (23 Nov 2026, `AdminModerationController`)

These now exist and the dashboard uses them:
`GET /admin/metrics`, `GET /admin/reports`, `GET /admin/reports/{id}`, `POST /admin/reports/{id}/resolve`,
`GET /admin/conversations/{id}/messages` (reported or flagged chats only, audited), `GET /admin/messages/flagged`,
`POST /admin/messages/{id}/review`, `GET /admin/users`, `GET /admin/users/{id}`, `GET /admin/users/{id}/reports`,
`GET /admin/users/{id}/ledger`, `POST /admin/users/{id}/warn|suspend|ban|reinstate|delete|notes`,
`DELETE /admin/users/{id}/photos/{index}`, `GET /admin/deletions`, `POST /admin/deletions/{userId}/restore|purge`,
`GET /admin/audit`. Every write needs a `reason` and lands in `admin_audit`. Ban, delete, deletions and audit are
admin-only.

Screens without an API yet (photo queue, verifications, payments, unlocks, ledger, settings, staff) are hidden in the
sidebar. Still to build from the list below: those, plus entitlements and wallet adjustments.

The Spring Boot API has **no admin endpoints yet** (the README lists "admin console" under *Not built yet*).
The dashboard already calls the paths below; their screens stay hidden until they exist.
Each call is also documented next to its function in `src/lib/admin.ts`.

## What already exists and is used

| Endpoint | Used for |
|---|---|
| `POST /auth/otp/request` | Staff sign-in, step 1 |
| `POST /auth/otp/verify` | Staff sign-in, step 2 (returns `access_token`, `refresh_token`) |
| `POST /auth/refresh` | Silent token refresh on 401 |
| `GET /admin/me` | Session check: `{ user_id, name, phone, roles[] }`, 403 for non-staff |
| `GET /health` | Not wired to a screen yet |

CORS already allows any origin (`WebConfig.addCorsMappings`), so the dashboard on port 3001 can call the API on 8080.

## Prerequisite: staff roles

Done:

1. **Table** `staff_roles (user_id, role)` with roles `admin` and `moderator` (`app.ndoto.admin.StaffRole`).
   `AdminBootstrap` gives the phone in `ADMIN_PHONE` (backend `.env`) an account and the `admin` role on every startup.
2. **JwtAuthFilter** loads the user's staff roles on each request and adds `ROLE_ADMIN` / `ROLE_MODERATOR`.
3. **SecurityConfig** restricts `/admin/settings|staff|audit|payments|ledger|deletions/**` to admins and the rest of `/admin/**` to staff.

Still to do: finer rules inside controllers (moderators may suspend up to 30 days but not ban, refund, adjust wallets or change entitlements).
4. **Audit log** table `admin_audit (id, actor_id, action, target_type, target_id, reason, meta json, created_at)`.
   Every `/admin/**` write appends a row. Reading a conversation from `/admin/conversations/{id}/messages` is also logged.
5. Every write takes a `reason` string in the body.

## Endpoints to add

Lists return `{ items, total, page, size }` and accept `page` (0-based) and `size`. JSON is snake_case like the rest of the API.

### Session
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/admin/metrics` | any staff | Counts for the overview: users, active 24h, signups per day (7), open queues, revenue per currency (30d), tokens sold, unlocks, premium active, users by city |

### Trust and safety (moderator and admin)
| Method | Path | Notes |
|---|---|---|
| GET | `/admin/reports?status=&reason=&q=` | Join reporter/reported names and reported user's status |
| GET | `/admin/reports/{id}` | |
| POST | `/admin/reports/{id}/resolve` | `{ action: dismiss\|warn\|suspend\|ban\|remove_photo, reason, suspend_days? }`. `Report.status` becomes `dismissed` or `actioned`; add `resolution`, `resolved_by`, `resolved_at` columns |
| GET | `/admin/conversations/{id}/messages` | Read-only, only for conversations attached to a report or a flagged message; audited |
| GET | `/admin/messages/flagged?status=pending\|cleared\|confirmed` | Messages where `Message.flagged = true` (set by `ScamDetector`); add a `review_status` column |
| POST | `/admin/messages/{id}/review` | `{ decision: clear\|confirm, reason, suspend_sender }`; confirm should raise the sender's `risk_score` |
| GET | `/admin/photos?status=pending` | Needs a photo review state. Today photos are a plain `List<String>` on `Profile`; promote to a `photos` entity with `status`, `uploaded_at`, `auto_flags` |
| POST | `/admin/photos/{id}/review` | `{ decision: approve\|reject, reason }`; reject removes it from the profile and notifies the user |
| GET | `/admin/verifications?status=pending` | `POST /me/verification/selfie` is a mock that sets `verified_level` at once; it needs to create a pending review row instead |
| POST | `/admin/verifications/{id}/review` | `{ decision, reason }`; approve sets `users.verified_level` |
| GET | `/admin/users?q=&status=&country=&verified=` | `q` matches name, phone, email or id |
| GET | `/admin/users/{id}` | Full profile (all fields regardless of visibility), wallet, counts of likes, matches, blocks, reports, staff notes |
| GET | `/admin/users/{id}/reports` | Reports by and against the user |
| POST | `/admin/users/{id}/warn` | `{ reason }`; in-app notice to the user |
| POST | `/admin/users/{id}/suspend` | `{ days, reason }`; status `suspended`, add `suspended_until` column, revoke refresh tokens, hide from discovery, block sending |
| POST | `/admin/users/{id}/reinstate` | `{ reason }` |
| DELETE | `/admin/users/{id}/photos/{index}` | `{ reason }` |
| POST | `/admin/users/{id}/notes` | `{ body }`; new `staff_notes` table |

### Admin only
| Method | Path | Notes |
|---|---|---|
| POST | `/admin/users/{id}/ban` | `{ reason }`; status `banned`, revoke tokens, add the phone to a ban list checked in `AuthService.requestOtp` |
| POST | `/admin/users/{id}/delete` | `{ reason }`; same as `DELETE /me` (30-day soft delete) |
| PATCH | `/admin/users/{id}/entitlements` | `{ verified_level?, premium_until? (null removes), unlock_price?, reason }` |
| GET | `/admin/users/{id}/ledger` | Ledger entries for `user:{id}:paid` and `user:{id}:promo` |
| POST | `/admin/users/{id}/wallet/adjust` | `{ bucket: paid\|promo, amount (+/-), reason }`, `Idempotency-Key` header. Posts a balanced `adjustment` txn against a new `system:adjustments` account through `WalletService` |
| GET | `/admin/ledger?account=&kind=` | All ledger entries, newest first |
| GET | `/admin/ledger/health` | Transactions whose legs don't sum to 0, and wallets whose balance differs from the ledger |
| GET | `/admin/payments?status=&provider=&q=` | All `PaymentIntent`s with user name |
| POST | `/admin/payments/{id}/refund` | `{ reason }`, `Idempotency-Key`. Provider refund (M-Pesa reversal / Paystack refund), status `refunded`, reverse the tokens in the ledger |
| POST | `/admin/payments/{id}/reconcile` | Re-query the provider for a stuck `pending` intent |
| GET | `/admin/unlocks?status=&q=` | Add an `answered` flag (did the target ever reply) |
| POST | `/admin/unlocks/{id}/refund` | `{ reason }`, `Idempotency-Key`. Return tokens to their source bucket, status `refunded` (the README lists the unanswered-unlock refund as not built) |
| GET | `/admin/deletions` | Users with status `deleting`: requested time and hard-delete date (+30 days) |
| POST | `/admin/deletions/{userId}/restore` | `{ reason }` |
| POST | `/admin/deletions/{userId}/purge` | `{ reason }`; hard delete now |
| GET | `/admin/settings` | Today these are static: `ndoto.tokens.*` and `ndoto.limits.*` in `application.yml`, minimums and pack sizes in `TokenPricing.java`. Move them to a `settings` table read at runtime |
| PUT | `/admin/settings` | `{ tokens, limits, pricing, features, reason }` |
| GET | `/admin/staff` | |
| POST | `/admin/staff` | `{ phone, roles[] }`; the phone must already have an account |
| PUT | `/admin/staff/{userId}` | `{ roles[] }` |
| DELETE | `/admin/staff/{userId}` | Can't remove yourself or the last admin |
| GET | `/admin/audit?action=&q=` | |

## Note on the spec

This list was built from the backend code and the README, because `spec.md` sits outside `D:\ndoto`.
Once a copy is in `D:\ndoto`, check its admin and moderation sections against this file.
