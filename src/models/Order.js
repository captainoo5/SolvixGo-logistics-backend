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
    distanceZone: { type: String, enum: ['Short', 'Medium', 'Long'], required: true },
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
    createdBy: {
      role: { type: String, enum: ['admin', 'rider'] },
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
