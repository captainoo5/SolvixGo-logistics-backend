import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const customerSchema = new mongoose.Schema(
  {
    fullName: { type: String },
    phone: { type: String, required: true, unique: true, trim: true }, // acts as the whatsapp/phone number
    email: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    password: { type: String },
    googleId: { type: String, unique: true, sparse: true },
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
    profileImage: {
      url: { type: String },
      publicId: { type: String }
    },
    isPhoneVerified: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    otpChannel: { type: String, enum: ['email', 'whatsapp'], default: 'email' },
    onboardingComplete: { type: Boolean, default: false },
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

// Encrypt password before saving
customerSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password
customerSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

const Customer = mongoose.model('Customer', customerSchema);
export default Customer;
