import express from 'express';
import {
  getDevelopers,
  approveDeveloper,
  rejectDeveloper,
  suspendDeveloper,
  activateDeveloper,
  adminRegenerateDeveloperKeys,
  getAdminApiLogs
} from '../controllers/adminDeveloperController.js';
import { verifyAdmin } from '../middleware/verifyToken.js';

const router = express.Router();

// Apply verifyAdmin middleware to all routes in this router
router.use(verifyAdmin);

router.get('/', getDevelopers);
router.patch('/:id/approve', approveDeveloper);
router.patch('/:id/reject', rejectDeveloper);
router.patch('/:id/suspend', suspendDeveloper);
router.patch('/:id/activate', activateDeveloper);
router.post('/:id/regenerate-keys', adminRegenerateDeveloperKeys);
router.get('/logs', getAdminApiLogs);

export default router;
