import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const developerSchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true },
    contactPerson: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    website: { type: String },
    businessType: { type: String },
    description: { type: String },
    password: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending'
    },
    webhookUrl: { type: String },
    webhookSecret: { type: String }
  },
  { timestamps: true }
);

// Encrypt password before saving
developerSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password
developerSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const Developer = mongoose.model('Developer', developerSchema);
export default Developer;
