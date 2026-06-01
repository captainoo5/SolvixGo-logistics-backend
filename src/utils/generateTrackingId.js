import DailyOrderCounter from '../models/DailyOrderCounter.js';

export const generateTrackingId = async (riderCode) => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateKey = `${month}${day}`; // Format e.g. "0601"

  // Atomic increment — safe for concurrent requests
  const counter = await DailyOrderCounter.findOneAndUpdate(
    { date: dateKey },
    { $inc: { counter: 1 } },
    { new: true, upsert: true }
  );

  const sequence = String(counter.counter).padStart(3, '0'); // zero-padded e.g. "001"
  return `GMB-${dateKey}-${sequence}-${riderCode.toUpperCase()}`;
};
