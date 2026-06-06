import express from 'express';
import { 
  createMember, 
  updateMember, 
  deleteMember, 
  getMemberBySlug, 
  getAllMembers 
} from '../controllers/memberController.js';
import { verifyToken, verifySuperadmin } from '../middleware/verifyToken.js';
import { uploadMember } from '../middleware/upload.js';

const router = express.Router();

// Public routes
router.get('/', getAllMembers);
router.get('/:slug', getMemberBySlug);

// Superadmin protected routes
router.post('/', verifySuperadmin, uploadMember, createMember);
router.put('/:id', verifySuperadmin, uploadMember, updateMember);
router.delete('/:id', verifySuperadmin, deleteMember);

export default router;
