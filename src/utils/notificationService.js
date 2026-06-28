import admin from 'firebase-admin';
import webPush from 'web-push';
import mongoose from 'mongoose';
import UserDevice from '../models/UserDevice.js';
import Notification from '../models/Notification.js';

let ioInstance = null;

// Generate keys if not configured (to help with testing!)
let vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
let vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (!vapidPublicKey || !vapidPrivateKey) {
  try {
    const keys = webPush.generateVAPIDKeys();
    vapidPublicKey = keys.publicKey;
    vapidPrivateKey = keys.privateKey;
    console.log('\n======================================================');
    console.log('[WebPush VAPID Keys Auto-Generated for Development]');
    console.log(`VAPID_PUBLIC_KEY=${vapidPublicKey}`);
    console.log(`VAPID_PRIVATE_KEY=${vapidPrivateKey}`);
    console.log('======================================================\n');
  } catch (err) {
    console.error('Failed to generate VAPID keys:', err.message);
  }
}

// Initialize Web Push
let webPushInitialized = false;
if (vapidPublicKey && vapidPrivateKey) {
  try {
    webPush.setVapidDetails(
      process.env.VAPID_EMAIL || 'mailto:support@solvixgo.com',
      vapidPublicKey,
      vapidPrivateKey
    );
    webPushInitialized = true;
  } catch (err) {
    console.error('[WebPush Error] Failed to set VAPID details:', err.message);
  }
}

// Initialize Firebase Admin (FCM)
let fcmInitialized = false;
try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    fcmInitialized = true;
  }
} catch (err) {
  console.error('[FCM Error] Failed to initialize Firebase Admin:', err.message);
}

export const NotificationService = {
  setIo(io) {
    ioInstance = io;
  },

  getVapidPublicKey() {
    return vapidPublicKey;
  },

  async sendPushNotification(userId, userModel, { title, message, type, data = {} }) {
    console.log(`[NotificationService] Dispatching notification for user: ${userId} (${userModel})`);

    // 1. Save notification record in database
    const notification = await Notification.create({
      userId,
      userModel,
      title,
      message,
      type,
      data
    });

    // 2. Real-time in-app notification using Socket.IO if available
    if (ioInstance) {
      const socketPayload = {
        _id: notification._id,
        title,
        message,
        type,
        data,
        createdAt: notification.createdAt
      };

      if (userModel === 'Admin') {
        ioInstance.to('admin-room').emit('notification:new', socketPayload);
      } else if (userModel === 'Rider') {
        ioInstance.to(`rider-${userId}`).emit('notification:new', socketPayload);
      } else if (userModel === 'Customer') {
        ioInstance.to(`customer-${userId}`).emit('notification:new', socketPayload);
      }
      console.log(`[NotificationService] Emitted socket event to ${userModel} room`);
    }

    // 3. Find user's active devices
    const devices = await UserDevice.find({ userId, isActive: true });
    if (devices.length === 0) {
      console.log(`[NotificationService] No active registered devices for user ${userId}`);
      return notification;
    }

    // Send to active devices
    for (const device of devices) {
      if (device.platform === 'web') {
        // Send Web Push notification
        if (!webPushInitialized) {
          console.log(`[NotificationService] Web Push mock delivery to device ${device._id}: Title="${title}"`);
          continue;
        }

        try {
          const subscription = JSON.parse(device.token);
          await webPush.sendNotification(
            subscription,
            JSON.stringify({ title, message, type, data })
          );
          console.log(`[NotificationService] Web Push delivered to device ${device._id}`);
        } catch (err) {
          console.error(`[NotificationService] Web Push failed for device ${device._id}:`, err.message);
          // Deactivate failed subscription (410 Gone / 404 Not Found)
          if (err.statusCode === 410 || err.statusCode === 404) {
            device.isActive = false;
            await device.save();
            console.log(`[NotificationService] Deactivated invalid Web Push subscription device ${device._id}`);
          }
        }
      } else {
        // Send FCM notification for Android / iOS
        if (!fcmInitialized) {
          console.log(`[NotificationService] FCM mock delivery to device ${device._id} (${device.platform}): Title="${title}"`);
          continue;
        }

        try {
          const messagePayload = {
            token: device.token,
            notification: { title, body: message },
            data: {
              type,
              payload: JSON.stringify(data)
            }
          };

          await admin.messaging().send(messagePayload);
          console.log(`[NotificationService] FCM delivered to device ${device._id}`);
        } catch (err) {
          console.error(`[NotificationService] FCM failed for device ${device._id}:`, err.message);
          // Deactivate invalid FCM registration token
          if (
            err.code === 'messaging/registration-token-not-registered' ||
            err.code === 'messaging/invalid-registration-token'
          ) {
            device.isActive = false;
            await device.save();
            console.log(`[NotificationService] Deactivated invalid FCM token device ${device._id}`);
          }
        }
      }
    }

    return notification;
  },

  async notifyAdmins(order) {
    try {
      const Admin = mongoose.model('Admin');
      const activeAdmins = await Admin.find({ isActive: true });
      
      const payload = {
        title: 'New Delivery Request',
        message: 'A new delivery request requires approval.',
        type: 'NEW_ORDER',
        data: {
          orderId: order._id.toString()
        }
      };

      for (const admin of activeAdmins) {
        await this.sendPushNotification(admin._id, 'Admin', payload);
      }
      console.log(`[NotificationService] Dispatched NEW_ORDER to ${activeAdmins.length} active admins`);
    } catch (err) {
      console.error('[NotificationService] Error notifying admins:', err.message);
    }
  },

  async notifyRider(riderId, order) {
    try {
      await this.sendPushNotification(riderId, 'Rider', {
        title: 'New Delivery Assigned',
        message: 'You have a new delivery task.',
        type: 'DELIVERY_ASSIGNED',
        data: {
          orderId: order._id.toString()
        }
      });
      console.log(`[NotificationService] Dispatched DELIVERY_ASSIGNED to rider ${riderId}`);
    } catch (err) {
      console.error('[NotificationService] Error notifying rider:', err.message);
    }
  },

  async notifyCustomer(order) {
    try {
      let title = 'Order Update';
      let message = `Your delivery status has been updated to ${order.status}.`;
      
      switch (order.status) {
        case 'Assigned':
          title = 'Order Assigned';
          message = 'Your order has been assigned to a rider.';
          break;
        case 'Picked Up':
          title = 'Order Picked Up';
          message = 'Your package has been picked up by the rider.';
          break;
        case 'In Transit':
          title = 'Order In Transit';
          message = 'Your package is on its way to the destination.';
          break;
        case 'Delivered':
          title = 'Order Delivered';
          message = 'Your package has been successfully delivered.';
          break;
        case 'Cancelled':
          title = 'Order Cancelled';
          message = 'Your delivery order has been cancelled.';
          break;
      }

      const payload = {
        title,
        message,
        type: 'STATUS_UPDATE',
        data: {
          orderId: order._id.toString(),
          status: order.status
        }
      };

      // Notify standard customer
      if (order.customerId) {
        await this.sendPushNotification(order.customerId, 'Customer', payload);
      } else if (order.createdBy && order.createdBy.role === 'customer') {
        await this.sendPushNotification(order.createdBy.id, 'Customer', payload);
      }

      // Notify developer
      if (order.developer) {
        await this.sendPushNotification(order.developer, 'Developer', payload);
      }
      console.log(`[NotificationService] Dispatched STATUS_UPDATE (${order.status}) to order participants`);
    } catch (err) {
      console.error('[NotificationService] Error notifying customer:', err.message);
    }
  }
};
