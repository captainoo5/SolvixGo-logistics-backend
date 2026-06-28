import Order from '../models/Order.js';
import { triggerDeveloperWebhook } from '../utils/developerWebhook.js';
import { NotificationService } from '../utils/notificationService.js';

// Create delivery order
export const createDeveloperOrder = async (req, res, next) => {
  try {
    const {
      pickupName,
      pickupAddress,
      receiverName,
      receiverPhone,
      deliveryAddress,
      packageDescription,
      paymentType
    } = req.body;

    if (!pickupName || !pickupAddress || !receiverName || !receiverPhone || !deliveryAddress || !packageDescription || !paymentType) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields: pickupName, pickupAddress, receiverName, receiverPhone, deliveryAddress, packageDescription, paymentType' });
    }

    let paymentMethod = 'Cash';
    const cleanPay = paymentType.toString().toLowerCase();
    if (cleanPay.includes('transfer')) {
      paymentMethod = 'Transfer';
    } else if (cleanPay.includes('weekly')) {
      paymentMethod = 'Weekly Plan';
    } else if (cleanPay.includes('monthly')) {
      paymentMethod = 'Monthly Plan';
    } else if (['cash', 'transfer', 'weekly plan', 'monthly plan'].includes(cleanPay)) {
      paymentMethod = paymentType;
    }

    const orderData = {
      customerName: pickupName,
      customerPhone: req.developer.phone || '0000000000',
      receiverPhone,
      pickupAddress,
      dropoffAddress: deliveryAddress,
      itemDescription: packageDescription,
      distanceZone: 'Short',
      basePrice: 500,
      paymentMethod,
      developer: req.developer._id,
      source: 'developer_api',
      createdBy: { role: 'developer', id: req.developer._id },
      status: 'Pending',
      statusHistory: [
        { status: 'Pending', updatedBy: `developer:${req.developer._id}` }
      ]
    };

    const order = await Order.create(orderData);

    // Notify Admins
    NotificationService.notifyAdmins(order).catch(err => console.error('Admin notification failed:', err.message));

    // Emit Socket Event to Admin room
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:new', { order });
    }

    // Trigger initial Webhook status check (optional, but good for pending status if needed)
    // The requirement only lists: assigned, picked_up, in_transit, delivered, cancelled
    // So pending is not sent.

    res.status(201).json({
      success: true,
      data: {
        deliveryId: order._id,
        status: order.status,
        pickupName: order.customerName,
        pickupAddress: order.pickupAddress,
        receiverName: order.customerPhone, // receiverName mapping
        receiverPhone: order.receiverPhone,
        deliveryAddress: order.dropoffAddress,
        packageDescription: order.itemDescription,
        createdAt: order.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
};

// Track delivery status
export const getDeveloperOrderById = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, developer: req.developer._id })
      .populate('assignedRider', 'name');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Delivery order not found' });
    }

    res.json({
      success: true,
      data: {
        deliveryId: order._id,
        status: order.status,
        riderName: order.assignedRider ? order.assignedRider.name : null,
        pickupAddress: order.pickupAddress,
        deliveryAddress: order.dropoffAddress,
        createdAt: order.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
};

// Cancel delivery order
export const cancelDeveloperOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, developer: req.developer._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Delivery order not found' });
    }

    if (order.status === 'Delivered') {
      return res.status(400).json({ success: false, message: 'Cannot cancel a delivered order' });
    }

    if (order.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Order is already cancelled' });
    }

    order.status = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      updatedBy: `developer:${req.developer._id}`
    });

    await order.save();

    // Trigger Developer webhook cancellation immediately
    await triggerDeveloperWebhook(order);

    // Socket Events
    const io = req.app.get('io');
    if (io) {
      if (order.assignedRider) {
        io.to(`rider-${order.assignedRider}`).emit('order:cancelled', { orderId: order._id });
      }
      io.to('admin-room').emit('order:status_updated', {
        orderId: order._id,
        status: 'Cancelled',
        riderId: null
      });
    }

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      data: {
        deliveryId: order._id,
        status: order.status
      }
    });
  } catch (err) {
    next(err);
  }
};
