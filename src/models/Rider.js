import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const riderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    riderCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    isActive: { type: Boolean, default: true },
    verificationStatus: {
      type: String,
      enum: ['pending_review', 'documents_verified', 'rejected', 'approved', 'suspended'],
      default: 'pending_review'
    },
    rejectionReason: { type: String },
    lastLocation: {
      lat: { type: Number },
      lng: { type: Number },
      timestamp: { type: Date }
    },
    address: { type: String },
    vehicleType: { type: String },
    plateNumber: { type: String },
    vehicleDocs: {
      url: { type: String },
      publicId: { type: String }
    },
    guarantor: {
      name: { type: String },
      phone: { type: String },
      relationship: { type: String },
      address: { type: String }
    }
  },
  { timestamps: true }
);

// Encrypt password before saving
riderSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password
riderSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const Rider = mongoose.model('Rider', riderSchema);
export default Rider;
