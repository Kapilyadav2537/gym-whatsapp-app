# Gym WhatsApp Automation (Free-Tier Stack)

## Stack
- **Database:** Supabase (Free Tier PostgreSQL)
- **Backend & Owner UI:** Node.js + Express (host free on Render / Railway / Fly.io)
- **Messaging:** Meta WhatsApp Cloud API (Free service conversations; ~Rs.0.12-0.15 per reminder template)
- **Payments:** Razorpay Payment Links + Webhooks
- **Daily Cron:** GitHub Actions (Free)

## 5-Step Setup
1. **Supabase:** Create a free project, open **SQL Editor**, and run `supabase/schema.sql`.
2. **Razorpay:** Complete KYC, generate API keys, and add webhook `https://your-app.onrender.com/api/webhook/razorpay` for `payment_link.paid`.
3. **Meta WhatsApp Cloud API:** Create a Meta Business app, link a dedicated phone number, copy your Permanent Token + Phone Number ID, and submit a Utility template named `gym_due_reminder` with 4 variables (`{{1}}` Name, `{{2}}` Plan, `{{3}}` Expiry Date, `{{4}}` Payment Link).
4. **Deploy Backend:** Push this folder to GitHub, deploy to Render (Free Web Service), and paste all keys from `.env.example` into Environment Variables.
5. **GitHub Actions Cron:** Add `APP_BASE_URL` and `CRON_SECRET` to your GitHub repo **Settings → Secrets → Actions** so reminders run automatically every day at 9:00 AM IST.
