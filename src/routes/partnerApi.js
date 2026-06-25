import express from 'express';
import { 
  createPartnerOrder, 
  getPartnerOrders, 
  getPartnerOrderById, 
  cancelPartnerOrder, 
  updatePartnerWebhook 
} from '../controllers/partnerApiController.js';
import { verifyPartnerKey } from '../middleware/verifyPartnerKey.js';

const router = express.Router();

// Apply verifyPartnerKey middleware to all partner api endpoints
router.use(verifyPartnerKey);

router.post('/orders', createPartnerOrder);
router.get('/orders', getPartnerOrders);
router.get('/orders/:id', getPartnerOrderById);
router.patch('/orders/:id/cancel', cancelPartnerOrder);
router.put('/webhook', updatePartnerWebhook);

export default router;
