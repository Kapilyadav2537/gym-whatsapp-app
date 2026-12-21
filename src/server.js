import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import {
  sendText,
  sendButtons,
  sendPlanList,
  sendReminderTemplate,
} from "./whatsapp.js";
import { createPaymentLink, verifyRazorpaySignature } from "./razorpay.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
);

// Preserve raw body for Razorpay webhook signature verification
app.use("/api/webhook/razorpay", express.raw({ type: "application/json" }));
app.use((req, _res, next) => {
  console.log(req.method, req.originalUrl);
  next();
});
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.static(path.join(__dirname, "../public")));

function addDaysISO(baseDateStr, days) {
  const base = baseDateStr ? new Date(`${baseDateStr}T00:00:00Z`) : new Date();
  const today = new Date();
  const effectiveBase = base > today ? base : today;
  effectiveBase.setUTCDate(effectiveBase.getUTCDate() + Number(days));
  return effectiveBase.toISOString().slice(0, 10);
}

// IST calendar date (YYYY-MM-DD), offset by N days from today
function istDate(offsetDays = 0) {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  ist.setUTCDate(ist.getUTCDate() + offsetDays);
  return ist.toISOString().slice(0, 10);
}

function requireOwnerPin(req, res, next) {
  const expected = process.env.OWNER_PIN;
  if (!expected || req.headers["x-owner-pin"] !== expected) {
    return res.status(401).json({ error: "Invalid Owner PIN" });
  }
  next();
}

function verifyMetaSignature(req) {
  const secret = process.env.META_APP_SECRET;
  const header = req.headers["x-hub-signature-256"];
  if (!secret || !header || !req.rawBody) return false;

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex");

  const a = Buffer.from(String(header));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// 1. Meta WhatsApp Webhook Verification
app.get("/api/webhook/whatsapp", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  // if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
  //   return res.status(200).send(challenge);
  // }
  // return res.sendStatus(403);
  if (
    mode === "subscribe" &&
    token === (process.env.WHATSAPP_VERIFY_TOKEN || "").trim()
  ) {
    return res.status(200).type("text/plain").send(String(challenge));
  }
  return res.sendStatus(403);
});

// 2. Meta WhatsApp Incoming Messages Handler
app.post("/api/webhook/whatsapp", async (req, res) => {
  if (!verifyMetaSignature(req)) {
    console.warn("Rejected WhatsApp webhook: bad or missing signature");
    return res.sendStatus(401);
  }
  res.sendStatus(200); // Acknowledge immediately to Meta

  try {
    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0]?.value;
    const message = change?.messages?.[0];
    if (!message) return;

    const from = message.from; // e.g. 919811245890
    const profileName = change?.contacts?.[0]?.profile?.name || "Member";

    // Ensure member exists in Supabase
    let { data: member, error: findErr } = await supabase
      .from("members")
      .select("*, plans(*)")
      .eq("phone", from)
      .maybeSingle();
    if (findErr) console.error("member lookup failed:", findErr.message);

    if (!member) {
      const { data: created, error: createErr } = await supabase
        .from("members")
        .insert({ name: profileName, phone: from })
        .select("*, plans(*)")
        .single();
      if (createErr) {
        console.error("member insert failed:", createErr.message);
        return;
      }
      member = created;
    }

    let actionId = "";
    let userText = "";

    if (message.type === "text") {
      userText = message.text?.body?.trim() || "";
      const lower = userText.toLowerCase();
      if (lower.includes("plan") || lower.includes("join"))
        actionId = "SHOW_PLANS";
      else if (lower.includes("renew") || lower.includes("pay"))
        actionId = "RENEW";
      else if (lower.includes("status")) actionId = "STATUS";
      else if (lower.includes("cancel")) actionId = "CANCEL_PROMPT";
      else actionId = "MENU";
    } else if (message.type === "interactive") {
      const inter = message.interactive;
      actionId = inter?.button_reply?.id || inter?.list_reply?.id || "MENU";
      userText =
        inter?.button_reply?.title || inter?.list_reply?.title || actionId;
    }

    await supabase.from("message_logs").insert({
      member_id: member.id,
      direction: "inbound",
      message_type: message.type,
      body: userText,
    });

    if (actionId === "MENU") {
      await sendButtons(
        from,
        `Hi ${member.name}! Welcome to our gym. Choose an option:`,
        [
          { id: "SHOW_PLANS", title: "Choose / Switch Plan" },
          { id: "RENEW", title: "Renew Membership" },
          { id: "STATUS", title: "My Status" },
        ],
      );
    } else if (actionId === "SHOW_PLANS") {
      const { data: plans } = await supabase
        .from("plans")
        .select("*")
        .eq("active", true)
        .order("price_inr");
      await sendPlanList(
        from,
        "Select a membership plan below to get your instant UPI payment link:",
        plans || [],
      );
    } else if (actionId.startsWith("PAY_PLAN:")) {
      const planId = actionId.split(":")[1];
      const { data: plan } = await supabase
        .from("plans")
        .select("*")
        .eq("id", planId)
        .single();
      if (plan) {
        const link = await createPaymentLink({
          amountInr: plan.price_inr,
          member,
          plan,
        });
        await sendText(
          from,
          `Pay Rs.${plan.price_inr} for *${plan.name}* (${plan.duration_days} days) via UPI/Card:\n${link.shortUrl}\n\nYour membership activates automatically after payment.`,
        );
      }
    } else if (actionId === "RENEW") {
      if (!member.plan_id) {
        const { data: plans } = await supabase
          .from("plans")
          .select("*")
          .eq("active", true)
          .order("price_inr");
        await sendPlanList(
          from,
          "You do not have an active plan yet. Pick one below:",
          plans || [],
        );
      } else {
        const plan = member.plans;
        const link = await createPaymentLink({
          amountInr: plan.price_inr,
          member,
          plan,
        });
        await sendText(
          from,
          `Renew *${plan.name}* (Rs.${plan.price_inr}):\n${link.shortUrl}`,
        );
      }
    } else if (actionId === "STATUS") {
      if (!member.plan_id) {
        await sendButtons(from, "You do not have an active membership yet.", [
          { id: "SHOW_PLANS", title: "View Plans" },
        ]);
      } else {
        await sendButtons(
          from,
          `Plan: ${member.plans.name}\nValid Until: ${member.end_date}\nAuto-Renew: ${member.auto_renew ? "On" : "Off"}`,
          [
            { id: "RENEW", title: "Renew Now" },
            { id: "CANCEL_PROMPT", title: "Cancel Auto-Renew" },
          ],
        );
      }
    } else if (actionId === "CANCEL_PROMPT") {
      await sendButtons(
        from,
        "Are you sure you want to cancel auto-renewal? You keep access until your expiry date.",
        [
          { id: "CANCEL_CONFIRM", title: "Yes, Cancel" },
          { id: "MENU", title: "Keep Plan" },
        ],
      );
    } else if (actionId === "CANCEL_CONFIRM") {
      await supabase
        .from("members")
        .update({ auto_renew: false, cancelled: true })
        .eq("id", member.id);
      await sendText(
        from,
        `Auto-renewal cancelled. Your access remains active until ${member.end_date || "today"}.`,
      );
    }
  } catch (err) {
    console.error("WhatsApp webhook error:", err);
  }
});

