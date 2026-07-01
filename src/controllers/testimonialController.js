import Testimonial from '../models/Testimonial.js';
import { deleteFromCloudinary } from '../middleware/upload.js';

export const getTestimonials = async (req, res, next) => {
  try {
    const testimonials = await Testimonial.find({ isApproved: true }).sort({ createdAt: -1 });
    res.json({ success: true, count: testimonials.length, data: testimonials });
  } catch (err) {
    next(err);
  }
};

export const getAllTestimonials = async (req, res, next) => {
  try {
    const testimonials = await Testimonial.find().sort({ createdAt: -1 });
    res.json({ success: true, count: testimonials.length, data: testimonials });
  } catch (err) {
    next(err);
  }
};

export const createTestimonial = async (req, res, next) => {
  try {
    const { customerName, location, rating, review, isApproved } = req.body;
    
    let photo;
    if (req.file) {
      photo = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/testimonials/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    const testimonial = await Testimonial.create({
      customerName,
      location,
      rating: parseInt(rating),
      review,
      photo,
      isApproved: isApproved === 'true' || isApproved === true || false
    });
    
    res.status(201).json({ success: true, data: testimonial });
  } catch (err) {
    next(err);
  }
};

export const updateTestimonial = async (req, res, next) => {
  try {
    const { customerName, location, rating, review, isApproved } = req.body;
    const testimonial = await Testimonial.findById(req.params.id);
    
    if (!testimonial) {
      return res.status(404).json({ success: false, message: 'Testimonial not found' });
    }
    
    if (customerName) testimonial.customerName = customerName;
    if (location) testimonial.location = location;
    if (rating !== undefined) testimonial.rating = parseInt(rating);
    if (review) testimonial.review = review;
    if (isApproved !== undefined) testimonial.isApproved = isApproved === 'true' || isApproved === true;
    
    if (req.file) {
      const oldFilePath = testimonial.photo?.url?.startsWith('/') ? `public${testimonial.photo.url}` : null;
      await deleteFromCloudinary(testimonial.photo?.publicId, oldFilePath);
      
      testimonial.photo = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/testimonials/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    await testimonial.save();
    res.json({ success: true, data: testimonial });
  } catch (err) {
    next(err);
  }
};

export const toggleTestimonialApprove = async (req, res, next) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);
    if (!testimonial) {
      return res.status(404).json({ success: false, message: 'Testimonial not found' });
    }
    
    testimonial.isApproved = !testimonial.isApproved;
    await testimonial.save();
    
    res.json({ success: true, data: testimonial });
  } catch (err) {
    next(err);
  }
};

export const deleteTestimonial = async (req, res, next) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);
    if (!testimonial) {
      return res.status(404).json({ success: false, message: 'Testimonial not found' });
    }
    
    const oldFilePath = testimonial.photo?.url?.startsWith('/') ? `public${testimonial.photo.url}` : null;
    await deleteFromCloudinary(testimonial.photo?.publicId, oldFilePath);
    
    await testimonial.deleteOne();
    res.json({ success: true, message: 'Testimonial deleted successfully' });
  } catch (err) {
    next(err);
  }
};
