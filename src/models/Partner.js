import mongoose from 'mongoose';

const partnerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    logo: {
      url: { type: String },
      publicId: { type: String }
    },
    website: { type: String },
    isActive: { type: Boolean, default: true },
    billingPlan: { type: String, enum: ['None', 'Weekly', 'Monthly'], default: 'None' },
    billingDueDay: { type: Number },
    apiKeyHash: { type: String },
    apiKeyPrefix: { type: String },
    webhookUrl: { type: String },
    webhookSecret: { type: String },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    integrationType: { type: String, enum: ['api'] }
  },
  { timestamps: true }
);

const Partner = mongoose.model('Partner', partnerSchema);
export default Partner;