// 3. Razorpay Webhook Handler
app.post("/api/webhook/razorpay", async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    if (!verifyRazorpaySignature(req.body, signature)) {
      return res.status(400).json({ error: "Invalid signature" });
    }

    const event = JSON.parse(req.body.toString("utf8"));
    if (event.event !== "payment_link.paid") {
      return res.json({ ignored: true });
    }

    const pl = event.payload?.payment_link?.entity;
    const pay = event.payload?.payment?.entity;
    const memberId = pl?.notes?.member_id;
    const planId = pl?.notes?.plan_id;

    if (!memberId || !planId) return res.json({ missing_notes: true });

    const { data: member } = await supabase
      .from("members")
      .select("*")
      .eq("id", memberId)
      .single();
    const { data: plan } = await supabase
      .from("plans")
      .select("*")
      .eq("id", planId)
      .single();
    if (!member || !plan) return res.json({ not_found: true });

    if (!pay?.id) {
      console.error("Razorpay event without payment id", pl?.id);
      return res.json({ missing_payment_id: true });
    }

    // 1. Claim the payment first. The unique razorpay_payment_id blocks duplicates.
    const { error: payErr } = await supabase.from("payments").insert({
      razorpay_payment_id: pay.id,
      razorpay_link_id: pl?.id || null,
      member_id: member.id,
      plan_id: plan.id,
      amount_inr: Math.round((pay.amount || plan.price_inr * 100) / 100),
      method: pay.method?.toUpperCase() || "UPI",
      status: "paid",
    });

    if (payErr) {
      if (payErr.code === "23505") {
        return res.json({ duplicate: true }); // already processed
      }
      console.error("Payment insert failed:", payErr.message);
      return res.status(500).json({ error: "Server error" });
    }

    // 2. Extend membership
    const todayStr = istDate(0);
    const newStart =
      member.end_date && member.end_date >= todayStr
        ? member.start_date
        : todayStr;
    const newEnd = addDaysISO(member.end_date, plan.duration_days);

    const { error: updErr } = await supabase
      .from("members")
      .update({
        plan_id: plan.id,
        start_date: newStart,
        end_date: newEnd,
        auto_renew: true,
        cancelled: false,
      })
      .eq("id", member.id);

    if (updErr) {
      // Undo the claim so Razorpay's retry can process it properly
      await supabase
        .from("payments")
        .delete()
        .eq("razorpay_payment_id", pay.id);
      console.error("Member update failed:", updErr.message);
      return res.status(500).json({ error: "Server error" });
    }

    await sendText(
      member.phone,
      `Payment confirmed! Your *${plan.name}* membership is now active until *${newEnd}*.`,
    );

    res.json({ ok: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// 4. Daily Due-Date Reminder Cron Endpoint
app.post("/api/cron/reminders", async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  // Fail closed: if the secret isn't configured, nobody gets in
  if (!cronSecret || req.headers["x-cron-secret"] !== cronSecret) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const todayIST = istDate(0);
  const days = [3, 0, -3].map(istDate); // 3 days before, due today, 3 days after

  const { data: dueMembers, error: dueErr } = await supabase
    .from("members")
    .select("*, plans(*)")
    .eq("cancelled", false)
    .not("plan_id", "is", null)
    .in("end_date", days)
    .or(`last_reminded_on.is.null,last_reminded_on.neq.${todayIST}`);

  if (dueErr) {
    console.error("Cron query failed:", dueErr.message);
    return res.status(500).json({ error: dueErr.message });
  }

  let sent = 0;
  let failed = 0;
  const errors = [];
  for (const m of dueMembers || []) {
    try {
      if (!m.plans) throw new Error("member has no plan row");
      const link = await createPaymentLink({
        amountInr: m.plans.price_inr,
        member: m,
        plan: m.plans,
      });
      await sendReminderTemplate(
        m.phone,
        m.name,
        m.plans.name,
        m.end_date,
        link.shortUrl,
      );
      await supabase
        .from("members")
        .update({
          reminders_sent: (m.reminders_sent || 0) + 1,
          last_reminded_on: todayIST,
        })
        .eq("id", m.id);
      sent++;
    } catch (e) {
      failed++;
      errors.push(e.message);
      console.error(`Failed reminder for ${m.phone}:`, e.message);
    }
  }

  res
    .status(failed ? 500 : 200)
    .json({ ok: failed === 0, sent, failed, errors: errors.slice(0, 3) });
});

// 5. Owner Dashboard APIs
app.get("/api/owner/dashboard", requireOwnerPin, async (_req, res) => {
  const [{ data: members }, { data: plans }, { data: payments }] =
    await Promise.all([
      supabase
        .from("members")
        .select("*, plans(name, price_inr)")
        .order("created_at", { ascending: false }),
      supabase.from("plans").select("*").order("price_inr"),
      supabase
        .from("payments")
        .select("*, members(name, phone), plans(name)")
        .order("paid_at", { ascending: false })
        .limit(50),
    ]);

  res.json({
    members: members || [],
    plans: plans || [],
    payments: payments || [],
  });
});

app.post("/api/owner/members", requireOwnerPin, async (req, res) => {
  const { name, phone, plan_id, notes } = req.body;
  const cleanPhone = String(phone || "").replace(/\D/g, "");
  if (!name || !cleanPhone)
    return res.status(400).json({ error: "Name and phone required" });

  let start_date = null;
  let end_date = null;
  if (plan_id) {
    const { data: plan } = await supabase
      .from("plans")
      .select("*")
      .eq("id", plan_id)
      .single();
    if (plan) {
      start_date = new Date().toISOString().slice(0, 10);
      end_date = addDaysISO(start_date, plan.duration_days);
    }
  }

  const { data, error } = await supabase
    .from("members")
    .insert({
      name,
      phone: cleanPhone,
      plan_id: plan_id || null,
      start_date,
      end_date,
      notes: notes || "",
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.json({ member: data });
});

app.post("/api/owner/notify/:memberId", requireOwnerPin, async (req, res) => {
  try {
    const { data: m, error } = await supabase
      .from("members")
      .select("*, plans(*)")
      .eq("id", req.params.memberId)
      .single();
    if (error) console.error("Notify lookup failed:", error.message);

    if (!m || !m.plans) {
      console.error("Notify: member or plan missing", req.params.memberId);
      return res.status(400).json({ error: "Member has no active plan" });
    }

    const link = await createPaymentLink({
      amountInr: m.plans.price_inr,
      member: m,
      plan: m.plans,
    });
    await sendReminderTemplate(
      m.phone,
      m.name,
      m.plans.name,
      m.end_date || "soon",
      link.shortUrl,
    );
    await supabase
      .from("members")
      .update({ reminders_sent: (m.reminders_sent || 0) + 1 })
      .eq("id", m.id);

    res.json({ ok: true, shortUrl: link.shortUrl });
  } catch (err) {
    console.error("Notify failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/owner/plans", requireOwnerPin, async (req, res) => {
  const { name, duration_days, price_inr, perks } = req.body;
  const { data, error } = await supabase
    .from("plans")
    .insert({
      name,
      duration_days: Number(duration_days),
      price_inr: Number(price_inr),
      perks: perks || "",
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.json({ plan: data });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Gym WhatsApp server running on port ${port}`);
});
