import Partner from '../models/Partner.js';
import { deleteFromCloudinary } from '../middleware/upload.js';

export const getPartners = async (req, res, next) => {
  try {
    const partners = await Partner.find({ isActive: true }).select('-apiKeyHash -webhookSecret -apiKeyPrefix').sort({ createdAt: -1 });
    res.json({ success: true, count: partners.length, data: partners });
  } catch (err) {
    next(err);
  }
};

export const getAllPartners = async (req, res, next) => {
  try {
    const partners = await Partner.find().sort({ createdAt: -1 });
    res.json({ success: true, count: partners.length, data: partners });
  } catch (err) {
    next(err);
  }
};

export const createPartner = async (req, res, next) => {
  try {
    const { name, website, billingPlan, billingDueDay } = req.body;
    
    let logo;
    if (req.file) {
      logo = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/partners/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    const partner = await Partner.create({
      name,
      logo,
      website,
      billingPlan: billingPlan || 'None',
      billingDueDay: billingDueDay ? Number(billingDueDay) : undefined
    });
    
    res.status(201).json({ success: true, data: partner });
  } catch (err) {
    next(err);
  }
};

export const updatePartner = async (req, res, next) => {
  try {
    const { name, website, isActive, billingPlan, billingDueDay } = req.body;
    const partner = await Partner.findById(req.params.id);
    
    if (!partner) {
      return res.status(404).json({ success: false, message: 'Partner not found' });
    }
    
    if (name) partner.name = name;
    if (website !== undefined) partner.website = website;
    if (isActive !== undefined) partner.isActive = isActive === 'true' || isActive === true;
    if (billingPlan !== undefined) partner.billingPlan = billingPlan;
    if (billingDueDay !== undefined) {
      partner.billingDueDay = billingDueDay ? Number(billingDueDay) : undefined;
    }
    
    if (req.file) {
      const oldFilePath = partner.logo?.url?.startsWith('/') ? `public${partner.logo.url}` : null;
      await deleteFromCloudinary(partner.logo?.publicId, oldFilePath);
      
      partner.logo = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/partners/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    await partner.save();
    res.json({ success: true, data: partner });
  } catch (err) {
    next(err);
  }
};

export const togglePartnerActive = async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id);
    if (!partner) {
      return res.status(404).json({ success: false, message: 'Partner not found' });
    }
    
    partner.isActive = !partner.isActive;
    await partner.save();
    
    res.json({ success: true, data: partner });
  } catch (err) {
    next(err);
  }
};

export const deletePartner = async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id);
    if (!partner) {
      return res.status(404).json({ success: false, message: 'Partner not found' });
    }
    
    const oldFilePath = partner.logo?.url?.startsWith('/') ? `public${partner.logo.url}` : null;
    await deleteFromCloudinary(partner.logo?.publicId, oldFilePath);
    
    await partner.deleteOne();
    res.json({ success: true, message: 'Partner deleted successfully' });
  } catch (err) {
    next(err);
  }
};

export const generatePartnerApiKey = async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id);
    if (!partner) {
      return res.status(404).json({ success: false, message: 'Partner not found' });
    }

    const crypto = await import('crypto');
    const randomBytes = crypto.randomBytes(24).toString('hex');
    const apiKey = `svgo_${randomBytes}`;
    const apiKeyPrefix = apiKey.substring(0, 12);
    const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    partner.apiKeyPrefix = apiKeyPrefix;
    partner.apiKeyHash = apiKeyHash;
    partner.integrationType = 'api';
    
    if (!partner.webhookSecret) {
      partner.webhookSecret = crypto.randomBytes(24).toString('hex');
    }

    await partner.save();

    res.json({
      success: true,
      message: 'API Key generated successfully. Please copy it now as it will not be shown again.',
      apiKey,
      data: {
        id: partner._id,
        name: partner.name,
        apiKeyPrefix: partner.apiKeyPrefix,
        webhookUrl: partner.webhookUrl,
        webhookSecret: partner.webhookSecret,
        status: partner.status,
        integrationType: partner.integrationType
      }
    });
  } catch (err) {
    next(err);
  }
};
