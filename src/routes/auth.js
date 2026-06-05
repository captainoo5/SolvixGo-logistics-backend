import express from 'express';
import { 
  login, 
  logout, 
  forgotPassword, 
  resetPassword, 
  getMe, 
  universalLogin,
  getAdmins,
  registerAdmin,
  updateAdmin,
  deleteAdmin
} from '../controllers/authController.js';
import { verifyToken, verifySuperadmin } from '../middleware/verifyToken.js';

const router = express.Router();

router.post('/login', login);
router.post('/universal-login', universalLogin);
router.post('/logout', verifyToken, logout);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', verifyToken, getMe);

// Admin / Manager management (Superadmin only)
router.get('/admins', verifySuperadmin, getAdmins);
router.post('/register-admin', verifySuperadmin, registerAdmin);
router.put('/admins/:id', verifySuperadmin, updateAdmin);
router.delete('/admins/:id', verifySuperadmin, deleteAdmin);

export default router;
