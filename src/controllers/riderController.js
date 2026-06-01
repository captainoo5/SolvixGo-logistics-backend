import Rider from '../models/Rider.js';

export const getRiders = async (req, res, next) => {
  try {
    const riders = await Rider.find().sort({ createdAt: -1 });
    res.json({ success: true, count: riders.length, data: riders });
  } catch (err) {
    next(err);
  }
};

export const createRider = async (req, res, next) => {
  try {
    const { name, email, phone, username, password, riderCode } = req.body;
    if (!name || !email || !phone || !username || !password || !riderCode) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const existingEmail = await Rider.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const existingUsername = await Rider.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({ success: false, message: 'Username already taken' });
    }

    const existingCode = await Rider.findOne({ riderCode: riderCode.toUpperCase() });
    if (existingCode) {
      return res.status(400).json({ success: false, message: 'Rider code already exists' });
    }

    const rider = await Rider.create({
      name,
      email,
      phone,
      username,
      password,
      riderCode: riderCode.toUpperCase()
    });

    res.status(201).json({
      success: true,
      data: {
        id: rider._id,
        name: rider.name,
        email: rider.email,
        phone: rider.phone,
        username: rider.username,
        riderCode: rider.riderCode,
        isActive: rider.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

export const updateRider = async (req, res, next) => {
  try {
    const { name, email, phone, username, riderCode, password } = req.body;
    const rider = await Rider.findById(req.params.id);

    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    if (name) rider.name = name;
    if (phone) rider.phone = phone;

    if (email && email.toLowerCase() !== rider.email) {
      const existingEmail = await Rider.findOne({ email: email.toLowerCase() });
      if (existingEmail) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }
      rider.email = email.toLowerCase();
    }

    if (username && username !== rider.username) {
      const existingUsername = await Rider.findOne({ username });
      if (existingUsername) {
        return res.status(400).json({ success: false, message: 'Username already taken' });
      }
      rider.username = username;
    }

    if (riderCode && riderCode.toUpperCase() !== rider.riderCode) {
      const existingCode = await Rider.findOne({ riderCode: riderCode.toUpperCase() });
      if (existingCode) {
        return res.status(400).json({ success: false, message: 'Rider code already exists' });
      }
      rider.riderCode = riderCode.toUpperCase();
    }

    if (password) {
      rider.password = password; // triggers the pre('save') hash
    }

    await rider.save();

    res.json({
      success: true,
      data: {
        id: rider._id,
        name: rider.name,
        email: rider.email,
        phone: rider.phone,
        username: rider.username,
        riderCode: rider.riderCode,
        isActive: rider.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

export const toggleRiderActive = async (req, res, next) => {
  try {
    const rider = await Rider.findById(req.params.id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    rider.isActive = !rider.isActive;
    await rider.save();

    res.json({
      success: true,
      data: {
        id: rider._id,
        name: rider.name,
        isActive: rider.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

export const deleteRider = async (req, res, next) => {
  try {
    const rider = await Rider.findById(req.params.id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    await rider.deleteOne();
    res.json({ success: true, message: 'Rider account deleted successfully' });
  } catch (err) {
    next(err);
  }
};
