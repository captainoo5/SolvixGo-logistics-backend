import express from 'express';
import { getPartners, getAllPartners, createPartner, updatePartner, togglePartnerActive, deletePartner, generatePartnerApiKey } from '../controllers/partnerController.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { uploadPartner } from '../middleware/upload.js';

const router = express.Router();

router.get('/', getPartners);
router.get('/all', verifyToken, getAllPartners);
router.post('/', verifyToken, uploadPartner, createPartner);
router.put('/:id', verifyToken, uploadPartner, updatePartner);
router.patch('/:id/toggle', verifyToken, togglePartnerActive);
router.post('/:id/keys', verifyToken, generatePartnerApiKey);
router.delete('/:id', verifyToken, deletePartner);

export default router;
