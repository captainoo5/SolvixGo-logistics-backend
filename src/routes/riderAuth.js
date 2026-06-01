import express from 'express';
import { login, getMe } from '../controllers/riderAuthController.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = express.Router();

router.post('/login', login);
router.get('/me', verifyToken, getMe);

export default router;
