import Post from '../models/Post.js';
import slugify from 'slugify';
import { deleteFromCloudinary } from '../middleware/upload.js';

const generateSlug = async (title) => {
  let slug = slugify(title, { lower: true, strict: true });
  const exists = await Post.findOne({ slug });
  if (exists) {
    slug = `${slug}-${Date.now()}`;
  }
  return slug;
};

export const getPublishedPosts = async (req, res, next) => {
  try {
    const posts = await Post.find({ isPublished: true }).sort({ publishedAt: -1, createdAt: -1 });
    res.json({ success: true, count: posts.length, data: posts });
  } catch (err) {
    next(err);
  }
};

export const getPostBySlug = async (req, res, next) => {
  try {
    const post = await Post.findOne({ slug: req.params.slug, isPublished: true });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Article not found' });
    }
    res.json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
};

export const getAllPosts = async (req, res, next) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    res.json({ success: true, count: posts.length, data: posts });
  } catch (err) {
    next(err);
  }
};

export const createPost = async (req, res, next) => {
  try {
    const { title, category, body, tags, isPublished } = req.body;
    
    if (!title || !category || !body) {
      return res.status(400).json({ success: false, message: 'Title, category, and body are required' });
    }
    
    let coverImage;
    if (req.file) {
      coverImage = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/blog/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    const slug = await generateSlug(title);
    const parsedTags = tags ? (Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim())) : [];
    
    const published = isPublished === 'true' || isPublished === true;
    const post = await Post.create({
      title,
      slug,
      category,
      body,
      tags: parsedTags,
      coverImage,
      isPublished: published,
      publishedAt: published ? new Date() : undefined
    });
    
    res.status(201).json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
};

export const updatePost = async (req, res, next) => {
  try {
    const { title, category, body, tags, isPublished } = req.body;
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }
    
    if (title && title !== post.title) {
      post.title = title;
      post.slug = await generateSlug(title);
    }
    
    if (category) post.category = category;
    if (body) post.body = body;
    
    if (tags !== undefined) {
      post.tags = Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim());
    }
    
    if (isPublished !== undefined) {
      const published = isPublished === 'true' || isPublished === true;
      if (published && !post.isPublished) {
        post.publishedAt = new Date();
      }
      post.isPublished = published;
    }
    
    if (req.file) {
      const oldFilePath = post.coverImage?.url?.startsWith('/') ? `public${post.coverImage.url}` : null;
      await deleteFromCloudinary(post.coverImage?.publicId, oldFilePath);
      
      post.coverImage = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/blog/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    await post.save();
    res.json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
};

export const togglePostPublish = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }
    
    post.isPublished = !post.isPublished;
    if (post.isPublished) {
      post.publishedAt = new Date();
    }
    
    await post.save();
    res.json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
};

export const deletePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }
    
    const oldFilePath = post.coverImage?.url?.startsWith('/') ? `public${post.coverImage.url}` : null;
    await deleteFromCloudinary(post.coverImage?.publicId, oldFilePath);
    
    await post.deleteOne();
    res.json({ success: true, message: 'Post deleted successfully' });
  } catch (err) {
    next(err);
  }
};
