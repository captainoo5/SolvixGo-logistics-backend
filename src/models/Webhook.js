import mongoose from 'mongoose';

const webhookSchema = new mongoose.Schema(
  {
    developer: { type: mongoose.Schema.Types.ObjectId, ref: 'Developer', required: true },
    deliveryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    status: { type: String, required: true }, // assigned, picked_up, in_transit, delivered, cancelled
    webhookUrl: { type: String, required: true },
    payload: { type: Object, required: true },
    signature: { type: String, required: true },
    statusCode: { type: Number },
    responseBody: { type: String },
    success: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const Webhook = mongoose.model('Webhook', webhookSchema);
export default Webhook;
