import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Developer from '../models/Developer.js';
import DeveloperCredential from '../models/DeveloperCredential.js';
import ApiRequestLog from '../models/ApiRequestLog.js';
import Order from '../models/Order.js';

// Helper to generate new keys
const generateKeys = (developerId) => {
  const publicRand = crypto.randomBytes(16).toString('hex');
  const secretRand = crypto.randomBytes(24).toString('hex');

  const publicKey = `SOLVIX_PUBLIC_${publicRand}`;
  const secretKey = `SOLVIX_SECRET_${secretRand}`;
  const secretKeyHash = crypto.createHash('sha256').update(secretKey).digest('hex');

  return { developer: developerId, publicKey, secretKey, secretKeyHash };
};

// Register Developer
export const registerDeveloper = async (req, res, next) => {
  try {
    const { companyName, contactPerson, email, phone, website, businessType, description, password } = req.body;

    if (!companyName || !contactPerson || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields: companyName, contactPerson, email, phone, password' });
    }

    const existing = await Developer.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Developer email already registered' });
    }

    const developer = await Developer.create({
      companyName,
      contactPerson,
      email,
      phone,
      website,
      businessType,
      description,
      password,
      status: 'pending' // starts as pending
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful. Your account is pending admin approval.',
      data: {
        id: developer._id,
        companyName: developer.companyName,
        email: developer.email,
        status: developer.status
      }
    });
  } catch (err) {
    next(err);
  }
};

// Login Developer
export const loginDeveloper = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const developer = await Developer.findOne({ email });
    if (!developer) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await developer.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: developer._id, email: developer.email },
      process.env.DEVELOPER_JWT_SECRET || 'developer-fallback-secret-for-development-32chars-minimum',
      { expiresIn: '30d' }
    );

    res.json({
      success: true,
      token,
      data: {
        id: developer._id,
        companyName: developer.companyName,
        email: developer.email,
        status: developer.status
      }
    });
  } catch (err) {
    next(err);
  }
};

// Get current Developer profile
export const getDeveloperMe = async (req, res, next) => {
  try {
    const developer = await Developer.findById(req.developer.id).select('-password');
    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer profile not found' });
    }
    res.json({ success: true, data: developer });
  } catch (err) {
    next(err);
  }
};

// Get Developer Dashboard overview statistics
export const getDeveloperDashboard = async (req, res, next) => {
  try {
    const devId = req.developer.id;
    const developer = await Developer.findById(devId);

    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer profile not found' });
    }

    const totalRequests = await ApiRequestLog.countDocuments({ developerId: devId });
    const successfulDeliveries = await Order.countDocuments({ developer: devId, status: 'Delivered' });
    const failedRequests = await ApiRequestLog.countDocuments({ developerId: devId, statusCode: { $gte: 400 } });

    const credential = await DeveloperCredential.findOne({ developer: devId });
    const apiStatus = (developer.status === 'approved' && credential && credential.isActive) ? 'Active' : 'Inactive';

    res.json({
      success: true,
      data: {
        status: developer.status,
        apiStatus,
        totalRequests,
        successfulDeliveries,
        failedRequests
      }
    });
  } catch (err) {
    next(err);
  }
};

// Get Developer Credentials (excluding raw secret, which is only shown once)
export const getDeveloperKeys = async (req, res, next) => {
  try {
    const devId = req.developer.id;
    const credential = await DeveloperCredential.findOne({ developer: devId });

    if (!credential) {
      return res.json({ success: true, data: null });
    }

    res.json({
      success: true,
      data: {
        publicKey: credential.publicKey,
        isActive: credential.isActive,
        createdAt: credential.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
};

// Regenerate Developer Keys
export const regenerateDeveloperKeys = async (req, res, next) => {
  try {
    const devId = req.developer.id;
    
    // Check developer status
    const developer = await Developer.findById(devId);
    if (!developer || developer.status !== 'approved') {
      return res.status(403).json({ success: false, message: 'Forbidden: Only approved developers can generate keys' });
    }

    const keyData = generateKeys(devId);

    // Delete any existing keys and insert new one
    await DeveloperCredential.deleteMany({ developer: devId });
    const newCreds = await DeveloperCredential.create({
      developer: devId,
      publicKey: keyData.publicKey,
      secretKeyHash: keyData.secretKeyHash,
      isActive: true
    });

    res.json({
      success: true,
      message: 'API keys regenerated. Copy the secret key now; it will not be shown again.',
      data: {
        publicKey: newCreds.publicKey,
        secretKey: keyData.secretKey, // Raw secret shown ONLY ONCE
        isActive: newCreds.isActive,
        createdAt: newCreds.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
};

// Disable/Enable Keys
export const toggleDeveloperKeys = async (req, res, next) => {
  try {
    const devId = req.developer.id;
    const credential = await DeveloperCredential.findOne({ developer: devId });

    if (!credential) {
      return res.status(404).json({ success: false, message: 'No API keys found for this account' });
    }

    credential.isActive = !credential.isActive;
    await credential.save();

    res.json({
      success: true,
      message: `API keys ${credential.isActive ? 'enabled' : 'disabled'} successfully`,
      data: {
        publicKey: credential.publicKey,
        isActive: credential.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

// Update Webhook URL
export const updateDeveloperWebhook = async (req, res, next) => {
  try {
    const { webhookUrl } = req.body;
    if (!webhookUrl) {
      return res.status(400).json({ success: false, message: 'webhookUrl is required' });
    }

    const developer = await Developer.findById(req.developer.id);
    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer profile not found' });
    }

    developer.webhookUrl = webhookUrl;
    
    // Auto-generate webhook signing secret if not exists
    if (!developer.webhookSecret) {
      developer.webhookSecret = crypto.randomBytes(24).toString('hex');
    }

    await developer.save();

    res.json({
      success: true,
      message: 'Webhook settings updated successfully',
      data: {
        webhookUrl: developer.webhookUrl,
        webhookSecret: developer.webhookSecret
      }
    });
  } catch (err) {
    next(err);
  }
};

// Get API Request Logs for current developer
export const getDeveloperLogs = async (req, res, next) => {
  try {
    const devId = req.developer.id;
    const logs = await ApiRequestLog.find({ developerId: devId }).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, count: logs.length, data: logs });
  } catch (err) {
    next(err);
  }
};
