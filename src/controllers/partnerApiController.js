import Order from '../models/Order.js';
import Partner from '../models/Partner.js';

const getBasePrice = (zone) => {
  if (zone === 'Short') return 500;
  if (zone === 'Medium') return 700;
  if (zone === 'Long') return 1000;
  return null;
};

// Create Order via Partner API
export const createPartnerOrder = async (req, res, next) => {
  try {
    const {
      customerName,
      customerPhone,
      receiverPhone,
      pickupAddress,
      dropoffAddress,
      itemDescription,
      distanceZone,
      notes,
      reference
    } = req.body;

    if (!customerName || !customerPhone || !receiverPhone || !pickupAddress || !dropoffAddress || !itemDescription || !distanceZone) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const basePrice = getBasePrice(distanceZone);
    if (basePrice === null) {
      return res.status(400).json({ success: false, message: 'Invalid distanceZone. Must be one of: Short, Medium, Long' });
    }

    const billingPlan = req.partner.billingPlan || 'None';
    const paymentMethod = billingPlan === 'Weekly' ? 'Weekly Plan' : (billingPlan === 'Monthly' ? 'Monthly Plan' : 'Cash');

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
      partner: req.partner._id,
      notes,
      reference,
      source: 'partner_api',
      createdBy: { role: 'partner', id: req.partner._id },
      status: 'Pending',
      statusHistory: [
        { status: 'Pending', updatedBy: `partner:${req.partner._id}` }
      ]
    };

    const order = await Order.create(orderData);

    // Emit Socket Event to Admin room
    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('order:new', { order });
    }

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Get Partner's own orders
export const getPartnerOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ partner: req.partner._id }).sort({ createdAt: -1 });
    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    next(err);
  }
};

// Get single partner order
export const getPartnerOrderById = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, partner: req.partner._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// Cancel partner order
export const cancelPartnerOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, partner: req.partner._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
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
      updatedBy: `partner:${req.partner._id}`
    });

    await order.save();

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

// Update partner webhook settings
export const updatePartnerWebhook = async (req, res, next) => {
  try {
    const { webhookUrl } = req.body;
    if (!webhookUrl) {
      return res.status(400).json({ success: false, message: 'webhookUrl is required' });
    }

    const partner = await Partner.findById(req.partner._id);
    partner.webhookUrl = webhookUrl;
    
    // Generate webhookSecret if it doesn't exist
    if (!partner.webhookSecret) {
      const crypto = await import('crypto');
      partner.webhookSecret = crypto.randomBytes(32).toString('hex');
    }

    await partner.save();
    
    res.json({
      success: true,
      data: {
        webhookUrl: partner.webhookUrl,
        webhookSecret: partner.webhookSecret
      }
    });
  } catch (err) {
    next(err);
  }
};
