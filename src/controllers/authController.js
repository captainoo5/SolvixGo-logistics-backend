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
