import crypto from 'crypto';
import Developer from '../models/Developer.js';
import DeveloperCredential from '../models/DeveloperCredential.js';
import ApiRequestLog from '../models/ApiRequestLog.js';

// Get all developers
export const getDevelopers = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status) {
      filter.status = status;
    }

    const developers = await Developer.find(filter).sort({ createdAt: -1 });
    
    // Attach key active status to each developer
    const result = await Promise.all(developers.map(async (dev) => {
      const credential = await DeveloperCredential.findOne({ developer: dev._id });
      return {
        ...dev.toObject(),
        apiEnabled: credential ? credential.isActive : false,
        publicKey: credential ? credential.publicKey : null
      };
    }));

    res.json({ success: true, count: result.length, data: result });
  } catch (err) {
    next(err);
  }
};

// Approve Developer registration
export const approveDeveloper = async (req, res, next) => {
  try {
    const developer = await Developer.findById(req.params.id);
    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer not found' });
    }

    developer.status = 'approved';
    await developer.save();

    // Auto-generate keys upon approval
    const publicRand = crypto.randomBytes(16).toString('hex');
    const secretRand = crypto.randomBytes(24).toString('hex');

    const publicKey = `SOLVIX_PUBLIC_${publicRand}`;
    const secretKey = `SOLVIX_SECRET_${secretRand}`;
    const secretKeyHash = crypto.createHash('sha256').update(secretKey).digest('hex');

    // Remove any existing credentials and insert new ones
    await DeveloperCredential.deleteMany({ developer: developer._id });
    await DeveloperCredential.create({
      developer: developer._id,
      publicKey,
      secretKeyHash,
      isActive: true
    });

    res.json({
      success: true,
      message: 'Developer application approved successfully. Initial API keys created.',
      data: {
        id: developer._id,
        companyName: developer.companyName,
        status: developer.status,
        credentials: {
          publicKey,
          secretKey // Raw secret key shown ONLY ONCE
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

// Reject Developer registration
export const rejectDeveloper = async (req, res, next) => {
  try {
    const developer = await Developer.findById(req.params.id);
    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer not found' });
    }

    developer.status = 'rejected';
    await developer.save();

    res.json({
      success: true,
      message: 'Developer application rejected successfully',
      data: developer
    });
  } catch (err) {
    next(err);
  }
};

// Suspend Developer
export const suspendDeveloper = async (req, res, next) => {
  try {
    const developer = await Developer.findById(req.params.id);
    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer not found' });
    }

    developer.status = 'suspended';
    await developer.save();

    // Deactivate credentials
    await DeveloperCredential.updateMany({ developer: developer._id }, { isActive: false });

    res.json({
      success: true,
      message: 'Developer account suspended and API keys disabled',
      data: developer
    });
  } catch (err) {
    next(err);
  }
};

// Activate suspended Developer
export const activateDeveloper = async (req, res, next) => {
  try {
    const developer = await Developer.findById(req.params.id);
    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer not found' });
    }

    developer.status = 'approved';
    await developer.save();

    // Reactivate credentials
    await DeveloperCredential.updateMany({ developer: developer._id }, { isActive: true });

    res.json({
      success: true,
      message: 'Developer account reactivated and API keys enabled',
      data: developer
    });
  } catch (err) {
    next(err);
  }
};

// Admin regenerate developer key
export const adminRegenerateDeveloperKeys = async (req, res, next) => {
  try {
    const developer = await Developer.findById(req.params.id);
    if (!developer) {
      return res.status(404).json({ success: false, message: 'Developer not found' });
    }

    if (developer.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Cannot generate keys for a non-approved developer' });
    }

    const publicRand = crypto.randomBytes(16).toString('hex');
    const secretRand = crypto.randomBytes(24).toString('hex');

    const publicKey = `SOLVIX_PUBLIC_${publicRand}`;
    const secretKey = `SOLVIX_SECRET_${secretRand}`;
    const secretKeyHash = crypto.createHash('sha256').update(secretKey).digest('hex');

    await DeveloperCredential.deleteMany({ developer: developer._id });
    await DeveloperCredential.create({
      developer: developer._id,
      publicKey,
      secretKeyHash,
      isActive: true
    });

    res.json({
      success: true,
      message: 'API keys regenerated successfully. Copy secret key now.',
      data: {
        publicKey,
        secretKey // Raw secret key shown ONLY ONCE
      }
    });
  } catch (err) {
    next(err);
  }
};

// Get API logs for admin auditing
export const getAdminApiLogs = async (req, res, next) => {
  try {
    const logs = await ApiRequestLog.find()
      .populate('developerId', 'companyName email')
      .sort({ createdAt: -1 })
      .limit(200);

    res.json({ success: true, count: logs.length, data: logs });
  } catch (err) {
    next(err);
  }
};
