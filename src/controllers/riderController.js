import Rider from '../models/Rider.js';

export const getRiders = async (req, res, next) => {
  try {
    const riders = await Rider.find().sort({ createdAt: -1 });
    res.json({ success: true, count: riders.length, data: riders });
  } catch (err) {
    next(err);
  }
};

export const createRider = async (req, res, next) => {
  try {
    const { name, email, phone, username, password, riderCode } = req.body;
    if (!name || !email || !phone || !username || !password || !riderCode) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const existingEmail = await Rider.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const existingUsername = await Rider.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({ success: false, message: 'Username already taken' });
    }

    const existingCode = await Rider.findOne({ riderCode: riderCode.toUpperCase() });
    if (existingCode) {
      return res.status(400).json({ success: false, message: 'Rider code already exists' });
    }

    const rider = await Rider.create({
      name,
      email,
      phone,
      username,
      password,
      riderCode: riderCode.toUpperCase()
    });

    res.status(201).json({
      success: true,
      data: {
        id: rider._id,
        name: rider.name,
        email: rider.email,
        phone: rider.phone,
        username: rider.username,
        riderCode: rider.riderCode,
        isActive: rider.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

export const updateRider = async (req, res, next) => {
  try {
    const { name, email, phone, username, riderCode, password } = req.body;
    const rider = await Rider.findById(req.params.id);

    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    if (name) rider.name = name;
    if (phone) rider.phone = phone;

    if (email && email.toLowerCase() !== rider.email) {
      const existingEmail = await Rider.findOne({ email: email.toLowerCase() });
      if (existingEmail) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }
      rider.email = email.toLowerCase();
    }

    if (username && username !== rider.username) {
      const existingUsername = await Rider.findOne({ username });
      if (existingUsername) {
        return res.status(400).json({ success: false, message: 'Username already taken' });
      }
      rider.username = username;
    }

    if (riderCode && riderCode.toUpperCase() !== rider.riderCode) {
      const existingCode = await Rider.findOne({ riderCode: riderCode.toUpperCase() });
      if (existingCode) {
        return res.status(400).json({ success: false, message: 'Rider code already exists' });
      }
      rider.riderCode = riderCode.toUpperCase();
    }

    if (password) {
      rider.password = password; // triggers the pre('save') hash
    }

    await rider.save();

    res.json({
      success: true,
      data: {
        id: rider._id,
        name: rider.name,
        email: rider.email,
        phone: rider.phone,
        username: rider.username,
        riderCode: rider.riderCode,
        isActive: rider.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

export const toggleRiderActive = async (req, res, next) => {
  try {
    const rider = await Rider.findById(req.params.id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    rider.isActive = !rider.isActive;
    await rider.save();

    res.json({
      success: true,
      data: {
        id: rider._id,
        name: rider.name,
        isActive: rider.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

export const deleteRider = async (req, res, next) => {
  try {
    const rider = await Rider.findById(req.params.id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    await rider.deleteOne();
    res.json({ success: true, message: 'Rider account deleted successfully' });
  } catch (err) {
    next(err);
  }
};

export const verifyRiderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { verificationStatus, rejectionReason } = req.body;

    const validStatuses = ['pending_review', 'documents_verified', 'rejected', 'approved', 'suspended'];
    if (!validStatuses.includes(verificationStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid verification status' });
    }

    const rider = await Rider.findById(id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    const currentStatus = rider.verificationStatus || 'pending_review';

    if (req.userRole === 'admin') {
      // Admin: pending_review -> documents_verified or rejected
      if (currentStatus !== 'pending_review') {
        return res.status(400).json({ success: false, message: 'Admin can only transition from pending_review status' });
      }
      if (verificationStatus !== 'documents_verified' && verificationStatus !== 'rejected') {
        return res.status(400).json({ success: false, message: 'Admin can only set status to documents_verified or rejected' });
      }
    } else if (req.userRole === 'superadmin') {
      // Superadmin: documents_verified -> approved, and approved -> suspended
      if (verificationStatus === 'approved' && currentStatus !== 'documents_verified') {
        return res.status(400).json({ success: false, message: 'Superadmin can only approve riders after documents are verified' });
      }
      if (verificationStatus === 'suspended' && currentStatus !== 'approved') {
        return res.status(400).json({ success: false, message: 'Superadmin can only suspend approved riders' });
      }
    } else {
      return res.status(403).json({ success: false, message: 'Forbidden: Insufficient privileges' });
    }

    rider.verificationStatus = verificationStatus;
    if (verificationStatus === 'rejected') {
      rider.rejectionReason = rejectionReason || '';
    } else {
      rider.rejectionReason = undefined;
    }
    
    // Also toggle isActive to sync with approved status
    rider.isActive = (verificationStatus === 'approved');

    await rider.save();

    res.json({
      success: true,
      data: {
        id: rider._id,
        name: rider.name,
        verificationStatus: rider.verificationStatus,
        rejectionReason: rider.rejectionReason,
        isActive: rider.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};
