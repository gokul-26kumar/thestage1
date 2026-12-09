# TheStage1 — Event Registration & Payment Management Platform (Version 1)

Version 1 platform for **thestage1.in** built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Supabase PostgreSQL + Auth (RLS)**, **PhonePe (Option B: Pay Later via API or Bulk Payment Links CSV)**, and **Cloudflare Workers + Turnstile**.

## Routes (Version 1 Scope)
- `/` -> Redirects to `/register`
- `/register` -> Public participant registration form + confirmation screen
- `/payment/status` -> Public payment status lookup (protected by signed link token or Registration ID + registered mobile)
- `/admin/login` -> Single-admin login
- `/admin/dashboard` -> 6 KPIs, recent registrations, audit log
- `/admin/participants` -> Search, filters, detail view, Excel-safe CSV export
- `/admin/payments` -> Payment attempts, PhonePe Bulk Payment Links CSV export, CSV reconciliation, manual verified override

## Environment Variables (`.env.local`)
Create `.env.local` for local development (or set as Cloudflare Workers secrets for production):

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000

# "memory" for local dev without Supabase, "supabase" for PostgreSQL + Auth
STORAGE_MODE=memory

# Supabase (required when STORAGE_MODE=supabase)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Single Administrator Account
ADMIN_EMAIL=admin@thestage1.in
# Used only when STORAGE_MODE=memory
DEV_ADMIN_PASSWORD=change-me-local-admin-password

# Random 32+ char secret for /payment/status links
STATUS_TOKEN_SECRET=replace-with-32-byte-random-secret

# Cloudflare Turnstile (optional in local dev)
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# PhonePe Mode: "api" (immediate checkout redirect), "mock" (local dev), or "bulk" (CSV fallback)
PHONEPE_MODE=mock
PHONEPE_ENV=SANDBOX

# Option 1 (Preferred — PhonePe PG v2 OAuth Standard Checkout):
PHONEPE_CLIENT_ID=
PHONEPE_CLIENT_SECRET=
PHONEPE_CLIENT_VERSION=1

# Option 2 (PhonePe PG v1 Salt Key):
PHONEPE_BASE_URL=https://api-preprod.phonepe.com/apis/pg-sandbox
PHONEPE_MERCHANT_ID=
PHONEPE_SALT_KEY=
PHONEPE_SALT_INDEX=1

# Webhook verification: hmac | basic | x_verify
PHONEPE_WEBHOOK_AUTH_MODE=hmac
PHONEPE_WEBHOOK_SECRET=
PHONEPE_WEBHOOK_KEY_ID=
PHONEPE_WEBHOOK_USERNAME=
PHONEPE_WEBHOOK_PASSWORD=
```

## Database Setup (Supabase)
1. Apply [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) in your Supabase SQL Editor (or via `supabase db push`).
2. Seed the single administrator account (disable public signups in Supabase Auth settings):
   ```bash
   ADMIN_INITIAL_PASSWORD="StrongUniquePassword123!" npm run seed:admin
   ```

## Local Development & Verification
```bash
npm install
npm run dev
```
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Unit tests: `npm test`
- Cloudflare Workers build: `npm run cf:build`

## PhonePe Integration Modes (Option B: Pay Later)
1. **Bulk Payment Links Fallback (`PHONEPE_MODE=bulk`)**:
   - Participants register at `/register` and receive a unique `registration_id` (`TS1-XXXXXX`) and `merchant_reference_id`.
   - Admin downloads pending rows from `/admin/payments` -> **Download Pending CSV** (or **Download & Mark Link Generated**).
   - Admin uploads the CSV in the PhonePe Business Bulk Payment Links dashboard and sends links.
   - Admin uploads PhonePe's reconciliation CSV in `/admin/payments` -> **Reconcile PhonePe Transactions** (requires `transaction_id` to mark `Paid`).
2. **PhonePe API Mode (`PHONEPE_MODE=api`)**:
   - Registration immediately generates a unique PhonePe link per participant and saves it on the confirmation & `/payment/status` pages.
   - `POST /api/webhooks/phonepe` verifies signatures (`hmac`, `basic`, or `x_verify`), deduplicates via `webhook_events.idempotency_key`, double-checks the PhonePe Status API, and updates the participant atomically.

## Backup & Recovery
- Enable Supabase automated daily backups + Point-in-Time Recovery (PITR) before launch.
- Keep regular admin CSV exports from `/admin/participants` in encrypted offline storage as secondary recovery snapshots.
