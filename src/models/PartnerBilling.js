import mongoose from 'mongoose';

const partnerBillingSchema = new mongoose.Schema(
  {
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true },
    cycleType: { type: String, enum: ['Weekly', 'Monthly'], required: true },
    cycleStart: { type: Date, required: true },
    cycleEnd: { type: Date }, // null = cycle still open (not cleared)
    totalAmount: { type: Number, default: 0 },
    orders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order' }],
    isPaid: { type: Boolean, default: false },
    paidAt: { type: Date },
    notes: { type: String }
  },
  { timestamps: true }
);

const PartnerBilling = mongoose.model('PartnerBilling', partnerBillingSchema);
export default PartnerBilling;
