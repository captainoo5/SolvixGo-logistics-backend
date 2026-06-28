import axios from 'axios';
import crypto from 'crypto';
import Webhook from '../models/Webhook.js';
import Developer from '../models/Developer.js';
import Rider from '../models/Rider.js';

export const triggerDeveloperWebhook = async (order) => {
  if (!order.developer) {
    return;
  }

  try {
    const developer = await Developer.findById(order.developer);
    if (!developer || !developer.webhookUrl || !developer.webhookSecret) {
      return;
    }

    // Map order status to webhook status
    const statusMap = {
      'Pending': 'pending',
      'Assigned': 'assigned',
      'Picked Up': 'picked_up',
      'In Transit': 'in_transit',
      'Delivered': 'delivered',
      'Cancelled': 'cancelled'
    };

    const webhookStatus = statusMap[order.status] || order.status.toLowerCase();

    // Only send for: assigned, picked_up, in_transit, delivered, cancelled
    if (!['assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled'].includes(webhookStatus)) {
      return;
    }

    let riderName = null;
    if (order.assignedRider) {
      const riderDoc = await Rider.findById(order.assignedRider);
      if (riderDoc) {
        riderName = riderDoc.name;
      }
    }

    const payload = {
      deliveryId: order._id,
      status: webhookStatus,
      riderName,
      timestamp: new Date().toISOString()
    };

    const payloadString = JSON.stringify(payload);
    const signature = crypto
      .createHmac('sha256', developer.webhookSecret)
      .update(payloadString)
      .digest('hex');

    const headers = {
      'Content-Type': 'application/json',
      'X-Solvix-Signature': signature
    };

    let statusCode = null;
    let responseBody = '';
    let success = false;

    try {
      console.log(`[Developer Webhook] Sending to ${developer.webhookUrl}`);
      const res = await axios.post(developer.webhookUrl, payload, { headers, timeout: 5000 });
      statusCode = res.status;
      responseBody = typeof res.data === 'string' ? res.data : JSON.stringify(res.data || '');
      responseBody = responseBody.substring(0, 1000);
      if (res.status >= 200 && res.status < 300) {
        success = true;
      }
    } catch (err) {
      statusCode = err.response?.status || 500;
      responseBody = (err.response?.data ? JSON.stringify(err.response.data) : err.message).substring(0, 1000);
      console.error(`[Developer Webhook] Failed to send: ${err.message}`);
    }

    // Save webhook log in Database
    await Webhook.create({
      developer: developer._id,
      deliveryId: order._id,
      status: webhookStatus,
      webhookUrl: developer.webhookUrl,
      payload,
      signature,
      statusCode,
      responseBody,
      success
    });

  } catch (err) {
    console.error('[Developer Webhook Error]', err);
  }
};
