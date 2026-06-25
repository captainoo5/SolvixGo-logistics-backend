import express from 'express';
import { getRiders, createRider, updateRider, toggleRiderActive, deleteRider, verifyRiderStatus } from '../controllers/riderController.js';
import { verifyAdmin, verifySuperadmin } from '../middleware/verifyToken.js';

const router = express.Router();

router.get('/', verifyAdmin, getRiders);
router.post('/', verifySuperadmin, createRider);
router.put('/:id', verifySuperadmin, updateRider);
router.patch('/:id/toggle', verifySuperadmin, toggleRiderActive);
router.patch('/:id/verify-status', verifyAdmin, verifyRiderStatus);
router.delete('/:id', verifySuperadmin, deleteRider);

export default router;
