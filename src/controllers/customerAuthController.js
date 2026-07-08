import Customer from '../models/Customer.js';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { sendWhatsAppNotification } from '../utils/whatsapp.js';
import { deleteFromCloudinary } from '../middleware/upload.js';

const generateCustomerToken = (id) => {
  return jwt.sign(
    { id },
    process.env.CUSTOMER_JWT_SECRET || 'customer-fallback-secret-for-development-32chars-minimum',
    { expiresIn: process.env.CUSTOMER_JWT_EXPIRES_IN || '30d' } // Session valid for 1 week
  );
};

// Helper to send Email OTP
const sendOtpEmail = async (email, otp) => {
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { 
          user: process.env.EMAIL_USER, 
          pass: process.env.EMAIL_PASS 
        }
      });
      
      await transporter.sendMail({
        from: `"Solvix Go" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: `Verify Your Solvix Go Account`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #1a1a2e; background-color: #f8f9fc;">
            <h2 style="color: #0D1B4D; border-bottom: 2px solid #F47B00; padding-bottom: 10px;">Verify Your Solvix Go Account</h2>
            <p>Thank you for registering with Solvix Go. Please use the following One-Time Password (OTP) to verify your account:</p>
            <div style="background-color: #ffffff; padding: 20px; border: 1px solid #ddd; border-radius: 8px; margin: 20px 0; text-align: center;">
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #F47B00;">${otp}</span>
            </div>
            <p>This OTP is valid for 10 minutes. If you did not request this, please ignore this email.</p>
          </div>
        `
      });
      console.log(`[OTP EMAIL SENT]: Verification code sent to ${email}`);
    } catch (err) {
      console.error('[OTP EMAIL ERROR]: Failed to send email:', err.message);
    }
  } else {
    console.log(`\n======================================================`);
    console.log(`[EMAIL OTP (MOCKED)]:`);
    console.log(`To: ${email}`);
    console.log(`OTP CODE: ${otp}`);
    console.log(`======================================================\n`);
  }
};

// Helper to send WhatsApp OTP
const sendOtpWhatsApp = async (phone, otp) => {
  const msg = `🔑 *SOLVIX GO — Account Verification*\n\nYour verification code is: *${otp}*\n\nIt is valid for 10 minutes.`;
  await sendWhatsAppNotification(phone, msg);
};

// Customer Registration
export const register = async (req, res, next) => {
  try {
    const { fullName, email, whatsappNumber, password, otpChannel } = req.body;
    
    if (!fullName || !email || !whatsappNumber || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email, whatsapp number and password' });
    }

    const targetChannel = otpChannel === 'whatsapp' ? 'whatsapp' : 'email';

    // Clean whatsapp number
    const cleanPhone = whatsappNumber.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return res.status(400).json({ success: false, message: 'Please provide a valid whatsapp number' });
    }

    // Check if customer already exists by phone or email
    const existingPhone = await Customer.findOne({ phone: cleanPhone });
    if (existingPhone) {
      return res.status(400).json({ success: false, message: 'An account with this whatsapp number already exists' });
    }

    const existingEmail = await Customer.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    // Create Customer
    const customer = await Customer.create({
      fullName,
      phone: cleanPhone,
      email: email.toLowerCase(),
      password,
      otpChannel: targetChannel,
      otp,
      otpExpires,
      isVerified: false,
      onboardingComplete: false,
      status: 'active'
    });

    // Dispatch OTP
    if (targetChannel === 'email') {
      await sendOtpEmail(customer.email, otp);
    } else {
      await sendOtpWhatsApp(customer.phone, otp);
    }

    res.status(201).json({
      success: true,
      message: `Account created. OTP sent via ${targetChannel}`,
      phone: customer.phone,
      email: customer.email,
      // Provide OTP in dev env to ease local testing
      ...(process.env.NODE_ENV !== 'production' && { devOtp: otp })
    });
  } catch (err) {
    next(err);
  }
};

// Customer Credentials Login
export const login = async (req, res, next) => {
  try {
    const { loginId, password } = req.body;
    if (!loginId || !password) {
      return res.status(400).json({ success: false, message: 'Please provide login ID (email or whatsapp number) and password' });
    }

    const cleanId = loginId.replace(/\D/g, '');
    let customer = null;

    if (cleanId.length >= 10) {
      // Login via phone
      customer = await Customer.findOne({ phone: cleanId });
    } else {
      // Login via email
      customer = await Customer.findOne({ email: loginId.trim().toLowerCase() });
    }

    if (!customer || !(await customer.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (customer.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is suspended' });
    }

    // Check if account is verified
    if (!customer.isVerified) {
      // Generate new OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      customer.otp = otp;
      customer.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
      await customer.save();

      // Resend OTP
      if (customer.otpChannel === 'email') {
        await sendOtpEmail(customer.email, otp);
      } else {
        await sendOtpWhatsApp(customer.phone, otp);
      }

      return res.status(403).json({
        success: false,
        requiresVerification: true,
        message: `Account is not verified. An OTP has been sent to your ${customer.otpChannel}.`,
        phone: customer.phone,
        email: customer.email,
        ...(process.env.NODE_ENV !== 'production' && { devOtp: otp })
      });
    }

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
        profileImage: customer.profileImage,
        isVerified: customer.isVerified,
        onboardingComplete: customer.onboardingComplete,
        status: customer.status,
        role: 'customer'
      }
    });
  } catch (err) {
    next(err);
  }
};

