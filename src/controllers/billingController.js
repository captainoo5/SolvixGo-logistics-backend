import PartnerBilling from '../models/PartnerBilling.js';

export const getBillingCycles = async (req, res, next) => {
  try {
    const { partner, isPaid, cycleType } = req.query;
    const filter = {};

    if (partner) filter.partner = partner;
    if (isPaid !== undefined) filter.isPaid = isPaid === 'true';
    if (cycleType) filter.cycleType = cycleType;

    const cycles = await PartnerBilling.find(filter)
      .populate('partner', 'name website billingPlan billingDueDay')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: cycles.length, data: cycles });
  } catch (err) {
    next(err);
  }
};

export const getPartnerBillingCycles = async (req, res, next) => {
  try {
    const cycles = await PartnerBilling.find({ partner: req.params.partnerId })
      .populate('partner', 'name website billingPlan billingDueDay')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: cycles.length, data: cycles });
  } catch (err) {
    next(err);
  }
};

export const getBillingCycleById = async (req, res, next) => {
  try {
    const cycle = await PartnerBilling.findById(req.params.id)
      .populate('partner', 'name website billingPlan billingDueDay')
      .populate({
        path: 'orders',
        populate: { path: 'assignedRider', select: 'name username riderCode' }
      });

    if (!cycle) {
      return res.status(404).json({ success: false, message: 'Billing cycle not found' });
    }

    res.json({ success: true, data: cycle });
  } catch (err) {
    next(err);
  }
};

export const markCyclePaid = async (req, res, next) => {
  try {
    const cycle = await PartnerBilling.findById(req.params.id);
    if (!cycle) {
      return res.status(404).json({ success: false, message: 'Billing cycle not found' });
    }

    if (cycle.isPaid) {
      return res.status(400).json({ success: false, message: 'Billing cycle is already marked as paid' });
    }

    cycle.isPaid = true;
    cycle.cycleEnd = new Date();
    cycle.paidAt = new Date();
    await cycle.save();

    res.json({ success: true, message: 'Billing cycle marked as paid', data: cycle });
  } catch (err) {
    next(err);
  }
};

export const getInvoiceData = async (req, res, next) => {
  try {
    const cycle = await PartnerBilling.findById(req.params.id)
      .populate('partner')
      .populate('orders');

    if (!cycle) {
      return res.status(404).json({ success: false, message: 'Billing cycle not found' });
    }

    const formattedInvoice = {
      partner: {
        name: cycle.partner.name,
        website: cycle.partner.website || ''
      },
      cycleType: cycle.cycleType,
      cycleStart: cycle.cycleStart,
      cycleEnd: cycle.cycleEnd,
      totalOrders: cycle.orders.length,
      totalAmount: cycle.totalAmount,
      isPaid: cycle.isPaid,
      paidAt: cycle.paidAt,
      orders: cycle.orders.map(order => ({
        trackingId: order.trackingId || 'Pending pickup',
        date: order.createdAt.toISOString().split('T')[0],
        pickupAddress: order.pickupAddress,
        dropoffAddress: order.dropoffAddress,
        basePrice: order.basePrice,
        extraCharges: order.extraCharges,
        totalAmount: order.totalAmount,
        status: order.status
      }))
    };

    res.json({ success: true, data: formattedInvoice });
  } catch (err) {
    next(err);
  }
};
