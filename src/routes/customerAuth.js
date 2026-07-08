import express from 'express';
import { 
  register, 
  login, 
  googleLogin, 
  sendOtp, 
  verifyOtp, 
  completeOnboarding, 
  forgotPassword,
  resetPassword,
  getMe, 
  updateProfile 
} from '../controllers/customerAuthController.js';
import { verifyCustomer } from '../middleware/verifyToken.js';
import { uploadCustomerProfile } from '../middleware/upload.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleLogin);
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/complete-onboarding', verifyCustomer, completeOnboarding);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', verifyCustomer, getMe);
router.put('/profile', verifyCustomer, uploadCustomerProfile, updateProfile);

export default router;
