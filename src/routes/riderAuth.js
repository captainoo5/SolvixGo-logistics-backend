import express from 'express';
import { login, getMe, register, getStatus } from '../controllers/riderAuthController.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { uploadRiderDoc } from '../middleware/upload.js';

const router = express.Router();

router.post('/login', login);
router.post('/register', uploadRiderDoc, register);
router.get('/status', getStatus);
router.get('/me', verifyToken, getMe);

export default router;
