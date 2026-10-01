import express from 'express';
import { body } from 'express-validator';
import {
  createMembership,
  updateMembership,
  deleteMembership,
  getUsualPlans,
  renewAndCollect,
  pauseMembership,
  resumeMembership
} from '../controllers/membershipController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// Validation
const membershipValidation = [
  body('memberId').notEmpty(),
  body('planName').notEmpty(),
  body('planDuration').isInt({ min: 1 }),
  body('planAmount').isFloat({ min: 0 })
];

router.post('/', authMiddleware, membershipValidation, createMembership);
router.post('/renew-and-collect', authMiddleware, renewAndCollect);
router.post('/:id/pause', authMiddleware, pauseMembership);
router.post('/:id/resume', authMiddleware, resumeMembership);
router.put('/:id', authMiddleware, updateMembership);
router.delete('/:id', authMiddleware, deleteMembership);
router.get('/usual-plans', authMiddleware, getUsualPlans);

export default router;
