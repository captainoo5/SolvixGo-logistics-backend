import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    role: { type: String, required: true },
    hobby: { type: String },
    history: { type: String },
    image: {
      url: { type: String },
      publicId: { type: String }
    },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const Member = mongoose.model('Member', memberSchema);
export default Member;
