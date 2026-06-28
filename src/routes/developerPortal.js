import express from 'express';
import {
  registerDeveloper,
  loginDeveloper,
  getDeveloperMe,
  getDeveloperDashboard,
  getDeveloperKeys,
  regenerateDeveloperKeys,
  toggleDeveloperKeys,
  updateDeveloperWebhook,
  getDeveloperLogs
} from '../controllers/developerController.js';
import { verifyDeveloper } from '../middleware/verifyToken.js';

const router = express.Router();

// Public developer routes
router.post('/register', registerDeveloper);
router.post('/login', loginDeveloper);

// Protected developer dashboard routes
router.get('/me', verifyDeveloper, getDeveloperMe);
router.get('/dashboard', verifyDeveloper, getDeveloperDashboard);
router.get('/keys', verifyDeveloper, getDeveloperKeys);
router.post('/keys/regenerate', verifyDeveloper, regenerateDeveloperKeys);
router.post('/keys/toggle', verifyDeveloper, toggleDeveloperKeys);
router.put('/webhook', verifyDeveloper, updateDeveloperWebhook);
router.get('/logs', verifyDeveloper, getDeveloperLogs);

export default router;
