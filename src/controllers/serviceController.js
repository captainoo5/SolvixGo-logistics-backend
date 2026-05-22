import Service from '../models/Service.js';
import { deleteFromCloudinary } from '../middleware/upload.js';

export const getServices = async (req, res, next) => {
  try {
    const services = await Service.find({ isActive: true }).sort({ displayOrder: 1 });
    res.json({ success: true, count: services.length, data: services });
  } catch (err) {
    next(err);
  }
};

export const getAllServices = async (req, res, next) => {
  try {
    const services = await Service.find().sort({ displayOrder: 1 });
    res.json({ success: true, count: services.length, data: services });
  } catch (err) {
    next(err);
  }
};

export const createService = async (req, res, next) => {
  try {
    const { name, description, badge, displayOrder } = req.body;
    
    let icon;
    if (req.file) {
      icon = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/services/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    const service = await Service.create({
      name,
      description,
      icon,
      badge,
      displayOrder: displayOrder ? parseInt(displayOrder) : 0
    });
    
    res.status(201).json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
};

export const updateService = async (req, res, next) => {
  try {
    const { name, description, badge, displayOrder, isActive } = req.body;
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }
    
    if (name) service.name = name;
    if (description) service.description = description;
    if (badge !== undefined) service.badge = badge;
    if (displayOrder !== undefined) service.displayOrder = parseInt(displayOrder);
    if (isActive !== undefined) service.isActive = isActive === 'true' || isActive === true;
    
    if (req.file) {
      // Delete the old icon asset first
      const oldFilePath = service.icon?.url?.startsWith('/') ? `public${service.icon.url}` : null;
      await deleteFromCloudinary(service.icon?.publicId, oldFilePath);
      
      service.icon = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/services/${req.file.filename}`,
        publicId: req.file.filename
      };
    }
    
    await service.save();
    res.json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
};

export const toggleServiceActive = async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }
    
    service.isActive = !service.isActive;
    await service.save();
    
    res.json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
};

export const deleteService = async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }
    
    // Delete Cloudinary resource or local disk image
    const oldFilePath = service.icon?.url?.startsWith('/') ? `public${service.icon.url}` : null;
    await deleteFromCloudinary(service.icon?.publicId, oldFilePath);
    
    await service.deleteOne();
    res.json({ success: true, message: 'Service deleted successfully' });
  } catch (err) {
    next(err);
  }
};
