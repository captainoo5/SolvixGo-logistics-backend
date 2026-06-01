import axios from 'axios';

export const sendWhatsAppNotification = async (phone, message) => {
  const apiKey = process.env.CALLMEBOT_API_KEY;
  if (!apiKey) {
    console.log('[Mock WhatsApp Notification] (No CALLMEBOT_API_KEY configured):');
    console.log(`To Phone: ${phone}`);
    console.log(`Message:\n${message}\n`);
    return;
  }

  // Use business number if configured (Option C), otherwise send to receiver
  const targetRaw = process.env.CALLMEBOT_PHONE || phone;
  const number = targetRaw.replace(/\D/g, ''); // strip non-digits
  const encoded = encodeURIComponent(message);
  const url = `https://api.callmebot.com/whatsapp.php?phone=${number}&text=${encoded}&apikey=${apiKey}`;

  try {
    await axios.get(url);
    console.log(`WhatsApp successfully sent via CallMeBot to ${number}`);
  } catch (err) {
    console.error('CallMeBot WhatsApp notification error:', err.message);
    // Non-fatal — don't crash the order update
  }
};
