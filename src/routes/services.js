import express from 'express';
import { getServices, getAllServices, createService, updateService, toggleServiceActive, deleteService } from '../controllers/serviceController.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { uploadService } from '../middleware/upload.js';

const router = express.Router();

router.get('/', getServices);
router.get('/all', verifyToken, getAllServices);
router.post('/', verifyToken, uploadService, createService);
router.put('/:id', verifyToken, uploadService, updateService);
router.patch('/:id/toggle', verifyToken, toggleServiceActive);
router.delete('/:id', verifyToken, deleteService);

export default router;
