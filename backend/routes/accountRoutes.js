import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { getSettings, updateSettings, addCharge, deleteCharge, refund } from '../controllers/accountController.js';

// Member account extras: gym policies, extra charges/waivers, refunds.
const router = express.Router();

router.get('/settings', authMiddleware, getSettings);
router.put('/settings', authMiddleware, updateSettings);
router.post('/charges', authMiddleware, addCharge);
router.delete('/charges/:id', authMiddleware, deleteCharge);
router.post('/refunds', authMiddleware, refund);

export default router;
