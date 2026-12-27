import express from 'express';
import { matchingController } from '../controllers/matchingController.js';
import { authenticate, isAnyAdmin } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/admin/matching/reason?cv_id=&job_id=&score=&lang=
 * @desc    Lý do matching đa ngôn ngữ cho một cặp CV ↔ JD
 * @access  Private (Admin)
 */
router.get('/reason', authenticate, isAnyAdmin, matchingController.getAdminMatchingReason);

export default router;
