# Hosting TheStage1 on Hostinger (Node.js Web App)

Your project is a full-stack **Next.js 16 (App Router)** application with API routes (`/api/registrations`, `/api/webhooks/phonepe`, `/api/admin/*`) and the **PhonePe Node.js SDK (`@phonepe-pg/pg-sdk-node`)**.

On **Hostinger**, deploy it using **Node.js Web Apps** (available on Hostinger Business / Cloud Web Hosting plans).

---

## Step 1 — Push Code to GitHub (or Prepare Clean ZIP)

### Option A: GitHub (Recommended)
Push the `Registeration` folder to a private GitHub repository. Make sure `.gitignore` excludes `node_modules/`, `.next/`, `.open-next/`, and `.env*` (it already does).

### Option B: ZIP Upload
If uploading a ZIP directly in Hostinger hPanel, **do NOT include** `node_modules/` or `.next/`. Zip only:
- `src/`
- `public/`
- `supabase/`
- `scripts/`
- `docs/`
- `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`

---

## Step 2 — Set Up Supabase Database (Required for Live Production)
1. Create a free/pro project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and execute the entire [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql) file.
   - This creates `participants` (with automatic expiry `2027-02-20`), `payment_attempts`, `webhook_events`, `admin_audit_logs`, RLS policies, and `purge_expired_participants()`.
3. In **Authentication -> Providers -> Email**, disable public signups so only your seeded admin can exist.
4. From your local machine (with Supabase URL & Service Role Key set), seed the single admin account:
   ```bash
   ADMIN_INITIAL_PASSWORD="YourStrongAdminPassword123!" npm run seed:admin
   ```

---

## Step 3 — Create the Node.js Web App in Hostinger hPanel
1. Log in to **Hostinger hPanel** → **Websites** → **Add Website** → choose **Node.js Web App** (or open **Advanced → Node.js** on your existing domain `thestage1.in`).
2. Connect your GitHub repository (or upload your clean project ZIP).
3. Configure the Hostinger build & runtime settings:
   - **Node.js Version**: `20.x` or `22.x` (required `>=20.0.0`)
   - **Build Command**: `npm run build` *(if Turbopack hits container memory limits on Hostinger, switch Build Command to `npm run build:webpack`)*
   - **Start Command**: `npm run start`
   - **Port**: Leave dynamic (Hostinger injects `process.env.PORT` automatically; `next start` reads it out of the box).

---

## Step 4 — Add Environment Variables in Hostinger
In Hostinger's **Environment Variables** panel for your Node.js app, add:

```env
NEXT_PUBLIC_APP_URL=https://thestage1.in

# Supabase (Required for production persistence & admin login)
STORAGE_MODE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Single Admin Account
ADMIN_EMAIL=admin@thestage1.in

# Random 32+ character secret (e.g. openssl rand -hex 32)
STATUS_TOKEN_SECRET=replace_with_random_64_hex_chars

# Cloudflare Turnstile Bot Protection
# Either add your Turnstile keys for thestage1.in, OR set TURNSTILE_BYPASS=true temporarily while testing on a staging URL
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
TURNSTILE_BYPASS=true

# PhonePe Payment Gateway (@phonepe-pg/pg-sdk-node)
# Use "mock" while testing UI, or "api" when live PhonePe credentials are ready
PHONEPE_MODE=mock
PHONEPE_ENV=SANDBOX
PHONEPE_CLIENT_ID=
PHONEPE_CLIENT_SECRET=
PHONEPE_CLIENT_VERSION=1

# Webhook verification (hmac | basic | x_verify)
PHONEPE_WEBHOOK_AUTH_MODE=hmac
PHONEPE_WEBHOOK_SECRET=
PHONEPE_WEBHOOK_KEY_ID=

# Optional secret for calling POST /api/admin/retention-purge via cron
CRON_SECRET=replace_with_random_cron_secret
```

---

## Step 5 — Domain SSL, PhonePe Webhook & Auto-Deletion Cron
1. **SSL**: Enable Force HTTPS / Free SSL for `thestage1.in` inside Hostinger hPanel.
2. **PhonePe Webhook URL**: Set your PhonePe Business Dashboard webhook URL to:
   `https://thestage1.in/api/webhooks/phonepe`
3. **Feb 20, 2027 Auto-Deletion**:
   - In Supabase, `0001_initial_schema.sql` schedules `pg_cron` (when enabled) AND the app automatically purges expired records after `2027-02-20T23:59:59+05:30`.
   - You can also configure a Hostinger Cron Job (or external cron) calling `POST https://thestage1.in/api/admin/retention-purge` with header `Authorization: Bearer <CRON_SECRET>`.

---

## Step 6 — Switch from Mock Checkout to Live PhonePe
Once your PhonePe credentials are added in Hostinger (`PHONEPE_MODE=api`, `PHONEPE_ENV=PRODUCTION`), tell me to switch the `/register` button from the mock confirmation modal to immediate PhonePe Checkout redirect!
