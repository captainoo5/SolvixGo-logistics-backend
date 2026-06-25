import Customer from '../models/Customer.js';
import jwt from 'jsonwebtoken';

const generateCustomerToken = (id) => {
  return jwt.sign(
    { id },
    process.env.CUSTOMER_JWT_SECRET || 'customer-fallback-secret-for-development-32chars-minimum',
    { expiresIn: process.env.CUSTOMER_JWT_EXPIRES_IN || '30d' }
  );
};

// Send OTP
export const sendOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Please provide phone number' });
    }

    // Clean phone number (strip non-digits)
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return res.status(400).json({ success: false, message: 'Please provide a valid phone number' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    let customer = await Customer.findOne({ phone: cleanPhone });
    if (!customer) {
      // Auto-register
      customer = await Customer.create({
        phone: cleanPhone,
        isPhoneVerified: false,
        status: 'active' // Active by default, verified on OTP verification
      });
    }

    customer.otp = otp;
    customer.otpExpires = otpExpires;
    await customer.save();

    // Log OTP to console (Simulating SMS Gateway integration)
    console.log(`\n======================================================`);
    console.log(`[SMS OTP]: Sent to +${cleanPhone}`);
    console.log(`[OTP CODE]: ${otp}`);
    console.log(`======================================================\n`);

    res.json({
      success: true,
      message: 'OTP sent successfully',
      // Include OTP in response for development / non-production envs to ease local testing
      ...(process.env.NODE_ENV !== 'production' && { devOtp: otp })
    });
  } catch (err) {
    next(err);
  }
};

// Verify OTP
export const verifyOtp = async (req, res, next) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) {
      return res.status(400).json({ success: false, message: 'Please provide phone number and OTP' });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const customer = await Customer.findOne({ phone: cleanPhone });

    if (!customer) {
      return res.status(401).json({ success: false, message: 'Invalid phone number or OTP' });
    }

    if (customer.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is suspended' });
    }

    if (!customer.otp || customer.otp !== otp || new Date() > customer.otpExpires) {
      return res.status(401).json({ success: false, message: 'Invalid or expired OTP' });
    }

    // Mark as verified
    customer.isPhoneVerified = true;
    customer.otp = undefined;
    customer.otpExpires = undefined;
    await customer.save();

    const token = generateCustomerToken(customer._id);

    res.json({
      success: true,
      token,
      customer: {
        id: customer._id,
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
        accountType: customer.accountType,
        businessProfile: customer.businessProfile,
        membershipTier: customer.membershipTier,
        addresses: customer.addresses,
        isPhoneVerified: customer.isPhoneVerified,
        status: customer.status,
        role: 'customer'
      }
    });
  } catch (err) {
    next(err);
  }
};

// Get current customer profile
export const getMe = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.customer.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found' });
    }
    res.json({ success: true, data: customer });
  } catch (err) {
    next(err);
  }
};

// Update profile
export const updateProfile = async (req, res, next) => {
  try {
    const { fullName, email, accountType, businessProfile, addresses } = req.body;
    const customer = await Customer.findById(req.customer.id);

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found' });
    }

    if (fullName !== undefined) customer.fullName = fullName;
    if (email !== undefined) customer.email = email;
    if (accountType !== undefined) {
      if (!['individual', 'vendor', 'business'].includes(accountType)) {
        return res.status(400).json({ success: false, message: 'Invalid account type' });
      }
      customer.accountType = accountType;
    }
    
    if (businessProfile !== undefined) {
      customer.businessProfile = {
        ...customer.businessProfile,
        ...businessProfile
      };
    }

    if (addresses !== undefined) {
      if (!Array.isArray(addresses)) {
        return res.status(400).json({ success: false, message: 'Addresses must be an array' });
      }
      customer.addresses = addresses;
    }

    await customer.save();

    res.json({
      success: true,
      data: {
        id: customer._id,
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
        accountType: customer.accountType,
        businessProfile: customer.businessProfile,
        membershipTier: customer.membershipTier,
        addresses: customer.addresses,
        isPhoneVerified: customer.isPhoneVerified,
        status: customer.status,
        role: 'customer'
      }
    });
  } catch (err) {
    next(err);
  }
};
