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
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...payload })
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
    text: { preview_url: true, body }
  });
}

export async function sendButtons(to, bodyText, buttons) {
  // WhatsApp allows max 3 reply buttons per interactive message
  const formatted = buttons.slice(0, 3).map((b) => ({
    type: 'reply',
    reply: { id: b.id, title: b.title.slice(0, 20) }
  }));

  return callWhatsAppApi({
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: { buttons: formatted }
    }
  });
}

export async function sendPlanList(to, bodyText, plans) {
  const rows = plans.slice(0, 10).map((p) => ({
    id: `PAY_PLAN:${p.id}`,
    title: p.name.slice(0, 24),
    description: `Rs.${p.price_inr} for ${p.duration_days} days`.slice(0, 72)
  }));

  return callWhatsAppApi({
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: bodyText },
      action: {
        button: 'Choose Plan',
        sections: [{ title: 'Gym Memberships', rows }]
      }
    }
  });
}

export async function sendReminderTemplate(to, name, planName, expiryDate, renewUrl) {
  const templateName = process.env.WHATSAPP_REMINDER_TEMPLATE || 'gym_due_reminder';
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
            { type: 'text', text: name },
            { type: 'text', text: planName },
            { type: 'text', text: expiryDate },
            { type: 'text', text: renewUrl }
          ]
        }
      ]
    }
  });
}
