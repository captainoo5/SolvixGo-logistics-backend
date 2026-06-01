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
    billingDueDay: { type: Number }
  },
  { timestamps: true }
);

const Partner = mongoose.model('Partner', partnerSchema);
export default Partner;
