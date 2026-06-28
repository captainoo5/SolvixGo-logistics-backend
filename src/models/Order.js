import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    receiverPhone: { type: String, required: true },
    pickupAddress: { type: String, required: true },
    dropoffAddress: { type: String, required: true },
    itemDescription: { type: String, required: true },
    notes: { type: String },
    distanceZone: { type: String, required: true },
    basePrice: { type: Number, required: true },
    extraCharges: [
      {
        reason: { type: String },
        amount: { type: Number }
      }
    ],
    totalAmount: { type: Number },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Transfer', 'Weekly Plan', 'Monthly Plan'],
      required: true
    },
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner' },
    status: {
      type: String,
      enum: ['Pending', 'Assigned', 'Picked Up', 'In Transit', 'Delivered', 'Cancelled'],
      default: 'Pending'
    },
    statusHistory: [
      {
        status: { type: String },
        updatedBy: { type: String }, // e.g. 'admin:<id>' or 'rider:<id>'
        timestamp: { type: Date, default: Date.now }
      }
    ],
    trackingId: { type: String, unique: true, sparse: true },
    trackingIdGeneratedAt: { type: Date },
    assignedRider: { type: mongoose.Schema.Types.ObjectId, ref: 'Rider' },
    assignedAt: { type: Date },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    developer: { type: mongoose.Schema.Types.ObjectId, ref: 'Developer' },
    source: {
      type: String,
      enum: ['app_customer', 'app_vendor', 'admin_manual', 'partner_api', 'developer_api'],
      default: 'admin_manual'
    },
    reference: { type: String },
    isAcceptedByRider: { type: Boolean, default: false },
    recipientOtp: { type: String },
    proofOfDelivery: {
      url: { type: String },
      publicId: { type: String }
    },
    createdBy: {
      role: { type: String, enum: ['admin', 'superadmin', 'rider', 'partner', 'customer', 'developer'] },
      id: { type: mongoose.Schema.Types.ObjectId }
    }
  },
  { timestamps: true }
);

// Pre-save middleware to calculate totalAmount
orderSchema.pre('save', function (next) {
  const sumExtra = this.extraCharges.reduce((acc, curr) => acc + (curr.amount || 0), 0);
  this.totalAmount = this.basePrice + sumExtra;
  next();
});

const Order = mongoose.model('Order', orderSchema);
export default Order;
