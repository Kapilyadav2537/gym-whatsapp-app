# WhatsApp Revenue Automation Platform (Multi-Vertical SaaS)

A production-ready, zero-markup WhatsApp automation + Razorpay payment links + Owner Dashboard platform built for local recurring-revenue businesses across **6 ready-to-sell industry variants** from a single codebase.

## Industry Variants Included
- **`gym` — IronPulse:** Gyms & Fitness Centers
- **`coaching` — ScholarPing:** Coaching Classes & Tuition Centers
- **`studio` — RhythmDesk:** Yoga, Dance, Zumba & Martial Arts Studios
- **`pg_hostel` — StayCollect:** PGs, Hostels & Co-Living Spaces
- **`salon_spa` — GlowLoop:** Salons, Spas & Grooming Studios
- **`library_cowork` — SeatSync:** Study Libraries & Co-Working Spaces

See [docs/VARIANTS.md](docs/VARIANTS.md) for pricing, WhatsApp bot copy, and pre-validated Meta Utility templates.

## Key Features
- **Meta WhatsApp Cloud API (v21.0):** Interactive 3-button menu, plan selection list, instant Razorpay UPI payment links, automated due-date reminders, and HMAC signature verification.
- **Razorpay + Offline Cash Ledger:** Verified `payment_link.paid` webhooks with duplicate-payment protection **plus** 1-click Cash/Direct UPI recording with automatic expiry extension & WhatsApp receipts.
- **Dynamic Owner Dashboard (`/`):** KPI overview, follow-up queue, full CRUD for records & plans, live variant switcher, WhatsApp message logs, bulk reminders, CSV exports, and XSS-safe rendering with timing-safe PIN auth + rate limiting.
- **Public Customer Mini-Site (`/site.html`):** Auto-branded 1-page storefront showing active plans, pricing, operating hours, address, Google Maps link, and direct WhatsApp join buttons.
- **Dynamic Privacy Policy (`/privacy.html`):** Pulls business name & email automatically for Meta App Review.

## Quick Setup
1. **Database:** Run `supabase/schema.sql` (or `supabase/migrations/002_product_upgrade.sql` for existing v1 databases) and optionally a seed file from `supabase/seeds/`.
2. **Environment:** Copy `.env.example` to `.env` (or configure on Render) with your Supabase, Meta, Razorpay, `OWNER_PIN`, `CRON_SECRET`, and `BUSINESS_TYPE`.
3. **Run:** `npm install && npm start`
4. **Docs:**
   - [docs/VARIANTS.md](docs/VARIANTS.md) — All 6 variants, pricing & Meta templates
   - [docs/SALES_PLAYBOOK.md](docs/SALES_PLAYBOOK.md) — Pitch script, demo flow & objection handling
   - [docs/CLIENT_ONBOARDING.md](docs/CLIENT_ONBOARDING.md) — 30-minute client launch checklist
