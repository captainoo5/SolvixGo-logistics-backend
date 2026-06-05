import Expense from '../models/Expense.js';
import Order from '../models/Order.js';
import Rider from '../models/Rider.js';

// Get expenses
export const getExpenses = async (req, res, next) => {
  try {
    const filter = {};
    if (req.userRole === 'rider') {
      filter.rider = req.rider.id;
    } else if (req.query.riderId) {
      filter.rider = req.query.riderId;
    }

    const expenses = await Expense.find(filter)
      .populate('rider', 'name username riderCode')
      .sort({ date: -1, createdAt: -1 });

    res.json({ success: true, count: expenses.length, data: expenses });
  } catch (err) {
    next(err);
  }
};

// Create an expense (Rider only)
export const createExpense = async (req, res, next) => {
  try {
    const { amount, category, description, date } = req.body;
    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Please provide a valid positive amount' });
    }

    const expense = await Expense.create({
      rider: req.rider.id,
      amount,
      category: category || 'Fuel',
      description,
      date: date || new Date()
    });

    res.status(201).json({ success: true, data: expense });
  } catch (err) {
    next(err);
  }
};

// Delete an expense
export const deleteExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ success: false, message: 'Expense record not found' });
    }

    // Access control: Riders can only delete their own expenses
    if (req.userRole === 'rider' && expense.rider.toString() !== req.rider.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: You cannot delete this expense record' });
    }

    await expense.deleteOne();
    res.json({ success: true, message: 'Expense record deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// Get stats (revenue, expenses, profit)
export const getExpenseStats = async (req, res, next) => {
  try {
    let orderFilter = { status: 'Delivered' };
    let expenseFilter = {};

    if (req.userRole === 'rider') {
      orderFilter.assignedRider = req.rider.id;
      expenseFilter.rider = req.rider.id;
    } else if (req.query.riderId) {
      orderFilter.assignedRider = req.query.riderId;
      expenseFilter.rider = req.query.riderId;
    }

    // Fetch orders and expenses
    const orders = await Order.find(orderFilter);
    const expenses = await Expense.find(expenseFilter);

    const totalRevenue = orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
    const totalExpenses = expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
    const totalFuelExpenses = expenses
      .filter(exp => exp.category === 'Fuel')
      .reduce((sum, exp) => sum + (exp.amount || 0), 0);

    const netProfit = totalRevenue - totalExpenses;

    res.json({
      success: true,
      data: {
        totalRevenue,
        totalExpenses,
        totalFuelExpenses,
        netProfit,
        orderCount: orders.length,
        expenseCount: expenses.length
      }
    });
  } catch (err) {
    next(err);
  }
};
