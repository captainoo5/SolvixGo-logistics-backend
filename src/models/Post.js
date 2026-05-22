import mongoose from 'mongoose';

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, unique: true },
    category: {
      type: String,
      enum: ['Company News', 'Delivery Tips', 'Business Advice', 'Partner Spotlight'],
      required: true
    },
    coverImage: {
      url: { type: String },
      publicId: { type: String }
    },
    body: { type: String, required: true }, // Rich-text HTML content
    tags: [{ type: String }],
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date }
  },
  { timestamps: true }
);

const Post = mongoose.model('Post', postSchema);
export default Post;
