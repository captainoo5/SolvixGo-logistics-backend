import express from 'express';
import {
  createOrder,
  getOrders,
  getRiderOrders,
  getCustomerOrders,
  getOrderById,
  assignRider,
  updateOrderStatus,
  addExtraCharges,
  cancelOrder,
  deleteOrder,
  getHistoryStats,
  updateDeliveryPrice,
  acceptOrder,
  declineOrder,
  proofOfDelivery
} from '../controllers/orderController.js';
import {
  verifyAdmin,
  verifyRider,
  verifyCustomer,
  verifyToken,
  verifySuperadmin
} from '../middleware/verifyToken.js';
import { uploadProofOfDelivery } from '../middleware/upload.js';

const router = express.Router();

router.get('/', verifyAdmin, getOrders);
router.get('/stats/history', verifyAdmin, getHistoryStats);
router.get('/rider/mine', verifyRider, getRiderOrders);
router.get('/customer/mine', verifyCustomer, getCustomerOrders);
router.get('/:id', verifyToken, getOrderById);
router.post('/', verifyToken, createOrder);
router.patch('/:id/assign', verifyAdmin, assignRider);
router.patch('/:id/status', verifyRider, updateOrderStatus);
router.patch('/:id/extra-charges', verifyRider, addExtraCharges);
router.patch('/:id/update-price', verifyAdmin, updateDeliveryPrice);
router.patch('/:id/cancel', verifyAdmin, cancelOrder);
router.patch('/:id/accept', verifyRider, acceptOrder);
router.patch('/:id/decline', verifyRider, declineOrder);
router.patch('/:id/proof-of-delivery', verifyRider, uploadProofOfDelivery, proofOfDelivery);
router.delete('/:id', verifySuperadmin, deleteOrder);

export default router;
