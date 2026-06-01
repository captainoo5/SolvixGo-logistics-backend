import Rider from '../models/Rider.js';
import jwt from 'jsonwebtoken';

const generateRiderToken = (id) => {
  return jwt.sign(
    { id },
    process.env.RIDER_JWT_SECRET || 'rider-fallback-secret-for-development-32chars-minimum',
    { expiresIn: process.env.RIDER_JWT_EXPIRES_IN || '7d' }
  );
};

export const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Please provide username and password' });
    }

    const rider = await Rider.findOne({ username });
    if (!rider || !rider.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const isMatch = await rider.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const token = generateRiderToken(rider._id);
    res.json({
      success: true,
      token,
      rider: {
        id: rider._id,
        name: rider.name,
        email: rider.email,
        phone: rider.phone,
        username: rider.username,
        riderCode: rider.riderCode,
        role: 'rider'
      }
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const rider = await Rider.findById(req.rider.id).select('-password');
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }
    res.json({ success: true, rider });
  } catch (err) {
    next(err);
  }
};
