import express from 'express';
import { verifyToken } from '../middleware/verifyToken.js';
import {
  registerDevice,
  webSubscribe,
  getNotifications,
  markAsRead,
  getVapidPublicKey
} from '../controllers/notificationController.js';

const router = express.Router();

// Apply auth middleware globally to notification endpoints
router.use(verifyToken);

router.get('/vapid-public-key', getVapidPublicKey);
router.post('/register-device', registerDevice);
router.post('/web-subscribe', webSubscribe);
router.get('/', getNotifications);
router.patch('/:id/read', markAsRead);

export default router;
