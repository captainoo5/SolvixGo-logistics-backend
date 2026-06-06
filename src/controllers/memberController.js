import Member from '../models/Member.js';
import slugify from 'slugify';
import { deleteFromCloudinary } from '../middleware/upload.js';

const generateSlug = async (name) => {
  let slug = slugify(name, { lower: true, strict: true });
  const exists = await Member.findOne({ slug });
  if (exists) {
    slug = `${slug}-${Date.now()}`;
  }
  return slug;
};

export const createMember = async (req, res, next) => {
  try {
    const { name, role, hobby, history } = req.body;

    if (!name || !role) {
      return res.status(400).json({ success: false, message: 'Name and role are required' });
    }

    let image;
    if (req.file) {
      image = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/members/${req.file.filename}`,
        publicId: req.file.filename
      };
    }

    const slug = await generateSlug(name);

    const member = await Member.create({
      name,
      slug,
      role,
      hobby,
      history,
      image
    });

    res.status(201).json({ success: true, data: member });
  } catch (err) {
    next(err);
  }
};

export const updateMember = async (req, res, next) => {
  try {
    const { name, role, hobby, history, isActive } = req.body;
    const member = await Member.findById(req.params.id);

    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    if (name && name !== member.name) {
      member.name = name;
      member.slug = await generateSlug(name);
    }

    if (role) member.role = role;
    if (hobby !== undefined) member.hobby = hobby;
    if (history !== undefined) member.history = history;
    if (isActive !== undefined) {
      member.isActive = isActive === 'true' || isActive === true;
    }

    if (req.file) {
      const oldFilePath = member.image?.url?.startsWith('/') ? `public${member.image.url}` : null;
      await deleteFromCloudinary(member.image?.publicId, oldFilePath);

      member.image = {
        url: req.file.path.startsWith('http') ? req.file.path : `/uploads/members/${req.file.filename}`,
        publicId: req.file.filename
      };
    }

    await member.save();
    res.json({ success: true, data: member });
  } catch (err) {
    next(err);
  }
};

export const deleteMember = async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    const oldFilePath = member.image?.url?.startsWith('/') ? `public${member.image.url}` : null;
    await deleteFromCloudinary(member.image?.publicId, oldFilePath);

    await member.deleteOne();
    res.json({ success: true, message: 'Member deleted successfully' });
  } catch (err) {
    next(err);
  }
};

export const getMemberBySlug = async (req, res, next) => {
  try {
    const member = await Member.findOne({ slug: req.params.slug, isActive: true });
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found or inactive' });
    }
    res.json({ success: true, data: member });
  } catch (err) {
    next(err);
  }
};

export const getAllMembers = async (req, res, next) => {
  try {
    const query = {};
    // If not superadmin/admin, maybe filter by active members only.
    // Let's check query params or return all since admins need all.
    const members = await Member.find(query).sort({ createdAt: -1 });
    res.json({ success: true, count: members.length, data: members });
  } catch (err) {
    next(err);
  }
};
