# Ndoto admin dashboard

Next.js 16 (App Router, TypeScript) console for Ndoto staff. Two roles:

* **Moderator**: overview, reports, flagged messages, photo review, verifications, users (warn, suspend up to 30 days, reinstate a suspension, remove photos, notes), unlocks (view).
* **Admin**: everything a moderator can do, plus ban, delete, verification/premium/unlock-price overrides, token adjustments, payments and refunds, unlock refunds, the token ledger and its health check, pending deletions, app settings, staff and roles, and the audit log.

Every action asks for a reason, which is sent to the API for the audit log.

## Run it

```bash
cd admin-dashboard
npm install
cp .env.example .env.local   # already done if .env.local exists
npm run dev                  # http://localhost:3001
```

Start the API too (`cd ../backend && mvn spring-boot:run`) so sign-in goes through the real Google flow. In Google Cloud, add `http://localhost:3001` (and the dashboard's real URL) to the Web client's **Authorized JavaScript origins**, and set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local`.

**Admin account:** on every startup the API gives the email in `ADMIN_EMAIL` (in `backend/.env`) an account and the `admin` role. Sign in here with the Google account for that email, or with email + password if `ADMIN_PASSWORD` is set (12+ characters, stored as a bcrypt hash; five wrong tries lock password sign-in for 15 minutes). Leave `ADMIN_EMAIL` empty to create no admin.

## Data

Every screen reads from and writes to the real API at `NEXT_PUBLIC_API_BASE`; there is no demo data. Screens whose
endpoints the backend doesn't have yet are hidden in the sidebar (the `LIVE` list in `src/components/Shell.tsx`);
[MISSING_ENDPOINTS.md](./MISSING_ENDPOINTS.md) lists what is still to build.

## Layout

```
src/
  app/
    login/                  email + password, or Google
    (console)/              signed-in area, guarded by GET /admin/me
      dashboard/            overview and queue counts
      reports/ [id]/        report queue and detail with chat context
      flagged-messages/     scam / contact-detail warnings
      photos/               photo moderation
      verifications/        selfie vs profile photo
      users/ [id]/          search, profile, actions, wallet, ledger, notes
      payments/ unlocks/ ledger/
      deletions/ settings/ staff/ audit/
  components/               Shell (sidebar filtered by role), shared UI, ActionDialog
  lib/
    api.ts                  fetch wrapper, token storage, refresh on 401
    admin.ts                every API call, with its endpoint documented
    permissions.ts          role -> permission map
    types.ts                response shapes (snake_case, like the API)
```

Tokens are kept in `localStorage`. For production, move them to httpOnly cookies set by a small Next.js route handler.
