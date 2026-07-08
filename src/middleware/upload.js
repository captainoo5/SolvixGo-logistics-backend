import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';
import fs from 'fs';
import path from 'path';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
});

const isCloudinaryConfigured = 
  process.env.CLOUDINARY_CLOUD_NAME && 
  process.env.CLOUDINARY_API_KEY && 
  process.env.CLOUDINARY_API_SECRET;

const makeUploader = (folder) => {
  let storage;

  if (isCloudinaryConfigured) {
    storage = new CloudinaryStorage({
      cloudinary,
      params: {
        folder: `solvixgo/${folder}`,
        allowed_formats: ['jpg', 'jpeg', 'png','svg', 'webp'],
        transformation: [{ quality: 'auto', fetch_format: 'auto' }]
      }
    });
  } else {
    // Local disk fallback
    const localPath = path.join(process.cwd(), 'public', 'uploads', folder);
    if (!fs.existsSync(localPath)) {
      fs.mkdirSync(localPath, { recursive: true });
    }
    storage = multer.diskStorage({
      destination: (req, file, cb) => {
        cb(null, localPath);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
      }
    });
  }

  // Common file filtering
  const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WEBP images are allowed.'), false);
    }
  };

  return multer({ 
    storage, 
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max limit
    fileFilter
  });
};

export const uploadPartner = makeUploader('partners').single('logo');
export const uploadService = makeUploader('services').single('icon');
export const uploadTestimonial = makeUploader('testimonials').single('photo');
export const uploadBlog = makeUploader('blog').single('coverImage');
export const uploadHero = makeUploader('hero').single('image');
export const uploadMember = makeUploader('members').single('image');
export const uploadRiderDoc = makeUploader('rider-docs').single('vehicleDocs');
export const uploadProofOfDelivery = makeUploader('proof-of-delivery').single('photo');
export const uploadCustomerProfile = makeUploader('customer-profiles').single('profileImage');


// Helper: Delete old image when replacing/deleting resource
export const deleteFromCloudinary = async (publicId, filePath) => {
  if (isCloudinaryConfigured && publicId) {
    try {
      await cloudinary.uploader.destroy(publicId);
    } catch (err) {
      console.error('Cloudinary destroy error:', err.message);
    }
  } else if (filePath) {
    // If we used disk storage fallback, delete the local file
    try {
      const fullPath = path.join(process.cwd(), filePath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    } catch (err) {
      console.error('Local file deletion error:', err.message);
    }
  }
};
