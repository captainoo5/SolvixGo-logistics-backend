import axios from 'axios';
import crypto from 'crypto';

export const sendWebhookNotification = async (partner, payload) => {
  if (!partner.webhookUrl || !partner.webhookSecret) {
    return;
  }

  const payloadString = JSON.stringify(payload);
  const signature = crypto
    .createHmac('sha256', partner.webhookSecret)
    .update(payloadString)
    .digest('hex');

  const headers = {
    'Content-Type': 'application/json',
    'X-SolvixGo-Signature': signature
  };

  let delay = 1000;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      console.log(`[Webhook] Sending payload to ${partner.webhookUrl}, attempt ${attempt}`);
      const res = await axios.post(partner.webhookUrl, payload, { headers, timeout: 5000 });
      if (res.status >= 200 && res.status < 300) {
        console.log(`[Webhook] Successfully delivered to ${partner.webhookUrl} with status ${res.status}`);
        return;
      }
    } catch (err) {
      console.error(`[Webhook] Attempt ${attempt} failed: ${err.message}`);
    }

    if (attempt < 3) {
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 2;
    }
  }
  console.error(`[Webhook] Failed to deliver payload to ${partner.webhookUrl} after 3 attempts`);
};
