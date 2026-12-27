import express from 'express';
import { matchingController } from '../controllers/matchingController.js';
import { authenticateCTV } from '../middleware/ctvAuth.js';

const router = express.Router();

/**
 * @route   GET /api/ctv/matching/reason?cv_id=&job_id=&score=&lang=
 * @desc    Lý do matching đa ngôn ngữ cho một cặp CV ↔ JD của CTV
 * @access  Private (CTV)
 */
router.get('/reason', authenticateCTV, matchingController.getCtvMatchingReason);

export default router;
