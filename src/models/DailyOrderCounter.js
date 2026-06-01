import mongoose from 'mongoose';

const dailyOrderCounterSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true }, // Format "MMDD"
    counter: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const DailyOrderCounter = mongoose.model('DailyOrderCounter', dailyOrderCounterSchema);
export default DailyOrderCounter;
