import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'Rider', required: true },
    amount: { type: Number, required: true },
    category: { type: String, enum: ['Fuel', 'Maintenance', 'Food', 'Other'], default: 'Fuel', required: true },
    description: { type: String },
    date: { type: Date, default: Date.now, required: true }
  },
  { timestamps: true }
);

const Expense = mongoose.model('Expense', expenseSchema);
export default Expense;
