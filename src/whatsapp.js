const GRAPH_VERSION = 'v21.0';

function getEndpoint() {
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  return `https://graph.facebook.com/${GRAPH_VERSION}/${phoneId}/messages`;
}

async function callWhatsAppApi(payload) {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
    console.warn('WhatsApp credentials not configured; skipping send.');
    return { skipped: true };
  }

  const res = await fetch(getEndpoint(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
  });

  const data = await res.json();
  if (!res.ok) {
    console.error('WhatsApp API error:', JSON.stringify(data));
    throw new Error(data?.error?.message || 'WhatsApp API request failed');
  }
  return data;
}

export async function sendText(to, body) {
  return callWhatsAppApi({
    to,
    type: 'text',
    text: { preview_url: true, body },
  });
}

export async function sendButtons(to, bodyText, buttons) {
  // WhatsApp allows max 3 reply buttons per interactive message, 20 char title max
  const formatted = buttons.slice(0, 3).map((b) => ({
    type: 'reply',
    reply: { id: b.id, title: String(b.title || '').slice(0, 20) },
  }));

  return callWhatsAppApi({
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: { buttons: formatted },
    },
  });
}

export async function sendPlanList(
  to,
  bodyText,
  plans,
  { buttonLabel = 'Choose Plan', sectionTitle = 'Available Plans' } = {},
) {
  const rows = plans.slice(0, 10).map((p) => ({
    id: `PAY_PLAN:${p.id}`,
    title: String(p.name || 'Plan').slice(0, 24),
    description: `Rs.${p.price_inr} for ${p.duration_days} days`.slice(0, 72),
  }));

  if (rows.length === 0) {
    return sendText(
      to,
      'No active plans are configured right now. Please reply here and our team will assist you.',
    );
  }

  return callWhatsAppApi({
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: bodyText },
      action: {
        button: String(buttonLabel).slice(0, 20),
        sections: [{ title: String(sectionTitle).slice(0, 24), rows }],
      },
    },
  });
}

export async function sendReminderTemplate(
  to,
  name,
  planName,
  expiryDate,
  renewUrl,
  templateNameOverride,
) {
  const templateName =
    process.env.WHATSAPP_REMINDER_TEMPLATE ||
    templateNameOverride ||
    'gym_due_reminder';
  return callWhatsAppApi({
    to,
    type: 'template',
    template: {
      name: templateName,
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: String(name || 'Customer') },
            { type: 'text', text: String(planName || 'Membership') },
            { type: 'text', text: String(expiryDate || 'soon') },
            { type: 'text', text: String(renewUrl) },
          ],
        },
      ],
    },
  });
}
