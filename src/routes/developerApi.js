import express from 'express';
import {
  createDeveloperOrder,
  getDeveloperOrderById,
  cancelDeveloperOrder
} from '../controllers/developerApiController.js';
import { verifyDeveloperKey } from '../middleware/verifyDeveloperKey.js';

const router = express.Router();

// Apply verifyDeveloperKey middleware to all developer api endpoints
router.use(verifyDeveloperKey);

router.post('/order', createDeveloperOrder);
router.get('/order/:id', getDeveloperOrderById);
router.post('/order/:id/cancel', cancelDeveloperOrder);

export default router;
