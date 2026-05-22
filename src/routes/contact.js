import express from 'express';
import rateLimit from 'express-rate-limit';
import { createContact, getContacts, updateContactStatus, deleteContact } from '../controllers/contactController.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = express.Router();

// Strict rate limiter: Max 3 requests per hour per IP address
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour window
  max: 3, // limit each IP to 3 requests per windowMs
  message: { 
    success: false, 
    message: 'Too many contact requests submitted from this IP. Please try again after an hour.' 
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/', contactLimiter, createContact);
router.get('/', verifyToken, getContacts);
router.patch('/:id/status', verifyToken, updateContactStatus);
router.delete('/:id', verifyToken, deleteContact);

export default router;
