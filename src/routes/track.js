import express from 'express';
import Order from '../models/Order.js';

const router = express.Router();

router.get('/:trackingId', async (req, res, next) => {
  try {
    const { trackingId } = req.params;
    const order = await Order.findOne({ trackingId })
      .populate('assignedRider', 'name')
      .populate('partner', 'name');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Tracking ID not found' });
    }

    res.json({
      success: true,
      data: {
        trackingId: order.trackingId,
        status: order.status,
        statusHistory: order.statusHistory,
        customerName: order.customerName,
        pickupAddress: order.pickupAddress,
        dropoffAddress: order.dropoffAddress,
        itemDescription: order.itemDescription,
        riderName: order.assignedRider?.name || null
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
