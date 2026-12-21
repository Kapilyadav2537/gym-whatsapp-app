# Client Onboarding Checklist (Under 30 Minutes)

Use this checklist for each new paying client deployment.

## 1. Accounts & Credentials
- [ ] Dedicated SIM / phone number for the client's WhatsApp Cloud API (never migrate their personal phone without confirming the mobile app disconnects).
- [ ] Supabase Free/Pro project (`ap-south-1` Mumbai recommended).
- [ ] Razorpay account KYC verified (switch to `rzp_live_...` keys).
- [ ] Meta Business Portfolio + System User token (expiry: `Never`) with `whatsapp_business_messaging` and `whatsapp_business_management`.

## 2. Database Setup
- [ ] Run `supabase/schema.sql` in Supabase SQL Editor.
- [ ] Run the matching variant seed file: `supabase/seeds/<variant>.sql` (e.g., `gym.sql`, `coaching.sql`, `pg_hostel.sql`).
- [ ] Existing v1 databases only: run `supabase/migrations/002_product_upgrade.sql` instead of re-running seeds.

## 3. Hosting & Environment Variables
- [ ] Deploy Node.js service (`npm install` / `npm start`, `PORT=3000`).
- [ ] Copy all keys from `.env.example` — **never** use default `OWNER_PIN=1234`.
- [ ] Generate strong secrets:
  ```bash
  openssl rand -hex 24 # CRON_SECRET
  openssl rand -hex 24 # RAZORPAY_WEBHOOK_SECRET
  openssl rand -hex 16 # WHATSAPP_VERIFY_TOKEN
  ```
- [ ] Set `BUSINESS_TYPE` and `BUSINESS_NAME` (or customize later in Dashboard → Settings).

## 4. Webhooks & Template
- [ ] Meta Webhook Callback URL: `https://<domain>/api/webhook/whatsapp` (subscribe `messages`).
- [ ] Subscribe app to client's WABA via `POST /{WABA}/subscribed_apps`.
- [ ] Set `META_APP_SECRET` in environment variables for HMAC signature verification.
- [ ] Submit the variant's Utility template from `docs/VARIANTS.md` and wait for **Approved**.
- [ ] Razorpay Webhook URL: `https://<domain>/api/webhook/razorpay` (event: `payment_link.paid`).
- [ ] Confirm public Privacy Policy is reachable at `https://<domain>/privacy.html`.

## 5. Scheduler & Go-Live Test
- [ ] Set `APP_BASE_URL` and `CRON_SECRET` in GitHub Repository Secrets for `.github/workflows/daily-reminders.yml`.
- [ ] Trigger `workflow_dispatch` manually once and confirm `200 OK`.
- [ ] Verify end-to-end: send `hi` on WhatsApp → choose plan → pay test link → verify Supabase `payments` row + expiry update + receipt message.
- [ ] Share the Owner Dashboard URL, PIN, and public Mini-Site (`/site.html`) with the client.
