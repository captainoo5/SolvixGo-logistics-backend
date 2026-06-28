import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Rider from '../models/Rider.js';
import Customer from '../models/Customer.js';
import Developer from '../models/Developer.js';

export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  
  if (!token) {
    return res.status(401).json({ success: false, message: 'Unauthorized: Access token missing' });
  }
  
  // Try Admin verification first
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret-for-development-32chars-minimum');
    const admin = await Admin.findById(decoded.id);
    if (admin && admin.isActive) {
      req.admin = { id: admin._id.toString(), name: admin.name, email: admin.email, role: admin.role };
      req.userRole = admin.role;
      return next();
    }
  } catch (err) {
    // Ignore and proceed to rider verification
  }

  // Try Rider verification
  try {
    const decoded = jwt.verify(token, process.env.RIDER_JWT_SECRET || 'rider-fallback-secret-for-development-32chars-minimum');
    const rider = await Rider.findById(decoded.id);
    if (rider && rider.verificationStatus === 'approved') {
      req.rider = { id: rider._id.toString(), name: rider.name, email: rider.email, riderCode: rider.riderCode, role: 'rider' };
      req.userRole = 'rider';
      return next();
    }
  } catch (err) {
    // Ignore and proceed to customer verification
  }

  // Try Customer verification
  try {
    const decoded = jwt.verify(token, process.env.CUSTOMER_JWT_SECRET || 'customer-fallback-secret-for-development-32chars-minimum');
    const customer = await Customer.findById(decoded.id);
    if (customer && customer.status === 'active') {
      req.customer = { id: customer._id.toString(), fullName: customer.fullName, phone: customer.phone, role: 'customer' };
      req.userRole = 'customer';
      return next();
    }
  } catch (err) {
    // Ignore
  }

  // Try Developer verification
  try {
    const decoded = jwt.verify(token, process.env.DEVELOPER_JWT_SECRET || 'developer-fallback-secret-for-development-32chars-minimum');
    const developer = await Developer.findById(decoded.id);
    if (developer) {
      req.developer = { id: developer._id.toString(), companyName: developer.companyName, email: developer.email, role: 'developer' };
      req.userRole = 'developer';
      return next();
    }
  } catch (err) {
    // Ignore
  }

  return res.status(401).json({ success: false, message: 'Unauthorized: Invalid or expired token' });
};

export const verifySuperadmin = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.userRole === 'superadmin') {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Forbidden: Superadmin access required' });
    }
  });
};

export const verifyAdmin = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.userRole === 'admin' || req.userRole === 'superadmin') {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Forbidden: Admin access required' });
    }
  });
};

export const verifyRider = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.userRole === 'rider') {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Forbidden: Rider access required' });
    }
  });
};

export const verifyCustomer = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.userRole === 'customer') {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Forbidden: Customer access required' });
    }
  });
};

export const verifyAdminOrRider = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.userRole === 'admin' || req.userRole === 'superadmin' || req.userRole === 'rider') {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Forbidden: Unauthorized access' });
    }
  });
};

export const verifyDeveloper = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.userRole === 'developer') {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Forbidden: Developer access required' });
    }
  });
};
