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
import {
  VERTICALS,
  VERTICAL_LIST,
  getVertical,
  getPublicVerticalSummary,
} from "./config/verticals.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
);

// Lightweight security headers (no extra deps)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// Preserve raw body for Razorpay webhook signature verification
app.use("/api/webhook/razorpay", express.raw({ type: "application/json" }));
app.use((req, _res, next) => {
  console.log(req.method, req.originalUrl);
  next();
});
app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.static(path.join(__dirname, "../public")));

// -------------------- Helpers --------------------

function addDaysISO(baseDateStr, days) {
  const base = baseDateStr ? new Date(`${baseDateStr}T00:00:00Z`) : new Date();
  const todayStr = istDate(0);
  const today = new Date(`${todayStr}T00:00:00Z`);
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

function normalizePhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  return digits;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function csvCell(val) {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

// Simple in-memory rate limiter for Owner PIN failures
const pinAttempts = new Map();
function checkPinRateLimit(ip) {
  const now = Date.now();
  const entry = pinAttempts.get(ip);
  if (!entry || now - entry.windowStart > 15 * 60 * 1000) {
    pinAttempts.set(ip, { count: 0, windowStart: now });
    return true;
  }
  return entry.count < 15;
}
function recordPinFailure(ip) {
  const entry = pinAttempts.get(ip) || { count: 0, windowStart: Date.now() };
  entry.count += 1;
  pinAttempts.set(ip, entry);
}
function clearPinFailures(ip) {
  pinAttempts.delete(ip);
}

function requireOwnerPin(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  if (!checkPinRateLimit(ip)) {
    return res
      .status(429)
      .json({ error: "Too many failed attempts. Try again in 15 minutes." });
  }
  const expected = process.env.OWNER_PIN;
  const provided = req.headers["x-owner-pin"];
  if (!expected || !provided || !safeEqual(provided, expected)) {
    recordPinFailure(ip);
    return res.status(401).json({ error: "Invalid Owner PIN" });
  }
  clearPinFailures(ip);
  next();
}

function verifyMetaSignature(req) {
  const secret = process.env.META_APP_SECRET;
  const header = req.headers["x-hub-signature-256"];
  if (!secret || !header || !req.rawBody) return false;

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex");

  return safeEqual(header, expected);
}

async function logMessage(memberId, direction, messageType, body) {
  try {
    const { error } = await supabase.from("message_logs").insert({
      member_id: memberId,
      direction,
      message_type: messageType,
      body: String(body || "").slice(0, 2000),
    });
    if (error) {
      console.error("message_logs insert failed:", error.message);
    }
  } catch (e) {
    console.warn("message_logs insert skipped:", e.message);
  }
}

// Dynamic business settings (Supabase row with safe env/default fallback)
function defaultSettingsFromEnv() {
  const vertical = getVertical(process.env.BUSINESS_TYPE || "gym");
  return {
    business_type: vertical.id,
    business_name:
      process.env.BUSINESS_NAME || vertical.terms.defaultBusinessName,
    phone: process.env.BUSINESS_PHONE || "",
    whatsapp_number: process.env.BUSINESS_WHATSAPP_NUMBER || "",
    email: process.env.BUSINESS_EMAIL || "support@example.com",
    address: process.env.BUSINESS_ADDRESS || "",
    hours: process.env.BUSINESS_HOURS || "Mon–Sat: 6:00 AM – 10:00 PM",
    maps_url: process.env.BUSINESS_MAPS_URL || "",
    reminder_offsets: [3, 0, -3],
    settings_persisted: false,
  };
}

async function getBusinessSettings() {
  const fallback = defaultSettingsFromEnv();
  try {
    const { data, error } = await supabase
      .from("business_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return fallback;
    const vertical = getVertical(data.business_type || fallback.business_type);
    return {
      business_type: vertical.id,
      business_name: data.business_name || vertical.terms.defaultBusinessName,
      phone: data.phone || "",
      whatsapp_number: data.whatsapp_number || "",
      email: data.email || fallback.email,
      address: data.address || "",
      hours: data.hours || fallback.hours,
      maps_url: data.maps_url || "",
      reminder_offsets:
        Array.isArray(data.reminder_offsets) && data.reminder_offsets.length
          ? data.reminder_offsets.map(Number).filter((n) => !Number.isNaN(n))
          : [3, 0, -3],
      settings_persisted: true,
    };
  } catch {
    return fallback;
  }
}

function buildPublicConfig(settings) {
  const vertical = getPublicVerticalSummary(settings.business_type);
  return {
    businessName: settings.business_name,
    businessType: settings.business_type,
    phone: settings.phone,
    whatsappNumber: settings.whatsapp_number,
    email: settings.email,
    address: settings.address,
    hours: settings.hours,
    mapsUrl: settings.maps_url,
    reminderOffsets: settings.reminder_offsets,
    vertical,
    availableVerticals: VERTICAL_LIST.map((v) => ({
      id: v.id,
      productName: v.productName,
      label: v.label,
      shortLabel: v.shortLabel,
      theme: v.theme,
      tagline: v.tagline,
    })),
  };
}

// -------------------- Public Endpoints --------------------

app.get("/api/health", async (_req, res) => {
  const settings = await getBusinessSettings();
  res.json({
    ok: true,
    version: "2.0.0",
    vertical: settings.business_type,
    business: settings.business_name,
    time: new Date().toISOString(),
  });
});

app.get("/api/config", async (_req, res) => {
  const settings = await getBusinessSettings();
  res.json(buildPublicConfig(settings));
});

app.get("/api/public/plans", async (_req, res) => {
  const { data: plans, error } = await supabase
    .from("plans")
    .select("id, name, duration_days, price_inr, perks")
    .eq("active", true)
    .order("price_inr");
  if (error) return res.status(500).json({ error: error.message });
  res.json({ plans: plans || [] });
});

// -------------------- 1. Meta WhatsApp Webhook Verification --------------------

app.get("/api/webhook/whatsapp", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (
    mode === "subscribe" &&
    token === (process.env.WHATSAPP_VERIFY_TOKEN || "").trim()
  ) {
    return res.status(200).type("text/plain").send(String(challenge));
  }
  return res.sendStatus(403);
});

// -------------------- 2. Meta WhatsApp Incoming Messages Handler --------------------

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

    const settings = await getBusinessSettings();
    const vertical = getVertical(settings.business_type);
    const bizName = settings.business_name;

    const from = message.from; // e.g. 919811245890
    const profileName =
      change?.contacts?.[0]?.profile?.name || vertical.terms.member;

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
      if (
        lower.includes("plan") ||
        lower.includes("join") ||
        lower.includes("fee") ||
        lower.includes("price") ||
        lower.includes("room") ||
        lower.includes("pass") ||
        lower.includes("seat") ||
        lower.includes("package")
      ) {
        actionId = "SHOW_PLANS";
      } else if (
        lower.includes("renew") ||
        lower.includes("pay") ||
        lower.includes("rent")
      ) {
        actionId = "RENEW";
      } else if (lower.includes("status") || lower.includes("expiry")) {
        actionId = "STATUS";
      } else if (lower.includes("cancel") || lower.includes("stop")) {
        actionId = "CANCEL_PROMPT";
      } else {
        actionId = "MENU";
      }
    } else if (message.type === "interactive") {
      const inter = message.interactive;
      actionId = inter?.button_reply?.id || inter?.list_reply?.id || "MENU";
      userText =
        inter?.button_reply?.title || inter?.list_reply?.title || actionId;
    }

    await logMessage(member.id, "inbound", message.type, userText);

    if (actionId === "MENU") {
      const welcome = vertical.whatsapp.welcomeBody(member.name, bizName);
      await sendButtons(from, welcome, vertical.whatsapp.buttons);
      await logMessage(member.id, "outbound", "interactive", welcome);
    } else if (actionId === "SHOW_PLANS") {
      const { data: plans } = await supabase
        .from("plans")
        .select("*")
        .eq("active", true)
        .order("price_inr");
      await sendPlanList(from, vertical.whatsapp.listIntro, plans || [], {
        buttonLabel: vertical.whatsapp.listButton,
        sectionTitle: vertical.whatsapp.listSection,
      });
      await logMessage(
        member.id,
        "outbound",
        "interactive_list",
        vertical.whatsapp.listIntro,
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
          businessName: bizName,
        });
        const text = `Pay Rs.${plan.price_inr} for *${plan.name}* (${plan.duration_days} days) at ${bizName} via UPI/Card:\n${link.shortUrl}\n\nYour ${vertical.terms.membership.toLowerCase()} activates automatically after payment.`;
        await sendText(from, text);
        await logMessage(member.id, "outbound", "text", text);
      }
    } else if (actionId === "RENEW") {
      if (!member.plan_id || !member.plans) {
        const { data: plans } = await supabase
          .from("plans")
          .select("*")
          .eq("active", true)
          .order("price_inr");
        await sendPlanList(from, vertical.whatsapp.noPlanPrompt, plans || [], {
          buttonLabel: vertical.whatsapp.listButton,
          sectionTitle: vertical.whatsapp.listSection,
        });
        await logMessage(
          member.id,
          "outbound",
          "interactive_list",
          vertical.whatsapp.noPlanPrompt,
        );
      } else {
        const plan = member.plans;
        const link = await createPaymentLink({
          amountInr: plan.price_inr,
          member,
          plan,
          businessName: bizName,
        });
        const text = `${vertical.terms.renew} — *${plan.name}* (Rs.${plan.price_inr}):\n${link.shortUrl}`;
        await sendText(from, text);
        await logMessage(member.id, "outbound", "text", text);
      }
    } else if (actionId === "STATUS") {
      if (!member.plan_id || !member.plans) {
        const msg = `You do not have an active ${vertical.terms.membership.toLowerCase()} yet.`;
        await sendButtons(from, msg, [
          { id: "SHOW_PLANS", title: `View ${vertical.terms.plans}`.slice(0, 20) },
        ]);
        await logMessage(member.id, "outbound", "interactive", msg);
      } else {
        const msg = `${vertical.terms.plan}: ${member.plans.name}\n${vertical.terms.expiry}: ${member.end_date || "Not set"}\nReminders: ${member.auto_renew && !member.cancelled ? "On" : "Off"}`;
        await sendButtons(from, msg, [
          { id: "RENEW", title: "Pay / Renew Now" },
          { id: "CANCEL_PROMPT", title: "Pause Reminders" },
        ]);
        await logMessage(member.id, "outbound", "interactive", msg);
      }
    } else if (actionId === "CANCEL_PROMPT") {
      await sendButtons(from, vertical.whatsapp.cancelPrompt, [
        { id: "CANCEL_CONFIRM", title: "Yes, Pause" },
        { id: "MENU", title: "Keep Active" },
      ]);
      await logMessage(
        member.id,
        "outbound",
        "interactive",
        vertical.whatsapp.cancelPrompt,
      );
    } else if (actionId === "CANCEL_CONFIRM") {
      await supabase
        .from("members")
        .update({ auto_renew: false, cancelled: true })
        .eq("id", member.id);
      const msg = `Renewal reminders paused. Your ${vertical.terms.membership.toLowerCase()} remains active until ${member.end_date || "today"}.`;
      await sendText(from, msg);
      await logMessage(member.id, "outbound", "text", msg);
    }
  } catch (err) {
    console.error("WhatsApp webhook error:", err);
  }
});

