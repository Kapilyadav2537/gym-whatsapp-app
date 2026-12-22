# Client Delivery Process (Demo → Onboarding Meeting → Handover)

A repeatable 3-stage process to sell, onboard, and deliver the WhatsApp Revenue Automation platform for any of the 6 variants (`gym`, `coaching`, `studio`, `pg_hostel`, `salon_spa`, `library_cowork`).

---

## Stage 1: Show the Demo (Sandbox / Test Mode)

**Goal:** Prove the value in 2 minutes and earn the onboarding meeting — *not* to show every feature or pretend the demo is already in Live Mode.

### Pre-Demo Prep (1 Minute Before Walking In)
- Ping `https://<your-app>.onrender.com/api/health` so Render wakes up before you speak.
- Open the Owner Dashboard → **Settings & Variants** → switch to the prospect's exact variant (e.g., `StayCollect` for PG, `ScholarPing` for Coaching, `IronPulse` for Gym).
- Make sure your own phone is verified in Meta's sandbox test recipient list (max 5 numbers in Test Mode).

### What to Show (60–90 Seconds)
1. **The Customer Experience (WhatsApp):**
   - Send `hi` from your phone to the demo number.
   - Tap **Choose / Switch Plan** → select a plan → show the instant Razorpay payment link.
2. **The Automated Reminder:**
   - Open the Owner Dashboard → tap **Notify** on a test member → show the approved reminder template landing on your phone with the payment link.
3. **The Owner Dashboard:**
   - Show **Overview** (Active count, Collected This Month, Expiring in 7 Days, Online vs Cash bar).
   - Show **Pay → Cash / Direct UPI** (proves offline cash payments still get logged and send a WhatsApp receipt).
4. **The Bonus Mini-Site (`/site.html`):**
   - Open `https://<your-app>.onrender.com/site.html` and say: *"This 1-page pricing, timings & WhatsApp site comes included with setup."*

### Be Honest About Demo Limitations
If the owner asks to test on *their* phone or pay real money during the demo:
> *"This demo runs in Meta's sandbox & Razorpay Test Mode, which only allows 5 pre-verified numbers and test payments. Once we connect your dedicated business number and Razorpay KYC in the onboarding call, every customer can use it live with real UPI payouts straight to your bank."*

### Best Walk-In Window & Close
- Visit independent businesses between **12:00 PM – 4:00 PM** (off-peak hours).
- Close with one clear question:
  > *"Want me to set this up on your own WhatsApp number and Razorpay account? We just need one 30-minute onboarding sitting."*

---

## Stage 2: Collect Requirements & Fix the Onboarding Meeting

**Goal:** Get every detail ready *before* the meeting so the setup finishes in one sitting instead of dragging across days.

### Client Intake Checklist (Copy & Send on WhatsApp)

```text
Hi [Owner Name], great speaking with you! To set up your automated WhatsApp + UPI renewal system for [Business Name], please share these before our setup meeting:

1) Business Info (for WhatsApp & your Mini-Site)
- Exact Business Name:
- Public Phone Number:
- Support Email:
- Full Address + Google Maps link:
- Operating Hours:

2) Plans / Packages (up to 10 active)
For each plan, share: Name, Duration (days), Price (₹), and 1-line perks.
Example: Monthly Basic | 30 days | ₹1,499 | Gym floor + Locker

3) Existing Members / Students / Residents (optional sheet/photo)
Columns: Name | WhatsApp Number | Current Plan | Next Due Date | Batch / Room / Seat

4) Reminder & Login Preferences
- Reminder days (default: 3 days before, due date, 3 days after):
- Preferred 4–8 digit Dashboard PIN:
- Auto-send WhatsApp receipt on Cash payments? (Yes / No)

5) Things to Keep Ready for Our 30-Min Call
- A dedicated SIM / phone number for WhatsApp Cloud API (NOTE: migrating a number already on the WhatsApp / WhatsApp Business phone app disconnects the mobile app)
- PAN / Bank details (for Razorpay KYC — payouts go straight to YOUR bank)
- Card for Meta Business Billing (Meta charges ~₹0.12–₹0.15 per reminder directly)
- Access to your Facebook / Meta Business account (for linking WhatsApp)

Please do NOT send passwords or API keys over WhatsApp — we will set those up together during our call.

Our setup meeting is confirmed for: [Day, Date] at [Time].
```

### Confirm the Meeting Rules
- **Duration:** 30–45 minutes (in-person or screen-share with owner present).
- **Decision-maker must attend** (owner needs OTP access to their phone, email, bank, and Meta account).
- **Pricing confirmed in writing before starting:**
  - Pilot (if offered): ₹0 setup, 30-day free trial → ₹799/mo.
  - Standard: ₹2,999–₹4,999 one-time setup + ₹699–₹999/mo (or annual prepay).
  - Pass-through costs stated clearly: client pays Meta utility template fees (~₹0.12–₹0.15/msg) and Razorpay gateway fees directly.

