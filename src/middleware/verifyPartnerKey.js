import crypto from 'crypto';
import Partner from '../models/Partner.js';

export const verifyPartnerKey = async (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) {
    return res.status(401).json({ success: false, message: 'Unauthorized: API Key missing' });
  }

  const prefix = apiKey.substring(0, 8);
  try {
    const partner = await Partner.findOne({ apiKeyPrefix: prefix });
    if (!partner || partner.status !== 'active') {
      return res.status(401).json({ success: false, message: 'Unauthorized: Invalid API Key or inactive partner' });
    }

    const hash = crypto.createHash('sha256').update(apiKey).digest('hex');
    if (partner.apiKeyHash !== hash) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Invalid API Key' });
    }

    req.partner = partner;
    next();
  } catch (err) {
    next(err);
  }
};
