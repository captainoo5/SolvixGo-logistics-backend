import mongoose from 'mongoose';

const userDeviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'userModel'
    },
    userModel: {
      type: String,
      required: true,
      enum: ['Admin', 'Rider', 'Customer', 'Developer']
    },
    platform: {
      type: String,
      enum: ['android', 'ios', 'web'],
      required: true
    },
    deviceType: { type: String }, // e.g. mobile, browser
    token: { type: String, required: true }, // FCM token or Web Push Subscription JSON
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

// Compound index to ensure uniqueness of device tokens per user
userDeviceSchema.index({ userId: 1, token: 1 }, { unique: true });

const UserDevice = mongoose.model('UserDevice', userDeviceSchema);
export default UserDevice;
