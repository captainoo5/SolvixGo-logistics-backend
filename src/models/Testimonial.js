import mongoose from 'mongoose';

const testimonialSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true },
    location: { type: String, required: true }, // e.g. "Tudun Wada, Gombe"
    rating: { type: Number, min: 1, max: 5, required: true },
    review: { type: String, required: true },
    photo: {
      url: { type: String },
      publicId: { type: String }
    },
    isApproved: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const Testimonial = mongoose.model('Testimonial', testimonialSchema);
export default Testimonial;
