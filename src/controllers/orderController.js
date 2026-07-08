import Order from '../models/Order.js';
import Rider from '../models/Rider.js';
import Partner from '../models/Partner.js';
import PartnerBilling from '../models/PartnerBilling.js';
import { NotificationService } from '../utils/notificationService.js';
import { generateTrackingId } from '../utils/generateTrackingId.js';
import { sendWhatsAppNotification } from '../utils/whatsapp.js';
import { sendWebhookNotification } from '../utils/webhook.js';
import { triggerDeveloperWebhook } from '../utils/developerWebhook.js';

// Helper to trigger partner webhook notifications on status changes
const triggerWebhookIfPartnerOrder = async (order) => {
  if (!order.partner) return;
  try {
    const partner = await Partner.findById(order.partner);
    if (!partner || partner.integrationType !== 'api' || !partner.webhookUrl) return;

    let rider = null;
    if (order.assignedRider) {
      const riderDoc = await Rider.findById(order.assignedRider);
      if (riderDoc) {
        rider = {
          id: riderDoc._id,
          name: riderDoc.name,
          phone: riderDoc.phone,
          riderCode: riderDoc.riderCode
        };
      }
    }

    const payload = {
      orderId: order._id,
      reference: order.reference || null,
      status: order.status,
      timestamp: new Date(),
      rider
    };

    sendWebhookNotification(partner, payload);
  } catch (err) {
    console.error('[Webhook] Error triggering webhook status update:', err.message);
  }
};

// Helper to calculate base price based on zone
const getBasePrice = (zone) => {
  if (zone === 'Short') return 500;
  if (zone === 'Medium') return 700;
  if (zone === 'Long') return 1000;
  const parsed = Number(zone);
  if (!isNaN(parsed) && parsed >= 0) return parsed;
  return 500;
};

// Helper to build WhatsApp message
const buildInTransitMessage = (order) => {
  let msg = `🚴 *SOLVIX GO — Order Update*

Your parcel is now *ON THE WAY* to you!

📦 *Tracking ID:* ${order.trackingId}
🔗 *Track your order:* https://solvixgo.com/#track`;

  if (order.recipientOtp) {
    msg += `\n🔑 *Delivery OTP:* ${order.recipientOtp}`;
  }

  msg += `\n\nQuestions? Call us: 07079018011
*Fast • Safe • Reliable — SOLVIX GO*`;
  return msg;
};

// Create Order
export const createOrder = async (req, res, next) => {
  try {
    const {
      customerName,
      customerPhone,
      receiverPhone,
      pickupAddress,
      dropoffAddress,
      itemDescription,
      distanceZone,
      paymentMethod,
      partner,
      notes
    } = req.body;

    if (!customerName || !customerPhone || !receiverPhone || !pickupAddress || !dropoffAddress || !itemDescription || !distanceZone || !paymentMethod) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    // Secure Pricing: Standard customers must not set custom price parameters
    if (req.customer && !['Short', 'Medium', 'Long'].includes(distanceZone)) {
      return res.status(400).json({ success: false, message: 'Invalid distance zone. Customer requests must be Short, Medium, or Long.' });
    }

    if (['Weekly Plan', 'Monthly Plan'].includes(paymentMethod) && !partner) {
      return res.status(400).json({ success: false, message: 'Partner field is required for billing plans' });
    }

    const basePrice = getBasePrice(distanceZone);
    const orderData = {
      customerName,
      customerPhone,
      receiverPhone,
      pickupAddress,
      dropoffAddress,
      itemDescription,
      distanceZone,
      basePrice,
      paymentMethod,
      partner: partner || undefined,
      notes
    };

    let order;

    if (req.rider) {
      // Created by rider directly
      orderData.createdBy = { role: 'rider', id: req.rider.id };
      orderData.assignedRider = req.rider.id;
      orderData.assignedAt = new Date();
      orderData.status = 'Picked Up';
      
      // Generate tracking ID immediately
      const trackingId = await generateTrackingId(req.rider.riderCode);
      orderData.trackingId = trackingId;
      orderData.trackingIdGeneratedAt = new Date();

      orderData.statusHistory = [
        { status: 'Pending', updatedBy: `rider:${req.rider.id}` },
        { status: 'Assigned', updatedBy: `rider:${req.rider.id}` },
        { status: 'Picked Up', updatedBy: `rider:${req.rider.id}` }
      ];

      order = await Order.create(orderData);
    } else if (req.customer) {
      // Created by customer directly
      orderData.createdBy = { role: 'customer', id: req.customer.id };
      orderData.customerId = req.customer.id;
      orderData.status = 'Pending';
      orderData.source = 'app_customer';
      orderData.statusHistory = [
        { status: 'Pending', updatedBy: `customer:${req.customer.id}` }
      ];

      order = await Order.create(orderData);
    } else if (req.admin) {
      // Created by admin
      orderData.createdBy = { role: req.userRole, id: req.admin.id };
      orderData.status = 'Pending';
      orderData.statusHistory = [
        { status: 'Pending', updatedBy: `admin:${req.admin.id}` }
      ];

      order = await Order.create(orderData);
    } else {
      // Fallback
      orderData.createdBy = { role: req.userRole || 'admin', id: req.admin?.id || req.developer?.id || null };
      orderData.status = 'Pending';
      orderData.statusHistory = [
        { status: 'Pending', updatedBy: 'system' }
      ];

      order = await Order.create(orderData);
    }

    // Emit Socket Event
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:new', { order });
    }

    if (order.status === 'Pending') {
      NotificationService.notifyAdmins(order).catch(err => console.error('Admin notification failed:', err.message));
    }

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Get all orders (with filters)
export const getOrders = async (req, res, next) => {
  try {
    const { status, rider, partner, paymentMethod, date } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (rider) filter.assignedRider = rider;
    if (partner) filter.partner = partner;
    if (paymentMethod) filter.paymentMethod = paymentMethod;

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      filter.createdAt = { $gte: start, $lte: end };
    }

    const orders = await Order.find(filter)
      .populate('assignedRider', 'name phone username riderCode')
      .populate('partner', 'name website')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    next(err);
  }
};