// -------------------- 3. Razorpay Webhook Handler --------------------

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

    // 1. Claim the payment first. Unique razorpay_payment_id blocks duplicates.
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
        return res.json({ duplicate: true });
      }
      console.error("Payment insert failed:", payErr.message);
      return res.status(500).json({ error: "Server error" });
    }

    // 2. Extend membership
    const todayStr = istDate(0);
    const newStart =
      member.end_date && member.end_date >= todayStr
        ? member.start_date || todayStr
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
      await supabase
        .from("payments")
        .delete()
        .eq("razorpay_payment_id", pay.id);
      console.error("Member update failed:", updErr.message);
      return res.status(500).json({ error: "Server error" });
    }

    const settings = await getBusinessSettings();
    const vertical = getVertical(settings.business_type);
    const confirmMsg = vertical.whatsapp.paymentConfirmed(
      settings.business_name,
      plan.name,
      newEnd,
    );
    await sendText(member.phone, confirmMsg);
    await logMessage(member.id, "outbound", "text", confirmMsg);

    res.json({ ok: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// -------------------- 4. Daily Due-Date Reminder Cron Endpoint --------------------

async function dispatchReminder(member, settings, todayIST) {
  const vertical = getVertical(settings.business_type);
  if (!member.plans) throw new Error("Member has no active plan row");

  const link = await createPaymentLink({
    amountInr: member.plans.price_inr,
    member,
    plan: member.plans,
    businessName: settings.business_name,
  });
  await sendReminderTemplate(
    member.phone,
    member.name,
    member.plans.name,
    member.end_date || "soon",
    link.shortUrl,
    vertical.whatsapp.reminderTemplateName,
  );
  await supabase
    .from("members")
    .update({
      reminders_sent: (member.reminders_sent || 0) + 1,
      last_reminded_on: todayIST,
    })
    .eq("id", member.id);
  await logMessage(
    member.id,
    "outbound",
    "template",
    `Reminder sent for ${member.plans.name} (due ${member.end_date || "soon"}) — ${link.shortUrl}`,
  );
  return link.shortUrl;
}

app.post("/api/cron/reminders", async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || !safeEqual(req.headers["x-cron-secret"], cronSecret)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const settings = await getBusinessSettings();
  const todayIST = istDate(0);
  const offsets =
    settings.reminder_offsets?.length ? settings.reminder_offsets : [3, 0, -3];
  const days = offsets.map(istDate);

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
      await dispatchReminder(m, settings, todayIST);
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

// -------------------- 5. Owner Dashboard APIs --------------------

app.get("/api/owner/dashboard", requireOwnerPin, async (_req, res) => {
  try {
    const todayIST = istDate(0);
    const soonIST = istDate(7);
    const monthStart = `${todayIST.slice(0, 7)}-01T00:00:00+05:30`;

    const [
      settings,
      { data: members },
      { data: plans },
      { data: payments },
      { data: logs },
    ] = await Promise.all([
      getBusinessSettings(),
      supabase
        .from("members")
        .select("*, plans(id, name, price_inr, duration_days)")
        .order("created_at", { ascending: false }),
      supabase.from("plans").select("*").order("price_inr"),
      supabase
        .from("payments")
        .select("*, members(name, phone), plans(name)")
        .order("paid_at", { ascending: false })
        .limit(200),
      supabase
        .from("message_logs")
        .select("*, members(name, phone)")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    const memberRows = members || [];
    const paymentRows = payments || [];

    const stats = {
      totalMembers: memberRows.length,
      activeMembers: 0,
      expiringSoon: 0,
      expiredMembers: 0,
      dueToday: 0,
      noPlan: 0,
      totalRevenue: 0,
      monthRevenue: 0,
      remindersSent: 0,
      cashPayments: 0,
      onlinePayments: 0,
    };

    for (const m of memberRows) {
      stats.remindersSent += Number(m.reminders_sent || 0);
      if (!m.plan_id || !m.end_date) {
        stats.noPlan++;
      } else if (m.cancelled) {
        // Count cancelled separately from active renewals
      } else if (m.end_date < todayIST) {
        stats.expiredMembers++;
      } else if (m.end_date === todayIST) {
        stats.dueToday++;
        stats.expiringSoon++;
        stats.activeMembers++;
      } else if (m.end_date <= soonIST) {
        stats.expiringSoon++;
        stats.activeMembers++;
      } else {
        stats.activeMembers++;
      }
    }

    for (const p of paymentRows) {
      const amt = Number(p.amount_inr || 0);
      stats.totalRevenue += amt;
      if (p.paid_at && p.paid_at >= monthStart) {
        stats.monthRevenue += amt;
      }
      if (["CASH", "DIRECT_UPI", "MANUAL"].includes(String(p.method || "").toUpperCase())) {
        stats.cashPayments += amt;
      } else {
        stats.onlinePayments += amt;
      }
    }

    res.json({
      todayIST,
      config: buildPublicConfig(settings),
      settings,
      stats,
      members: memberRows,
      plans: plans || [],
      payments: paymentRows,
      logs: logs || [],
    });
  } catch (err) {
    console.error("Dashboard load error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Create Member
app.post("/api/owner/members", requireOwnerPin, async (req, res) => {
  const { name, phone, plan_id, custom_field, notes, start_date, end_date } =
    req.body || {};
  const cleanPhone = normalizePhone(phone);
  if (!name || cleanPhone.length < 10) {
    return res
      .status(400)
      .json({ error: "Valid name and phone number are required" });
  }

  let effectiveStart = start_date || null;
  let effectiveEnd = end_date || null;
  if (plan_id && (!effectiveStart || !effectiveEnd)) {
    const { data: plan } = await supabase
      .from("plans")
      .select("*")
      .eq("id", plan_id)
      .single();
    if (plan) {
      effectiveStart = effectiveStart || istDate(0);
      effectiveEnd =
        effectiveEnd || addDaysISO(effectiveStart, plan.duration_days);
    }
  }

  const insertPayload = {
    name: String(name).trim(),
    phone: cleanPhone,
    plan_id: plan_id || null,
    start_date: effectiveStart,
    end_date: effectiveEnd,
    notes: String(notes || "").trim(),
  };
  if (custom_field !== undefined) {
    insertPayload.custom_field = String(custom_field || "").trim();
  }

  let { data, error } = await supabase
    .from("members")
    .insert(insertPayload)
    .select("*, plans(id, name, price_inr, duration_days)")
    .single();

  // Graceful fallback if DB hasn't run 002_product_upgrade.sql yet
  if (error && error.message?.includes("custom_field")) {
    delete insertPayload.custom_field;
    ({ data, error } = await supabase
      .from("members")
      .insert(insertPayload)
      .select("*, plans(id, name, price_inr, duration_days)")
      .single());
  }

  if (error) return res.status(400).json({ error: error.message });
  res.json({ member: data });
});

// Update Member
app.patch("/api/owner/members/:id", requireOwnerPin, async (req, res) => {
  const {
    name,
    phone,
    plan_id,
    start_date,
    end_date,
    custom_field,
    notes,
    auto_renew,
    cancelled,
  } = req.body || {};

  const patch = {};
  if (name !== undefined) patch.name = String(name).trim();
  if (phone !== undefined) patch.phone = normalizePhone(phone);
  if (plan_id !== undefined) patch.plan_id = plan_id || null;
  if (start_date !== undefined) patch.start_date = start_date || null;
  if (end_date !== undefined) patch.end_date = end_date || null;
  if (custom_field !== undefined)
    patch.custom_field = String(custom_field || "").trim();
  if (notes !== undefined) patch.notes = String(notes || "").trim();
  if (auto_renew !== undefined) patch.auto_renew = Boolean(auto_renew);
  if (cancelled !== undefined) patch.cancelled = Boolean(cancelled);

  let { data, error } = await supabase
    .from("members")
    .update(patch)
    .eq("id", req.params.id)
    .select("*, plans(id, name, price_inr, duration_days)")
    .single();

  if (error && error.message?.includes("custom_field")) {
    delete patch.custom_field;
    ({ data, error } = await supabase
      .from("members")
      .update(patch)
      .eq("id", req.params.id)
      .select("*, plans(id, name, price_inr, duration_days)")
      .single());
  }

  if (error) return res.status(400).json({ error: error.message });
  res.json({ member: data });
});

// Delete Member
app.delete("/api/owner/members/:id", requireOwnerPin, async (req, res) => {
  const { error } = await supabase
    .from("members")
    .delete()
    .eq("id", req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

// Record Manual / Cash / Direct UPI Payment & extend expiry
app.post("/api/owner/payments/manual", requireOwnerPin, async (req, res) => {
  try {
    const {
      member_id,
      plan_id,
      amount_inr,
      method = "CASH",
      notes = "",
      send_receipt = true,
    } = req.body || {};

    if (!member_id || !plan_id) {
      return res
        .status(400)
        .json({ error: "Member and plan are required" });
    }

    const [{ data: member }, { data: plan }] = await Promise.all([
      supabase.from("members").select("*").eq("id", member_id).single(),
      supabase.from("plans").select("*").eq("id", plan_id).single(),
    ]);

    if (!member || !plan) {
      return res.status(404).json({ error: "Member or plan not found" });
    }

    const amount = Number(amount_inr ?? plan.price_inr);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Amount must be greater than 0" });
    }

    const cleanMethod = String(method || "CASH").toUpperCase();
    const payInsert = {
      razorpay_payment_id: `manual_${crypto.randomBytes(6).toString("hex")}`,
      member_id: member.id,
      plan_id: plan.id,
      amount_inr: Math.round(amount),
      method: cleanMethod,
      status: "paid",
      notes: String(notes || "").trim(),
    };

    let { data: payment, error: payErr } = await supabase
      .from("payments")
      .insert(payInsert)
      .select()
      .single();

    if (payErr && payErr.message?.includes("notes")) {
      delete payInsert.notes;
      ({ data: payment, error: payErr } = await supabase
        .from("payments")
        .insert(payInsert)
        .select()
        .single());
    }

    if (payErr) return res.status(400).json({ error: payErr.message });

    const todayStr = istDate(0);
    const newStart =
      member.end_date && member.end_date >= todayStr
        ? member.start_date || todayStr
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

    if (updErr) return res.status(500).json({ error: updErr.message });

    if (send_receipt) {
      try {
        const settings = await getBusinessSettings();
        const msg = `Receipt from ${settings.business_name}: Received Rs.${Math.round(amount)} (${cleanMethod}) for *${plan.name}*. Valid until *${newEnd}*. Thank you!`;
        await sendText(member.phone, msg);
        await logMessage(member.id, "outbound", "text", msg);
      } catch (e) {
        console.warn("Receipt WhatsApp send failed:", e.message);
      }
    }

    res.json({ ok: true, payment, newEnd });
  } catch (err) {
    console.error("Manual payment failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Send Single WhatsApp Reminder
app.post("/api/owner/notify/:memberId", requireOwnerPin, async (req, res) => {
  try {
    const settings = await getBusinessSettings();
    const { data: m, error } = await supabase
      .from("members")
      .select("*, plans(*)")
      .eq("id", req.params.memberId)
      .single();
    if (error) console.error("Notify lookup failed:", error.message);

    if (!m || !m.plans) {
      return res.status(400).json({ error: "Member has no active plan" });
    }

    const shortUrl = await dispatchReminder(m, settings, istDate(0));
    res.json({ ok: true, shortUrl });
  } catch (err) {
    console.error("Notify failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Send Bulk Reminders (all expiring within 3 days or expired)
app.post("/api/owner/notify-bulk", requireOwnerPin, async (req, res) => {
  try {
    const { memberIds } = req.body || {};
    const settings = await getBusinessSettings();
    const todayIST = istDate(0);

    let query = supabase
      .from("members")
      .select("*, plans(*)")
      .eq("cancelled", false)
      .not("plan_id", "is", null);

    if (Array.isArray(memberIds) && memberIds.length > 0) {
      query = query.in("id", memberIds.slice(0, 50));
    } else {
      const soonIST = istDate(3);
      query = query.lte("end_date", soonIST);
    }

    const { data: targets, error } = await query;
    if (error) return res.status(400).json({ error: error.message });

    let sent = 0;
    let failed = 0;
    const errors = [];
    for (const m of targets || []) {
      try {
        await dispatchReminder(m, settings, todayIST);
        sent++;
      } catch (e) {
        failed++;
        errors.push(`${m.name}: ${e.message}`);
      }
    }

    res.json({ ok: true, sent, failed, errors: errors.slice(0, 5) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Plan CRUD
app.post("/api/owner/plans", requireOwnerPin, async (req, res) => {
  const { name, duration_days, price_inr, perks, active = true } =
    req.body || {};
  if (!name || Number(duration_days) <= 0 || Number(price_inr) <= 0) {
    return res
      .status(400)
      .json({ error: "Name, positive duration, and price are required" });
  }
  const { data, error } = await supabase
    .from("plans")
    .insert({
      name: String(name).trim(),
      duration_days: Number(duration_days),
      price_inr: Number(price_inr),
      perks: String(perks || "").trim(),
      active: Boolean(active),
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.json({ plan: data });
});

app.patch("/api/owner/plans/:id", requireOwnerPin, async (req, res) => {
  const { name, duration_days, price_inr, perks, active } = req.body || {};
  const patch = {};
  if (name !== undefined) patch.name = String(name).trim();
  if (duration_days !== undefined) patch.duration_days = Number(duration_days);
  if (price_inr !== undefined) patch.price_inr = Number(price_inr);
  if (perks !== undefined) patch.perks = String(perks || "").trim();
  if (active !== undefined) patch.active = Boolean(active);

  const { data, error } = await supabase
    .from("plans")
    .update(patch)
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.json({ plan: data });
});

app.delete("/api/owner/plans/:id", requireOwnerPin, async (req, res) => {
  const { error } = await supabase
    .from("plans")
    .delete()
    .eq("id", req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

// Settings & Industry Variant Management
app.get("/api/owner/settings", requireOwnerPin, async (_req, res) => {
  const settings = await getBusinessSettings();
  res.json({ settings, config: buildPublicConfig(settings) });
});

app.put("/api/owner/settings", requireOwnerPin, async (req, res) => {
  const {
    business_type,
    business_name,
    phone,
    whatsapp_number,
    email,
    address,
    hours,
    maps_url,
    reminder_offsets,
  } = req.body || {};

  const safeType = VERTICALS[business_type] ? business_type : "gym";
  const parsedOffsets = Array.isArray(reminder_offsets)
    ? reminder_offsets.map(Number).filter((n) => Number.isFinite(n))
    : String(reminder_offsets || "3,0,-3")
        .split(",")
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isFinite(n));

  const row = {
    id: 1,
    business_type: safeType,
    business_name:
      String(business_name || "").trim() ||
      getVertical(safeType).terms.defaultBusinessName,
    phone: String(phone || "").trim(),
    whatsapp_number: normalizePhone(whatsapp_number),
    email: String(email || "").trim(),
    address: String(address || "").trim(),
    hours: String(hours || "").trim(),
    maps_url: String(maps_url || "").trim(),
    reminder_offsets: parsedOffsets.length ? parsedOffsets : [3, 0, -3],
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("business_settings")
    .upsert(row, { onConflict: "id" });

  if (error) {
    return res.status(400).json({
      error: `Could not save settings. Have you run supabase/migrations/002_product_upgrade.sql? (${error.message})`,
    });
  }

  const settings = await getBusinessSettings();
  res.json({ ok: true, settings, config: buildPublicConfig(settings) });
});

// Seed default plans for a selected variant
app.post("/api/owner/variant/seed-plans", requireOwnerPin, async (req, res) => {
  const { business_type } = req.body || {};
  const vertical = getVertical(business_type);
  let inserted = 0;
  for (const p of vertical.defaultPlans) {
    const { error } = await supabase
      .from("plans")
      .upsert(
        {
          name: p.name,
          duration_days: p.duration_days,
          price_inr: p.price_inr,
          perks: p.perks,
          active: true,
        },
        { onConflict: "name", ignoreDuplicates: true },
      );
    if (!error) inserted++;
  }
  res.json({ ok: true, variant: vertical.id, seeded: inserted });
});

// CSV Exports
app.get("/api/owner/export/members.csv", requireOwnerPin, async (_req, res) => {
  const settings = await getBusinessSettings();
  const vertical = getVertical(settings.business_type);
  const { data: members } = await supabase
    .from("members")
    .select("*, plans(name, price_inr)")
    .order("created_at", { ascending: false });

  const header = [
    "Name",
    "Phone",
    vertical.terms.customField,
    vertical.terms.plan,
    "Price (INR)",
    "Start Date",
    vertical.terms.expiry,
    "Reminders Sent",
    "Cancelled",
    "Notes",
  ];

  const rows = (members || []).map((m) => [
    m.name,
    `+${m.phone}`,
    m.custom_field || "",
    m.plans?.name || "",
    m.plans?.price_inr || "",
    m.start_date || "",
    m.end_date || "",
    m.reminders_sent || 0,
    m.cancelled ? "Yes" : "No",
    m.notes || "",
  ]);

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${vertical.id}-members.csv"`,
  );
  res.send(csv);
});

app.get("/api/owner/export/payments.csv", requireOwnerPin, async (_req, res) => {
  const settings = await getBusinessSettings();
  const { data: payments } = await supabase
    .from("payments")
    .select("*, members(name, phone), plans(name)")
    .order("paid_at", { ascending: false });

  const header = [
    "Date",
    "Name",
    "Phone",
    "Plan",
    "Amount (INR)",
    "Method",
    "Status",
    "Reference ID",
    "Notes",
  ];

  const rows = (payments || []).map((p) => [
    p.paid_at || "",
    p.members?.name || "",
    p.members?.phone ? `+${p.members.phone}` : "",
    p.plans?.name || "",
    p.amount_inr || 0,
    p.method || "",
    p.status || "",
    p.razorpay_payment_id || "",
    p.notes || "",
  ]);

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${settings.business_type}-payments.csv"`,
  );
  res.send(csv);
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