---

## Stage 3: Build, Verify & Deliver

**Goal:** Go live cleanly, verify real end-to-end flow, hand over ownership, and collect the setup fee.

### A. Technical Setup (During / Right After Meeting)
1. **Database (Supabase):**
   - Create client project (`ap-south-1` Mumbai recommended).
   - Run `supabase/schema.sql` (includes RLS enabled on all 5 tables).
   - Run matching variant seed from `supabase/seeds/<variant>.sql`, then replace with client's real plans.
   - Import client's existing customers (if provided).
2. **Backend Hosting (Render / VPS):**
   - Deploy repo (`npm install` / `npm start`, `PORT=3000`).
   - Set all 14 required env vars (generate fresh `CRON_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `WHATSAPP_VERIFY_TOKEN`, strong `OWNER_PIN`).
   - Optional: set `BUSINESS_TYPE` and `BUSINESS_NAME` (or save inside **Dashboard → Settings & Variants**).
3. **Meta WhatsApp Cloud API:**
   - Connect dedicated SIM to client's WABA.
   - Create System User (`Never` expiry) with `whatsapp_business_messaging` + `whatsapp_business_management`.
   - Set callback URL: `https://<client-domain>/api/webhook/whatsapp` (subscribe `messages`).
   - Set `META_APP_SECRET` in env vars.
   - Subscribe app to WABA (`POST /{WABA}/subscribed_apps`).
   - Submit the variant's Utility template from [VARIANTS.md](VARIANTS.md) and confirm status = **Approved**.
   - Confirm Privacy Policy loads at `https://<client-domain>/privacy.html`.
4. **Razorpay Live Mode:**
   - Complete KYC → switch to `rzp_live_...` keys.
   - Add webhook: `https://<client-domain>/api/webhook/razorpay` for event `payment_link.paid`.
5. **Daily Automated Reminders (GitHub Actions):**
   - Add `APP_BASE_URL` and `CRON_SECRET` secrets.
   - Run manual `workflow_dispatch` once to verify `200 OK`.

### B. Go-Live Acceptance Test (Do With Client Watching)
- [ ] Send `hi` from a real phone → 3-button menu replies immediately.
- [ ] Tap **Choose Plan** → interactive list shows client's exact plans & prices.
- [ ] Complete a small test payment (or verified live ₹1/test flow) → Supabase `payments` row created, expiry extended, confirmation WhatsApp received.
- [ ] Record a **Cash** payment in Dashboard → receipt sent on WhatsApp, expiry extended, KPIs updated.
- [ ] Trigger **Notify** on one test member → approved template arrives with working payment link.
- [ ] Open `/site.html` → verify business name, prices, timings, address, Maps button, and WhatsApp link.
- [ ] Open `/privacy.html` → verify client's business name & email appear correctly.
- [ ] Confirm `GET /api/webhook/whatsapp` challenge check passes and unsigned `POST /api/webhook/razorpay` returns `400`.

### C. Client Handover Message (Send on WhatsApp)

```text
Congratulations [Owner Name] — [Business Name]'s WhatsApp Automation System is now LIVE!

Your Links:
- Owner Dashboard: https://[client-domain]/
- Public Mini-Site (share on Google & Instagram): https://[client-domain]/site.html
- Privacy Policy: https://[client-domain]/privacy.html

Your Dashboard PIN: [shared separately / in person]

What runs automatically:
- Customers message "hi" on WhatsApp → browse plans → pay via UPI.
- Paid online → receipt sent + expiry updated automatically.
- Paid in cash → click "Pay → Cash" in Dashboard to record + send receipt.
- Daily 9:00 AM IST reminders sent automatically before/on/after due dates.

Support & Billing:
- Setup fee: ₹[amount] ([paid / due today])
- Monthly subscription: ₹[amount]/month (next billing: [date])
- Meta message charges & Razorpay gateway fees go directly to your accounts.

Need to change a plan, price, or add staff? Just message me!
```

### D. Post-Delivery (Keep Retention High)
- **Day 3 check-in:** Confirm daily 9:00 AM IST cron succeeded and ask if any member replies need tweaking.
- **Day 14 check-in:** Show total revenue collected + reminders sent inside the Dashboard — reinforces why the ₹799–₹999/mo subscription pays for itself.
- **Track in Pipeline Sheet:** Move client from `Pilot` → `Active` in the **Clients_MRR** tab of your Google Sheet tracker.
