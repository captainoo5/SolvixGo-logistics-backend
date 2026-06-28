import crypto from 'crypto';
import Developer from '../models/Developer.js';
import DeveloperCredential from '../models/DeveloperCredential.js';
import ApiRequestLog from '../models/ApiRequestLog.js';

export const verifyDeveloperKey = async (req, res, next) => {
  const startTime = Date.now();
  const publicKey = req.headers['x-solvix-public-key'];
  const secretKey = req.headers['x-solvix-secret-key'];

  if (!publicKey || !secretKey) {
    return res.status(401).json({ success: false, message: 'Unauthorized: Missing API credentials (X-Solvix-Public-Key and X-Solvix-Secret-Key)' });
  }

  try {
    const credential = await DeveloperCredential.findOne({ publicKey });
    if (!credential || !credential.isActive) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Invalid or inactive Public Key' });
    }

    const secretHash = crypto.createHash('sha256').update(secretKey).digest('hex');
    if (credential.secretKeyHash !== secretHash) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Invalid Secret Key' });
    }

    const developer = await Developer.findById(credential.developer);
    if (!developer) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Developer not found' });
    }

    if (developer.status !== 'approved') {
      return res.status(403).json({ success: false, message: `Forbidden: Developer account is currently ${developer.status}` });
    }

    req.developer = developer;
    req.developerCredential = credential;

    // Hook res.on('finish') to log the API request
    res.on('finish', async () => {
      const responseTime = Date.now() - startTime;
      try {
        await ApiRequestLog.create({
          developerId: developer._id,
          endpoint: req.originalUrl,
          method: req.method,
          statusCode: res.statusCode,
          responseTime
        });
      } catch (logErr) {
        console.error('[API Log Error] Failed to write API request log:', logErr);
      }
    });

    next();
  } catch (err) {
    next(err);
  }
};
