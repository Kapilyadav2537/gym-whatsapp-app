/**
 * Environment Variable & Integration Health Check
 *
 * Usage:
 *   node test-env.js            # Full check (presence, format, + read-only live API checks)
 *   node test-env.js --offline  # Presence & format checks only (no network calls)
 *
 * Never prints secret values and performs only read-only checks (no messages sent,
 * no payment links created, no database records modified).
 */

import "dotenv/config";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { VERTICALS } from "./src/config/verticals.js";
import { verifyRazorpaySignature } from "./src/razorpay.js";

const OFFLINE = process.argv.includes("--offline");
const FETCH_TIMEOUT_MS = 10_000;

const PLACEHOLDER_PATTERNS = [
  /^change_this/i,
  /^replace_with/i,
  /^your[_-]/i,
  /your-app\.onrender\.com/i,
  /your-project-ref\.supabase\.co/i,
  /owner@yourdomain\.com/i,
  /98X{4,}/i,
  /Your locality, city/i,
];

const results = [];

function record(group, name, status, detail = "") {
  results.push({ group, name, status, detail });
  const badge =
    status === "PASS"
      ? "✅ PASS"
      : status === "WARN"
        ? "⚠️  WARN"
        : status === "SKIP"
          ? "⏭️  SKIP"
          : "❌ FAIL";
  const suffix = detail ? ` — ${detail}` : "";
  console.log(`${badge}  [${group}] ${name}${suffix}`);
}

function isPlaceholder(val) {
  return PLACEHOLDER_PATTERNS.some((re) => re.test(val));
}

