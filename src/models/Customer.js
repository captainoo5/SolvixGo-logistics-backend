import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    fullName: { type: String },
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    accountType: { 
      type: String, 
      enum: ['individual', 'vendor', 'business'], 
      default: 'individual' 
    },
    businessProfile: {
      businessName: { type: String },
      businessCategory: { type: String },
      businessAddress: { type: String },
      contactPersonName: { type: String },
      contactPersonPhone: { type: String },
      cacNumber: { type: String }
    },
    membershipTier: { 
      type: String, 
      enum: ['free', 'premium', 'elite'], 
      default: 'free' 
    },
    addresses: [{ type: String }],
    isPhoneVerified: { type: Boolean, default: false },
    consentAcceptedAt: { type: Date },
    status: { 
      type: String, 
      enum: ['active', 'suspended'], 
      default: 'active' 
    },
    otp: { type: String },
    otpExpires: { type: Date }
  },
  { timestamps: true }
);

const Customer = mongoose.model('Customer', customerSchema);
export default Customer;