// Get rider's own orders
export const getRiderOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      assignedRider: req.rider.id,
      status: { $ne: 'Cancelled' }
    })
      .populate('partner', 'name website')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    next(err);
  }
};

// Get single order detail
export const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('assignedRider', 'name phone username riderCode')
      .populate('partner', 'name website');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Access control: Rider can only view their assigned orders
    if (req.rider && order.assignedRider && order.assignedRider._id.toString() !== req.rider.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: You cannot access this order' });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Assign/Reassign Rider
export const assignRider = async (req, res, next) => {
  try {
    const { riderId } = req.body;
    if (!riderId) {
      return res.status(400).json({ success: false, message: 'Rider ID is required' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (['Delivered', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ success: false, message: `Cannot assign rider to a ${order.status} order` });
    }

    const rider = await Rider.findById(riderId);
    if (!rider || !rider.isActive) {
      return res.status(400).json({ success: false, message: 'Active rider not found' });
    }

    const previousRiderId = order.assignedRider;
    order.assignedRider = rider._id;
    order.assignedAt = new Date();
    order.status = 'Assigned';
    order.statusHistory.push({
      status: 'Assigned',
      updatedBy: `admin:${req.admin.id}`
    });

    await order.save();

    // Push Notifications
    NotificationService.notifyRider(rider._id, order).catch(err => console.error('Rider notification failed:', err.message));
    NotificationService.notifyCustomer(order).catch(err => console.error('Customer notification failed:', err.message));

    // Trigger Partner & Developer Webhooks
    triggerWebhookIfPartnerOrder(order);
    triggerDeveloperWebhook(order);

    // Socket Events
    const io = req.app.get('io');
    if (io) {
      // Notify assigned rider
      io.to(`rider-${rider._id}`).emit('order:assigned', { order });
      
      // Notify old rider if reassigned
      if (previousRiderId && previousRiderId.toString() !== rider._id.toString()) {
        io.to(`rider-${previousRiderId}`).emit('order:cancelled', { orderId: order._id });
      }

      // Notify admin panel
      io.to('admin-room').emit('order:status_updated', {
        orderId: order._id,
        status: 'Assigned',
        riderId: rider._id
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Update Order Status (Rider only)
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!status || !['Picked Up', 'In Transit', 'Delivered'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.assignedRider || order.assignedRider.toString() !== req.rider.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: You are not assigned to this order' });
    }

    if (order.status === 'Cancelled' || order.status === 'Delivered') {
      return res.status(400).json({ success: false, message: `Cannot update a ${order.status} order` });
    }

    // Generate tracking ID on Picked Up
    if (status === 'Picked Up' && !order.trackingId) {
      const trackingId = await generateTrackingId(req.rider.riderCode);
      order.trackingId = trackingId;
      order.trackingIdGeneratedAt = new Date();
    }

    // Trigger WhatsApp notification on In Transit
    if (status === 'In Transit') {
      if (!order.recipientOtp) {
        order.recipientOtp = Math.floor(1000 + Math.random() * 9000).toString();
      }
      const msg = buildInTransitMessage(order);
      // Fire and forget
      sendWhatsAppNotification(order.receiverPhone, msg);
    }

    // Aggregate to billing cycle if payment method is plan on Delivered
    if (status === 'Delivered') {
      if (['Weekly Plan', 'Monthly Plan'].includes(order.paymentMethod) && order.partner) {
        const cycleType = order.paymentMethod === 'Weekly Plan' ? 'Weekly' : 'Monthly';

        // Find open cycle
        let cycle = await PartnerBilling.findOne({
          partner: order.partner,
          cycleType,
          isPaid: false
        });

        if (!cycle) {
          cycle = await PartnerBilling.create({
            partner: order.partner,
            cycleType,
            cycleStart: new Date(),
            isPaid: false
          });
        }

        cycle.orders.push(order._id);
        cycle.totalAmount += order.totalAmount;
        await cycle.save();
      }
    }

    order.status = status;
    order.statusHistory.push({
      status,
      updatedBy: `rider:${req.rider.id}`
    });

    await order.save();

    // Push Notifications
    NotificationService.notifyCustomer(order).catch(err => console.error('Customer notification failed:', err.message));

    // Trigger Partner & Developer Webhooks
    triggerWebhookIfPartnerOrder(order);
    triggerDeveloperWebhook(order);

    // Socket Event
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:status_updated', {
        orderId: order._id,
        status,
        riderId: req.rider.id
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Add Extra Charges (Rider only)
export const addExtraCharges = async (req, res, next) => {
  try {
    const { reason, amount } = req.body;
    if (!reason || typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Please provide reason and valid positive amount' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.assignedRider || order.assignedRider.toString() !== req.rider.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: You are not assigned to this order' });
    }

    if (order.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot add charges to a cancelled order' });
    }

    order.extraCharges.push({ reason, amount });
    await order.save(); // pre-save will update totalAmount

    // If order was already delivered and billing exists, update billing total too
    if (order.status === 'Delivered' && ['Weekly Plan', 'Monthly Plan'].includes(order.paymentMethod) && order.partner) {
      const cycleType = order.paymentMethod === 'Weekly Plan' ? 'Weekly' : 'Monthly';
      const cycle = await PartnerBilling.findOne({
        partner: order.partner,
        cycleType,
        orders: order._id,
        isPaid: false
      });
      if (cycle) {
        cycle.totalAmount += amount;
        await cycle.save();
      }
    }

    // Socket Event
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:extra_charge_added', {
        orderId: order._id,
        charge: { reason, amount }
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Cancel Order (Admin only)
export const cancelOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.status === 'Delivered') {
      return res.status(400).json({ success: false, message: 'Cannot cancel a delivered order' });
    }

    order.status = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      updatedBy: `admin:${req.admin.id}`
    });

    await order.save();

    // Push Notifications
    NotificationService.notifyCustomer(order).catch(err => console.error('Customer notification failed:', err.message));

    // Trigger Partner & Developer Webhooks
    triggerWebhookIfPartnerOrder(order);
    triggerDeveloperWebhook(order);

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

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Delete Order (Superadmin only)
export const deleteOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    await order.deleteOne();
    res.json({ success: true, message: 'Order record deleted successfully from database' });
  } catch (err) {
    next(err);
  }
};

// Get performance history track (daily completed orders and revenue)
export const getHistoryStats = async (req, res, next) => {
  try {
    const { type, id, range } = req.query;
    if (!type || !id) {
      return res.status(400).json({ success: false, message: 'Type and ID are required' });
    }

    const days = range === 'monthly' ? 30 : 7;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days + 1);
    startDate.setHours(0, 0, 0, 0);

    const filter = {
      status: 'Delivered',
      createdAt: { $gte: startDate }
    };

    if (type === 'rider') {
      filter.assignedRider = id;
    } else if (type === 'admin') {
      filter['createdBy.id'] = id;
    } else {
      return res.status(400).json({ success: false, message: 'Invalid type. Must be rider or admin' });
    }

    const orders = await Order.find(filter);

    // Initialize daily map for the range
    const dailyStats = {};
    for (let i = 0; i < days; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateString = d.toISOString().split('T')[0];
      dailyStats[dateString] = {
        date: dateString,
        completedOrders: 0,
        revenue: 0
      };
    }

    // Populate stats from orders
    orders.forEach(order => {
      const dateString = new Date(order.createdAt).toISOString().split('T')[0];
      if (dailyStats[dateString]) {
        dailyStats[dateString].completedOrders += 1;
        dailyStats[dateString].revenue += order.totalAmount || 0;
      }
    });

    // Convert to sorted array (chronological order)
    const data = Object.values(dailyStats).sort((a, b) => a.date.localeCompare(b.date));

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// Update delivery price (basePrice) before it is Delivered/Cancelled
export const updateDeliveryPrice = async (req, res, next) => {
  try {
    const { basePrice } = req.body;
    if (basePrice === undefined || typeof basePrice !== 'number' || basePrice < 0) {
      return res.status(400).json({ success: false, message: 'Please provide a valid positive delivery price' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.status === 'Delivered') {
      return res.status(400).json({ success: false, message: 'Cannot update delivery price once order is Delivered' });
    }

    if (order.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot update delivery price of a Cancelled order' });
    }

    order.basePrice = basePrice;
    await order.save(); // pre-save will automatically update totalAmount

    // Socket Event
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:price_updated', {
        orderId: order._id,
        basePrice,
        totalAmount: order.totalAmount
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Accept Assigned Order (Rider only)
export const acceptOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.assignedRider || order.assignedRider.toString() !== req.rider.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: You are not assigned to this order' });
    }

    if (order.status !== 'Assigned') {
      return res.status(400).json({ success: false, message: 'Order is not in Assigned status' });
    }

    order.isAcceptedByRider = true;
    order.statusHistory.push({
      status: 'Accepted',
      updatedBy: `rider:${req.rider.id}`
    });

    await order.save();

    // Trigger Partner Webhook
    triggerWebhookIfPartnerOrder(order);

    // Socket Event
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:status_updated', {
        orderId: order._id,
        status: 'Assigned',
        riderId: req.rider.id
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Decline Assigned Order (Rider only)
export const declineOrder = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.assignedRider || order.assignedRider.toString() !== req.rider.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: You are not assigned to this order' });
    }

    if (order.status !== 'Assigned') {
      return res.status(400).json({ success: false, message: 'Order is not in Assigned status' });
    }

    const previousRiderId = order.assignedRider;
    order.status = 'Pending';
    order.assignedRider = undefined;
    order.assignedAt = undefined;
    order.isAcceptedByRider = false;
    order.statusHistory.push({
      status: 'Pending',
      updatedBy: `rider:${req.rider.id}`,
      notes: reason ? `Declined: ${reason}` : 'Declined by rider'
    });

    await order.save();

    // Push Notifications
    NotificationService.notifyAdmins(order).catch(err => console.error('Admin notification failed:', err.message));

    // Trigger Partner Webhook
    triggerWebhookIfPartnerOrder(order);

    // Socket Events
    const io = req.app.get('io');
    if (io) {
      io.to(`rider-${previousRiderId}`).emit('order:cancelled', { orderId: order._id });
      io.to('admin-room').emit('order:status_updated', {
        orderId: order._id,
        status: 'Pending',
        riderId: null
      });
      io.to('admin-room').emit('order:declined', {
        orderId: order._id,
        riderId: previousRiderId,
        reason: reason || 'No reason provided'
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Proof of Delivery (Rider only)
export const proofOfDelivery = async (req, res, next) => {
  try {
    const { recipientOtp } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.assignedRider || order.assignedRider.toString() !== req.rider.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: You are not assigned to this order' });
    }

    if (order.status === 'Cancelled' || order.status === 'Delivered') {
      return res.status(400).json({ success: false, message: `Cannot update a ${order.status} order` });
    }

    // Verify OTP if present
    if (order.recipientOtp) {
      if (!recipientOtp) {
        return res.status(400).json({ success: false, message: 'Recipient OTP is required to complete delivery' });
      }
      if (order.recipientOtp !== recipientOtp.trim()) {
        return res.status(400).json({ success: false, message: 'Invalid recipient OTP' });
      }
    }

    // Save proof of delivery file
    if (req.file) {
      order.proofOfDelivery = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/proof-of-delivery/${req.file.filename}`,
        publicId: req.file.filename
      };
    }

    // Process Billing cycle aggregation
    if (['Weekly Plan', 'Monthly Plan'].includes(order.paymentMethod) && order.partner) {
      const cycleType = order.paymentMethod === 'Weekly Plan' ? 'Weekly' : 'Monthly';

      // Find open cycle
      let cycle = await PartnerBilling.findOne({
        partner: order.partner,
        cycleType,
        isPaid: false
      });

      if (!cycle) {
        cycle = await PartnerBilling.create({
          partner: order.partner,
          cycleType,
          cycleStart: new Date(),
          isPaid: false
        });
      }

      cycle.orders.push(order._id);
      cycle.totalAmount += order.totalAmount;
      await cycle.save();
    }

    order.status = 'Delivered';
    order.statusHistory.push({
      status: 'Delivered',
      updatedBy: `rider:${req.rider.id}`
    });

    await order.save();

    // Trigger Partner Webhook
    triggerWebhookIfPartnerOrder(order);

    // Socket Event
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:status_updated', {
        orderId: order._id,
        status: 'Delivered',
        riderId: req.rider.id
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Get customer's own orders
export const getCustomerOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ customerId: req.customer.id })
      .populate('assignedRider', 'name phone riderCode')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    next(err);
  }
};
