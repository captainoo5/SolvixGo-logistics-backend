import UserDevice from '../models/UserDevice.js';
import Notification from '../models/Notification.js';
import { NotificationService } from '../utils/notificationService.js';

// Helper to determine the authenticated user's ID and DB model type
const getUserContext = (req) => {
  if (req.userRole === 'admin' || req.userRole === 'superadmin') {
    return { userId: req.admin.id, userModel: 'Admin' };
  }
  if (req.userRole === 'rider') {
    return { userId: req.rider.id, userModel: 'Rider' };
  }
  if (req.userRole === 'customer') {
    return { userId: req.customer.id, userModel: 'Customer' };
  }
  if (req.userRole === 'developer') {
    return { userId: req.developer.id, userModel: 'Developer' };
  }
  return null;
};

export const getVapidPublicKey = async (req, res) => {
  try {
    const key = NotificationService.getVapidPublicKey();
    res.status(200).json({ success: true, vapidPublicKey: key });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const registerDevice = async (req, res) => {
  try {
    const { platform, deviceToken } = req.body;
    
    if (!platform || !deviceToken) {
      return res.status(400).json({ success: false, message: 'Platform and deviceToken are required' });
    }
    
    if (!['android', 'ios'].includes(platform)) {
      return res.status(400).json({ success: false, message: 'Invalid platform. Must be android or ios' });
    }

    const context = getUserContext(req);
    if (!context) {
      return res.status(401).json({ success: false, message: 'Unauthorized user context' });
    }

    // Upsert the device registration token
    const device = await UserDevice.findOneAndUpdate(
      { userId: context.userId, token: deviceToken },
      {
        userModel: context.userModel,
        platform,
        deviceType: 'mobile',
        isActive: true
      },
      { new: true, upsert: true }
    );

    res.status(200).json({ success: true, message: 'Device token registered successfully', data: device });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const webSubscribe = async (req, res) => {
  try {
    const subscription = req.body;

    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ success: false, message: 'Subscription details are required' });
    }

    const context = getUserContext(req);
    if (!context) {
      return res.status(401).json({ success: false, message: 'Unauthorized user context' });
    }

    const subscriptionString = JSON.stringify(subscription);

    // Upsert web push subscription details
    const device = await UserDevice.findOneAndUpdate(
      { userId: context.userId, token: subscriptionString },
      {
        userModel: context.userModel,
        platform: 'web',
        deviceType: 'browser',
        isActive: true
      },
      { new: true, upsert: true }
    );

    res.status(200).json({ success: true, message: 'Web Push subscription saved successfully', data: device });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getNotifications = async (req, res) => {
  try {
    const context = getUserContext(req);
    if (!context) {
      return res.status(401).json({ success: false, message: 'Unauthorized user context' });
    }

    const notifications = await Notification.find({ userId: context.userId })
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({ success: true, data: notifications });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const context = getUserContext(req);
    if (!context) {
      return res.status(401).json({ success: false, message: 'Unauthorized user context' });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, userId: context.userId },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.status(200).json({ success: true, message: 'Notification marked as read', data: notification });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
