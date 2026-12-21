# Industry Variants Catalog

This codebase is a **single multi-vertical platform**. Every deployment (or live demo) can be switched into any of 6 sellable products either via the **Owner Dashboard → Settings & Variants** tab or via `BUSINESS_TYPE=<id>` in `.env`.

| Variant ID | Product Name | Target Business | Custom Field | Setup Fee | Monthly SaaS | Annual Plan |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: |
| `gym` | **IronPulse** | Independent Gyms & Fitness Centers | Batch / Trainer | ₹3,999 | ₹799/mo | ₹8,000/yr |
| `coaching` | **ScholarPing** | Coaching Classes & Tuition Centers | Batch / Class | ₹4,999 | ₹999/mo | ₹9,999/yr |
| `studio` | **RhythmDesk** | Yoga, Dance, Zumba & Martial Arts | Style / Slot | ₹3,499 | ₹799/mo | ₹8,000/yr |
| `pg_hostel` | **StayCollect** | PGs, Hostels & Co-Living Spaces | Room / Bed No | ₹4,999 | ₹999/mo | ₹10,000/yr |
| `salon_spa` | **GlowLoop** | Salons, Spas & Grooming Studios | Stylist / Preference | ₹3,999 | ₹899/mo | ₹9,000/yr |
| `library_cowork` | **SeatSync** | Study Libraries & Co-Working Spaces | Seat / Shift | ₹2,999 | ₹699/mo | ₹7,000/yr |

*Client pays Meta Cloud API utility template fees (~₹0.12–₹0.15/message) and Razorpay gateway fees directly. Never bundle unlimited WhatsApp messaging.*

## Meta Utility Templates (Pre-Validated: No Variable at Start/End)

Every template uses **4 body variables**: `{{1}}` Name · `{{2}}` Plan · `{{3}}` Due Date · `{{4}}` Razorpay Payment Link.

1. **`gym_due_reminder`** (`gym`)
   > Hi {{1}}, your {{2}} membership expires on {{3}}. Please renew online using this secure payment link: {{4}} Reply if you need help or already paid in cash.

2. **`coaching_fee_reminder`** (`coaching`)
   > Hi {{1}}, the fee for {{2}} is due on {{3}}. Pay securely online using this link: {{4}} Reply if you have already paid by cash or bank transfer.

3. **`studio_pass_reminder`** (`studio`)
   > Hi {{1}}, your {{2}} pass expires on {{3}}. Renew quickly using this secure payment link: {{4}} Reply if you need help or already paid at the studio.

4. **`pg_rent_reminder`** (`pg_hostel`)
   > Hi {{1}}, your {{2}} rent is due on {{3}}. Please pay securely online using this link: {{4}} Reply if you have already paid in cash or need support.

5. **`salon_package_reminder`** (`salon_spa`)
   > Hi {{1}}, your {{2}} package expires on {{3}}. Renew easily using this secure payment link: {{4}} Reply if you need help or paid at the front desk.

6. **`library_seat_reminder`** (`library_cowork`)
   > Hi {{1}}, your {{2}} seat pass expires on {{3}}. Renew your desk online using this secure link: {{4}} Reply if you already paid at the reception desk.

## Switching Variants During a Live Demo

1. Open the Owner Dashboard → **Settings & Variants**.
2. Click any variant card (e.g., **StayCollect** for a PG owner or **ScholarPing** for a coaching owner).
3. Update the Business Name & click **Save Settings**.
4. Go to **Plans** → click **Seed Variant Defaults** to instantly populate realistic pricing for that business.
5. Open `/site.html` in a new tab to show the client their custom branded mini-site!
