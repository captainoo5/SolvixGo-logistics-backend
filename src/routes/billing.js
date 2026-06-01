import express from 'express';
import {
  getBillingCycles,
  getPartnerBillingCycles,
  getBillingCycleById,
  markCyclePaid,
  getInvoiceData
} from '../controllers/billingController.js';
import { verifyAdmin } from '../middleware/verifyToken.js';

const router = express.Router();

router.get('/', verifyAdmin, getBillingCycles);
router.get('/partner/:partnerId', verifyAdmin, getPartnerBillingCycles);
router.get('/:id', verifyAdmin, getBillingCycleById);
router.patch('/:id/mark-paid', verifyAdmin, markCyclePaid);
router.get('/:id/invoice', verifyAdmin, getInvoiceData);

export default router;