function isValidUrl(val) {
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function checkVar(group, name, { required = true, validate } = {}) {
  const raw = process.env[name];
  const val = typeof raw === "string" ? raw.trim() : "";

  if (!val) {
    record(
      group,
      name,
      required ? "FAIL" : "WARN",
      required ? "missing or empty" : "not set (optional)",
    );
    return null;
  }

  if (isPlaceholder(val)) {
    record(
      group,
      name,
      required ? "FAIL" : "WARN",
      "still using example placeholder value",
    );
    return null;
  }

  if (validate) {
    const issue = validate(val);
    if (issue) {
      record(group, name, required ? "FAIL" : "WARN", issue);
      return null;
    }
  }

  record(group, name, "PASS", `set (${val.length} chars)`);
  return val;
}

async function testSupabase(url, serviceRoleKey) {
  const group = "Supabase Live";
  if (OFFLINE) {
    record(group, "Connection & tables", "SKIP", "--offline flag passed");
    return;
  }
  if (!url || !serviceRoleKey) {
    record(group, "Connection & tables", "SKIP", "missing credentials");
    return;
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const requiredTables = ["plans", "members", "payments", "message_logs"];
  for (const table of requiredTables) {
    try {
      const { error } = await supabase.from(table).select("*").limit(1);
      if (error) {
        record(group, `Table: ${table}`, "FAIL", error.message);
      } else {
        record(group, `Table: ${table}`, "PASS", "reachable");
      }
    } catch (err) {
      record(group, `Table: ${table}`, "FAIL", err.message);
    }
  }

  // Optional table added by supabase/migrations/002_product_upgrade.sql
  try {
    const { error } = await supabase
      .from("business_settings")
      .select("id")
      .eq("id", 1)
      .maybeSingle();
    if (error) {
      record(
        group,
        "Table: business_settings",
        "WARN",
        `not ready (${error.message}) — run supabase/migrations/002_product_upgrade.sql`,
      );
    } else {
      record(group, "Table: business_settings", "PASS", "reachable");
    }
  } catch (err) {
    record(group, "Table: business_settings", "WARN", err.message);
  }
}

async function testWhatsApp(token, phoneNumberId) {
  const group = "WhatsApp Live";
  if (OFFLINE) {
    record(group, "Graph API phone lookup", "SKIP", "--offline flag passed");
    return;
  }
  if (!token || !phoneNumberId) {
    record(group, "Graph API phone lookup", "SKIP", "missing credentials");
    return;
  }

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name,quality_rating`;
  try {
    const res = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const data = await res.json();
    if (!res.ok) {
      record(
        group,
        "Graph API phone lookup",
        "FAIL",
        data?.error?.message || `HTTP ${res.status}`,
      );
      return;
    }
    const info = [
      data.verified_name,
      data.display_phone_number,
      data.quality_rating ? `quality: ${data.quality_rating}` : null,
    ]
      .filter(Boolean)
      .join(", ");
    record(group, "Graph API phone lookup", "PASS", info || "authenticated");
  } catch (err) {
    record(group, "Graph API phone lookup", "FAIL", err.message);
  }
}

async function testRazorpay(keyId, keySecret) {
  const group = "Razorpay Live";
  if (OFFLINE) {
    record(group, "API auth check", "SKIP", "--offline flag passed");
    return;
  }
  if (!keyId || !keySecret) {
    record(group, "API auth check", "SKIP", "missing credentials");
    return;
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  try {
    const res = await fetch("https://api.razorpay.com/v1/payment_links?count=1", {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const data = await res.json();
    if (!res.ok) {
      record(
        group,
        "API auth check",
        "FAIL",
        data?.error?.description || `HTTP ${res.status}`,
      );
      return;
    }
    const mode = keyId.startsWith("rzp_live_") ? "LIVE mode" : "TEST mode";
    record(group, "API auth check", "PASS", `authenticated (${mode})`);
  } catch (err) {
    record(group, "API auth check", "FAIL", err.message);
  }
}

function testWebhookSecrets(metaAppSecret, razorpayWebhookSecret) {
  const group = "Signature Self-Test";

  if (metaAppSecret) {
    const sample = Buffer.from('{"test":true}', "utf8");
    const sig =
      "sha256=" +
      crypto.createHmac("sha256", metaAppSecret).update(sample).digest("hex");
    record(
      group,
      "Meta HMAC-SHA256",
      sig.startsWith("sha256=") && sig.length === 71 ? "PASS" : "FAIL",
      "signing works",
    );
  } else {
    record(group, "Meta HMAC-SHA256", "SKIP", "META_APP_SECRET missing");
  }

  if (razorpayWebhookSecret) {
    const sample = Buffer.from('{"event":"test"}', "utf8");
    const validSig = crypto
      .createHmac("sha256", razorpayWebhookSecret)
      .update(sample)
      .digest("hex");
    const acceptsValid = verifyRazorpaySignature(sample, validSig);
    const rejectsBad = !verifyRazorpaySignature(sample, "bad_signature");
    record(
      group,
      "Razorpay HMAC-SHA256",
      acceptsValid && rejectsBad ? "PASS" : "FAIL",
      acceptsValid && rejectsBad
        ? "accepts valid, rejects invalid"
        : "signature verifier failed",
    );
  } else {
    record(
      group,
      "Razorpay HMAC-SHA256",
      "SKIP",
      "RAZORPAY_WEBHOOK_SECRET missing",
    );
  }
}

async function main() {
  console.log(
    `\nRunning environment variable checks${OFFLINE ? " (offline mode)" : ""}...\n`,
  );

  // 1. Core / App
  checkVar("Core", "PORT", {
    required: false,
    validate: (v) => {
      const n = Number(v);
      return Number.isInteger(n) && n >= 1 && n <= 65535
        ? null
        : "must be a port number between 1 and 65535";
    },
  });
  checkVar("Core", "APP_BASE_URL", {
    required: false,
    validate: (v) => (isValidUrl(v) ? null : "must be a valid http(s) URL"),
  });
  checkVar("Core", "OWNER_PIN", {
    required: true,
    validate: (v) => (v.length >= 4 ? null : "too short (use at least 4 chars)"),
  });
  checkVar("Core", "CRON_SECRET", {
    required: true,
    validate: (v) =>
      v.length >= 16 ? null : "too short (recommend 48 hex chars)",
  });

  // 2. Branding / Variant defaults
  const validVerticalIds = Object.keys(VERTICALS);
  checkVar("Branding", "BUSINESS_TYPE", {
    required: false,
    validate: (v) =>
      validVerticalIds.includes(v)
        ? null
        : `invalid type (expected one of: ${validVerticalIds.join(", ")})`,
  });
  checkVar("Branding", "BUSINESS_NAME", { required: false });
  checkVar("Branding", "BUSINESS_PHONE", { required: false });
  checkVar("Branding", "BUSINESS_WHATSAPP_NUMBER", {
    required: false,
    validate: (v) =>
      /^\d{10,15}$/.test(v.replace(/\D/g, ""))
        ? null
        : "should contain 10-15 digits",
  });
  checkVar("Branding", "BUSINESS_EMAIL", {
    required: false,
    validate: (v) =>
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "invalid email format",
  });
  checkVar("Branding", "BUSINESS_ADDRESS", { required: false });
  checkVar("Branding", "BUSINESS_HOURS", { required: false });
  checkVar("Branding", "BUSINESS_MAPS_URL", {
    required: false,
    validate: (v) => (isValidUrl(v) ? null : "must be a valid http(s) URL"),
  });

  // 3. Supabase
  const supabaseUrl = checkVar("Supabase", "SUPABASE_URL", {
    required: true,
    validate: (v) => (isValidUrl(v) ? null : "must be a valid https URL"),
  });
  const supabaseKey = checkVar("Supabase", "SUPABASE_SERVICE_ROLE_KEY", {
    required: true,
  });

  // 4. WhatsApp / Meta
  const whatsappToken = checkVar("WhatsApp", "WHATSAPP_TOKEN", {
    required: true,
  });
  const whatsappPhoneId = checkVar("WhatsApp", "WHATSAPP_PHONE_NUMBER_ID", {
    required: true,
    validate: (v) => (/^\d+$/.test(v) ? null : "should contain digits only"),
  });
  checkVar("WhatsApp", "WHATSAPP_VERIFY_TOKEN", { required: true });
  checkVar("WhatsApp", "WHATSAPP_REMINDER_TEMPLATE", { required: false });
  const metaAppSecret = checkVar("WhatsApp", "META_APP_SECRET", {
    required: true,
  });

  // 5. Razorpay
  const razorpayKeyId = checkVar("Razorpay", "RAZORPAY_KEY_ID", {
    required: true,
    validate: (v) =>
      /^rzp_(test|live)_/.test(v)
        ? null
        : "must start with rzp_test_ or rzp_live_",
  });
  const razorpayKeySecret = checkVar("Razorpay", "RAZORPAY_KEY_SECRET", {
    required: true,
  });
  const razorpayWebhookSecret = checkVar("Razorpay", "RAZORPAY_WEBHOOK_SECRET", {
    required: true,
  });

  // 6. Signature self-tests
  testWebhookSecrets(metaAppSecret, razorpayWebhookSecret);

  // 7. Read-only live API checks
  await Promise.all([
    testSupabase(supabaseUrl, supabaseKey),
    testWhatsApp(whatsappToken, whatsappPhoneId),
    testRazorpay(razorpayKeyId, razorpayKeySecret),
  ]);

  // Summary
  const counts = { PASS: 0, WARN: 0, FAIL: 0, SKIP: 0 };
  for (const r of results) counts[r.status]++;

  console.log(
    `\nSummary: ${counts.PASS} passed, ${counts.WARN} warnings, ${counts.FAIL} failed, ${counts.SKIP} skipped\n`,
  );

  if (counts.FAIL > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Unexpected error running env tests:", err);
  process.exitCode = 1;
});
