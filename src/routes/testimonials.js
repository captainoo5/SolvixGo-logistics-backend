import express from 'express';
import { getTestimonials, getAllTestimonials, createTestimonial, updateTestimonial, toggleTestimonialApprove, deleteTestimonial } from '../controllers/testimonialController.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { uploadTestimonial } from '../middleware/upload.js';

const router = express.Router();

router.get('/', getTestimonials);
router.get('/all', verifyToken, getAllTestimonials);
router.post('/', uploadTestimonial, createTestimonial); // Public submission allowed, starts as unapproved
router.put('/:id', verifyToken, uploadTestimonial, updateTestimonial);
router.patch('/:id/approve', verifyToken, toggleTestimonialApprove);
router.delete('/:id', verifyToken, deleteTestimonial);

export default router;