// Customer Google Auth (Continue with Google)
export const googleLogin = async (req, res, next) => {
  try {
    const { googleId, email, fullName } = req.body;
    if (!googleId || !email) {
      return res.status(400).json({ success: false, message: 'Google authentication details are incomplete' });
    }

    // Check if customer exists by googleId
    let customer = await Customer.findOne({ googleId });
    if (!customer) {
      // Check if customer exists by email
      customer = await Customer.findOne({ email: email.toLowerCase() });
      if (customer) {
        // Link googleId
        customer.googleId = googleId;
        customer.isVerified = true; // verified since Google has verified their email
        await customer.save();
      } else {
        // Create new customer
        // Since phone is required and unique, generate a temporary placeholder phone: 'google_<googleId>'
        const tempPhone = `google_${googleId.substring(0, 10)}_${Math.floor(Math.random() * 10000)}`;
        customer = await Customer.create({
          fullName,
          email: email.toLowerCase(),
          googleId,
          phone: tempPhone,
          isVerified: true,
          isEmailVerified: true,
          onboardingComplete: false,
          status: 'active'
        });
      }
    }

    if (customer.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is suspended' });
    }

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
        profileImage: customer.profileImage,
        isVerified: customer.isVerified,
        onboardingComplete: customer.onboardingComplete,
        status: customer.status,
        role: 'customer'
      }
    });
  } catch (err) {
    next(err);
  }
};

// Send / Resend OTP (for registration/login verification)
export const sendOtp = async (req, res, next) => {
  try {
    const { identifier, channel } = req.body; // identifier can be email or phone
    if (!identifier) {
      return res.status(400).json({ success: false, message: 'Please provide email or phone number' });
    }

    const cleanPhone = identifier.replace(/\D/g, '');
    let customer = null;

    if (cleanPhone.length >= 10) {
      customer = await Customer.findOne({ phone: cleanPhone });
    } else {
      customer = await Customer.findOne({ email: identifier.trim().toLowerCase() });
    }

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found' });
    }

    const targetChannel = channel === 'whatsapp' ? 'whatsapp' : (customer.otpChannel || 'email');

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    customer.otp = otp;
    customer.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    customer.otpChannel = targetChannel;
    await customer.save();

    // Dispatch OTP
    if (targetChannel === 'email') {
      await sendOtpEmail(customer.email, otp);
    } else {
      await sendOtpWhatsApp(customer.phone, otp);
    }

    res.json({
      success: true,
      message: `OTP sent successfully via ${targetChannel}`,
      phone: customer.phone,
      email: customer.email,
      ...(process.env.NODE_ENV !== 'production' && { devOtp: otp })
    });
  } catch (err) {
    next(err);
  }
};

// Verify OTP (Standard verification)
export const verifyOtp = async (req, res, next) => {
  try {
    const { identifier, otp } = req.body; // identifier is email or phone
    if (!identifier || !otp) {
      return res.status(400).json({ success: false, message: 'Please provide identifier and OTP' });
    }

    const cleanPhone = identifier.replace(/\D/g, '');
    let customer = null;

    if (cleanPhone.length >= 10) {
      customer = await Customer.findOne({ phone: cleanPhone });
    } else {
      customer = await Customer.findOne({ email: identifier.trim().toLowerCase() });
    }

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found' });
    }

    if (customer.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is suspended' });
    }

    if (!customer.otp || customer.otp !== otp || new Date() > customer.otpExpires) {
      return res.status(401).json({ success: false, message: 'Invalid or expired OTP' });
    }

    // Mark as verified
    customer.isVerified = true;
    if (customer.otpChannel === 'whatsapp') {
      customer.isPhoneVerified = true;
    } else {
      customer.isEmailVerified = true;
    }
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
        profileImage: customer.profileImage,
        isVerified: customer.isVerified,
        onboardingComplete: customer.onboardingComplete,
        status: customer.status,
        role: 'customer'
      }
    });
  } catch (err) {
    next(err);
  }
};

