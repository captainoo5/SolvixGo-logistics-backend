import express from 'express';
import { getExpenses, createExpense, deleteExpense, getExpenseStats } from '../controllers/expenseController.js';
import { verifyToken, verifyRider } from '../middleware/verifyToken.js';

const router = express.Router();

router.get('/', verifyToken, getExpenses);
router.post('/', verifyRider, createExpense);
router.delete('/:id', verifyToken, deleteExpense);
router.get('/stats', verifyToken, getExpenseStats);

export default router;
