import Admin from '../models/Admin.js';
import jwt from 'jsonwebtoken';

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback-secret-for-development-32chars-minimum', {
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  });
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }
    
    const admin = await Admin.findOne({ email });
    if (!admin || !(await admin.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    
    const token = generateToken(admin._id);
    res.json({
      success: true,
      token,
      admin: { 
        id: admin._id, 
        name: admin.name, 
        email: admin.email, 
        role: admin.role 
      }
    });
  } catch (err) {
    next(err);
  }
};

export const universalLogin = async (req, res, next) => {
  try {
    const { loginId, password } = req.body;
    if (!loginId || !password) {
      return res.status(400).json({ success: false, message: 'Please provide Login ID and password' });
    }

    // Attempt Admin authentication via email
    const admin = await Admin.findOne({ email: loginId.trim().toLowerCase() });
    if (admin && admin.isActive && (await admin.matchPassword(password))) {
      const token = generateToken(admin._id);
      return res.json({
        success: true,
        token,
        role: admin.role, // 'admin' or 'superadmin'
        user: { id: admin._id.toString(), name: admin.name, email: admin.email, role: admin.role }
      });
    }

    // Attempt Rider authentication via username
    const Rider = (await import('../models/Rider.js')).default;
    const rider = await Rider.findOne({ username: loginId.trim() });
    
    if (rider && rider.verificationStatus === 'approved' && (await rider.matchPassword(password))) {
      const token = jwt.sign(
        { id: rider._id },
        process.env.RIDER_JWT_SECRET || 'rider-fallback-secret-for-development-32chars-minimum',
        { expiresIn: process.env.RIDER_JWT_EXPIRES_IN || '7d' }
      );
      
      return res.json({
        success: true,
        token,
        role: 'rider',
        user: { id: rider._id.toString(), name: rider.name, email: rider.email, username: rider.username, riderCode: rider.riderCode, role: 'rider' }
      });
    }

    return res.status(401).json({ success: false, message: 'Invalid credentials or inactive account' });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req, res, next) => {
  // Client-side removes token from localStorage; server returns successful sign-out indicator
  res.json({ success: true, message: 'Logged out successfully' });
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide an email address' });
    }
    
    const admin = await Admin.findOne({ email });
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin not found with that email' });
    }
    
    // Short-lived 15m reset token
    const resetToken = jwt.sign(
      { id: admin._id }, 
      process.env.JWT_SECRET || 'fallback-secret-for-development-32chars-minimum', 
      { expiresIn: '15m' }
    );
    
    const resetLink = `${process.env.CLIENT_URL || 'http://localhost:5173'}/admin/reset-password?token=${resetToken}`;
    
    // Log link for local development
    console.log(`\n======================================================`);
    console.log(`[PASSWORD RESET]: Requested for ${email}`);
    console.log(`[RESET LINK]: ${resetLink}`);
    console.log(`======================================================\n`);
    
    res.json({ 
      success: true, 
      message: 'Password reset link generated successfully.',
      // Send link directly in dev mode so developer doesn't need email configurations
      ...(process.env.NODE_ENV !== 'production' && { resetLink })
    });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, message: 'Token and new password are required' });
    }
    
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret-for-development-32chars-minimum');
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid or expired password reset token' });
    }
    
    const admin = await Admin.findById(decoded.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }
    
    admin.password = password; // triggers the pre('save') hash
    await admin.save();
    
    res.json({ success: true, message: 'Password has been reset successfully' });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin.id).select('-password');
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin profile not found' });
    }
    res.json({ success: true, admin });
  } catch (err) {
    next(err);
  }
};

// Get all admins (Superadmin only)
export const getAdmins = async (req, res, next) => {
  try {
    const admins = await Admin.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: admins.length, data: admins });
  } catch (err) {
    next(err);
  }
};

// Register a new admin (Superadmin only)
export const registerAdmin = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email, and password' });
    }

    const existing = await Admin.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'An admin with this email already exists' });
    }

    const admin = await Admin.create({
      name,
      email: email.toLowerCase(),
      password,
      role: role || 'admin',
      isActive: true
    });

    res.status(201).json({
      success: true,
      message: 'Admin registered successfully',
      data: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        isActive: admin.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

// Update admin details (Superadmin only)
export const updateAdmin = async (req, res, next) => {
  try {
    const { name, email, role, password, isActive } = req.body;
    const admin = await Admin.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }

    if (name) admin.name = name;
    if (role) admin.role = role;
    if (isActive !== undefined) admin.isActive = isActive;

    if (email && email.toLowerCase() !== admin.email) {
      const existing = await Admin.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Email already taken by another admin' });
      }
      admin.email = email.toLowerCase();
    }

    if (password) {
      admin.password = password; // triggers password hash on save
    }

    await admin.save();

    res.json({
      success: true,
      message: 'Admin updated successfully',
      data: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        isActive: admin.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

// Delete admin details (Superadmin only)
export const deleteAdmin = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }

    if (admin._id.toString() === req.admin.id) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account' });
    }

    await admin.deleteOne();
    res.json({ success: true, message: 'Admin deleted successfully' });
  } catch (err) {
    next(err);
  }
};
