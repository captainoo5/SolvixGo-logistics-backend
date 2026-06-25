import express from 'express';
import { sendOtp, verifyOtp, getMe, updateProfile } from '../controllers/customerAuthController.js';
import { verifyCustomer } from '../middleware/verifyToken.js';

const router = express.Router();

router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.get('/me', verifyCustomer, getMe);
router.put('/profile', verifyCustomer, updateProfile);

export default router;