// Customer onboarding: complete profile by selecting account category and updating details
export const completeOnboarding = async (req, res, next) => {
  try {
    const { accountType, businessProfile, whatsappNumber, addresses } = req.body;
    const customer = await Customer.findById(req.customer.id);

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found' });
    }

    if (accountType) {
      if (!['individual', 'vendor', 'business'].includes(accountType)) {
        return res.status(400).json({ success: false, message: 'Invalid account category. Must be individual, business, or vendor.' });
      }
      customer.accountType = accountType;
    }

    if (whatsappNumber) {
      const cleanPhone = whatsappNumber.replace(/\D/g, '');
      if (cleanPhone.length >= 10) {
        // Ensure this number is not taken by someone else
        const duplicate = await Customer.findOne({ phone: cleanPhone, _id: { $ne: customer._id } });
        if (duplicate) {
          return res.status(400).json({ success: false, message: 'This whatsapp number is already taken' });
        }
        customer.phone = cleanPhone;
      }
    }

    if (businessProfile) {
      const parsedBusinessProfile = typeof businessProfile === 'string' ? JSON.parse(businessProfile) : businessProfile;
      customer.businessProfile = {
        ...customer.businessProfile,
        ...parsedBusinessProfile
      };
    }

    if (addresses) {
      const parsedAddresses = typeof addresses === 'string' ? JSON.parse(addresses) : addresses;
      if (!Array.isArray(parsedAddresses)) {
        return res.status(400).json({ success: false, message: 'Addresses must be an array' });
      }
      customer.addresses = parsedAddresses;
    }

    customer.onboardingComplete = true;
    await customer.save();

    res.json({
      success: true,
      message: 'Onboarding completed successfully',
      data: {
        id: customer._id,
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
        accountType: customer.accountType,
        businessProfile: customer.businessProfile,
        membershipTier: customer.membershipTier,
        addresses: customer.addresses,
        profileImage: customer.profileImage,
        isVerified: customer.isVerified,
        onboardingComplete: customer.onboardingComplete,
        status: customer.status,
        role: 'customer'
      }
    });
  } catch (err) {
    next(err);
  }
};

// Customer Forgot Password
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide an email address' });
    }

    const customer = await Customer.findOne({ email: email.toLowerCase() });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer with this email not found' });
    }

    // Short-lived 15m reset token
    const resetToken = jwt.sign(
      { id: customer._id }, 
      process.env.CUSTOMER_JWT_SECRET || 'customer-fallback-secret-for-development-32chars-minimum', 
      { expiresIn: '15m' }
    );

    const resetLink = `${process.env.CLIENT_URL || 'http://localhost:5173'}/customer/reset-password?token=${resetToken}`;

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { 
            user: process.env.EMAIL_USER, 
            pass: process.env.EMAIL_PASS 
          }
        });

        await transporter.sendMail({
          from: `"Solvix Go Support" <${process.env.EMAIL_USER}>`,
          to: customer.email,
          subject: 'Reset Your Password - Solvix Go',
          html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #1a1a2e; background-color: #f8f9fc;">
              <h2 style="color: #0D1B4D; border-bottom: 2px solid #F47B00; padding-bottom: 10px;">Reset Your Password</h2>
              <p>Hello ${customer.fullName || 'User'},</p>
              <p>We received a request to reset your password. Click the link below to set a new password:</p>
              <div style="margin: 20px 0;">
                <a href="${resetLink}" style="background-color: #F47B00; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
              </div>
              <p>If the button doesn't work, copy and paste this URL into your browser:</p>
              <p style="word-break: break-all; color: #F47B00;">${resetLink}</p>
              <p>This link is valid for 15 minutes. If you did not make this request, please ignore this email.</p>
            </div>
          `
        });
        console.log(`[RESET EMAIL SENT]: Password reset link sent to ${customer.email}`);
      } catch (err) {
        console.error('[RESET EMAIL ERROR]: Failed to send email:', err.message);
      }
    } else {
      console.log(`\n======================================================`);
      console.log(`[PASSWORD RESET EMAIL (MOCKED)]`);
      console.log(`To: ${customer.email}`);
      console.log(`Reset Link: ${resetLink}`);
      console.log(`======================================================\n`);
    }

    res.json({
      success: true,
      message: 'Password reset link generated and dispatched successfully.',
      ...(process.env.NODE_ENV !== 'production' && { resetLink })
    });
  } catch (err) {
    next(err);
  }
};

// Customer Reset Password
export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, message: 'Token and new password are required' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.CUSTOMER_JWT_SECRET || 'customer-fallback-secret-for-development-32chars-minimum');
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid or expired password reset token' });
    }

    const customer = await Customer.findById(decoded.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    customer.password = password; // pre('save') hook handles hashing
    await customer.save();

    res.json({ success: true, message: 'Password has been reset successfully. Please log in.' });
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
      const parsedBusinessProfile = typeof businessProfile === 'string' ? JSON.parse(businessProfile) : businessProfile;
      customer.businessProfile = {
        ...customer.businessProfile,
        ...parsedBusinessProfile
      };
    }

    if (addresses !== undefined) {
      const parsedAddresses = typeof addresses === 'string' ? JSON.parse(addresses) : addresses;
      if (!Array.isArray(parsedAddresses)) {
        return res.status(400).json({ success: false, message: 'Addresses must be an array' });
      }
      customer.addresses = parsedAddresses;
    }

    // Process profile image upload
    if (req.file) {
      if (customer.profileImage && (customer.profileImage.publicId || customer.profileImage.url)) {
        await deleteFromCloudinary(customer.profileImage.publicId, customer.profileImage.url);
      }
      customer.profileImage = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/customer-profiles/${req.file.filename}`,
        publicId: req.file.filename
      };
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
        profileImage: customer.profileImage,
        isVerified: customer.isVerified,
        onboardingComplete: customer.onboardingComplete,
        status: customer.status,
        role: 'customer'
      }
    });
  } catch (err) {
    next(err);
  }
};
