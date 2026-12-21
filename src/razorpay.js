import crypto from 'node:crypto';

export async function createPaymentLink({
  amountInr,
  member,
  plan,
  businessName = 'Membership',
}) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error('Razorpay credentials are not configured');
  }

  const cleanPhone = String(member.phone || '').replace(/\D/g, '');
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const payload = {
    amount: Math.round(Number(amountInr) * 100), // paise
    currency: 'INR',
    accept_partial: false,
    description: `${plan.name} (${plan.duration_days} days) - ${businessName}`.slice(0, 255),
    customer: {
      name: member.name || 'Customer',
      contact: cleanPhone ? `+${cleanPhone}` : undefined,
    },
    notify: { sms: false, email: false },
    reminder_enable: false,
    notes: {
      member_id: member.id,
      plan_id: plan.id,
    },
  };

  const res = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    console.error('Razorpay error:', JSON.stringify(data));
    throw new Error(
      data?.error?.description || 'Failed to create Razorpay payment link',
    );
  }

  return {
    id: data.id,
    shortUrl: data.short_url,
  };
}

export function verifyRazorpaySignature(rawBodyBuffer, signatureHeader) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signatureHeader || !rawBodyBuffer) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBodyBuffer)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signatureHeader), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
