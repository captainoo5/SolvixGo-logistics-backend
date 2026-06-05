import express from 'express';
import {
  createOrder,
  getOrders,
  getRiderOrders,
  getOrderById,
  assignRider,
  updateOrderStatus,
  addExtraCharges,
  cancelOrder,
  deleteOrder,
  getHistoryStats,
  updateDeliveryPrice
} from '../controllers/orderController.js';
import {
  verifyAdmin,
  verifyRider,
  verifyToken,
  verifySuperadmin
} from '../middleware/verifyToken.js';

const router = express.Router();

router.get('/', verifyAdmin, getOrders);
router.get('/stats/history', verifyAdmin, getHistoryStats);
router.get('/rider/mine', verifyRider, getRiderOrders);
router.get('/:id', verifyToken, getOrderById);
router.post('/', verifyToken, createOrder);
router.patch('/:id/assign', verifyAdmin, assignRider);
router.patch('/:id/status', verifyRider, updateOrderStatus);
router.patch('/:id/extra-charges', verifyRider, addExtraCharges);
router.patch('/:id/update-price', verifyAdmin, updateDeliveryPrice);
router.patch('/:id/cancel', verifyAdmin, cancelOrder);
router.delete('/:id', verifySuperadmin, deleteOrder);

export default router;
