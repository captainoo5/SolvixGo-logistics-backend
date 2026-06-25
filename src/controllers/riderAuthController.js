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
    if (!rider || rider.verificationStatus !== 'approved') {
      return res.status(401).json({ success: false, message: 'Invalid username or password, or account not approved' });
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

const generateNextRiderCode = async () => {
  const lastRider = await Rider.findOne().sort({ createdAt: -1 });
  if (!lastRider || !lastRider.riderCode) {
    return 'AA';
  }

  const lastCode = lastRider.riderCode.toUpperCase();
  if (lastCode.length !== 2) return 'AA';

  const char1 = lastCode.charCodeAt(0);
  const char2 = lastCode.charCodeAt(1);

  let nextChar2 = char2 + 1;
  let nextChar1 = char1;

  if (nextChar2 > 90) { // 'Z' is 90
    nextChar2 = 65; // 'A'
    nextChar1 += 1;
  }

  if (nextChar1 > 90) {
    return 'AA';
  }

  return String.fromCharCode(nextChar1, nextChar2);
};

export const register = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      address,
      vehicleType,
      plateNumber,
      guarantorName,
      guarantorPhone,
      guarantorRelationship,
      guarantorAddress,
      username,
      password
    } = req.body;

    if (!name || !email || !phone || !username || !password) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();

    const existingRider = await Rider.findOne({
      $or: [{ email: cleanEmail }, { username: cleanUsername }]
    });

    if (existingRider) {
      return res.status(400).json({ success: false, message: 'Rider with this email or username already registered' });
    }

    let vehicleDocs = undefined;
    if (req.file) {
      vehicleDocs = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/rider-docs/${req.file.filename}`,
        publicId: req.file.filename
      };
    }

    const riderCode = await generateNextRiderCode();

    const rider = await Rider.create({
      name,
      email: cleanEmail,
      phone,
      address,
      vehicleType,
      plateNumber,
      vehicleDocs,
      guarantor: {
        name: guarantorName,
        phone: guarantorPhone,
        relationship: guarantorRelationship,
        address: guarantorAddress
      },
      username: cleanUsername,
      password,
      riderCode,
      isActive: false,
      verificationStatus: 'pending_review'
    });

    res.status(201).json({
      success: true,
      message: 'Registration submitted successfully. Your account is pending review.',
      rider: {
        id: rider._id,
        verificationStatus: rider.verificationStatus
      }
    });
  } catch (err) {
    next(err);
  }
};

export const getStatus = async (req, res, next) => {
  try {
    const { phone } = req.query;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone query parameter is required' });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const rider = await Rider.findOne({ phone: new RegExp(cleanPhone, 'i') });

    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider application not found' });
    }

    res.json({
      success: true,
      verificationStatus: rider.verificationStatus,
      rejectionReason: rider.rejectionReason
    });
  } catch (err) {
    next(err);
  }
};
