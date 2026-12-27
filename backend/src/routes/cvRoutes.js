import express from 'express';
import { cvController } from '../controllers/admin/cvController.js';
import { scoutListingController } from '../controllers/admin/scoutListingController.js';
import { authenticate, isSuperAdminOrBackoffice } from '../middleware/auth.js';
import { matchingController } from '../controllers/matchingController.js';

const router = express.Router();

/**
 * @route   GET /api/admin/cvs
 * @desc    Lấy danh sách CV
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.get('/', authenticate, isSuperAdminOrBackoffice, cvController.getCVs);

/**
 * @route   POST /api/admin/cvs/mark-overdue
 * @desc    Đánh dấu CV quá hạn 6 tháng và chuyển CV trùng mới nhất sang Hồ sơ mới
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.post('/mark-overdue', authenticate, isSuperAdminOrBackoffice, cvController.markOverdueCVs);

/**
 * @route   POST /api/admin/cvs/bulk-import/preview
 * @desc    Xem trước dữ liệu import (theo sheet), không ghi DB
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.post('/bulk-import/preview', authenticate, isSuperAdminOrBackoffice, cvController.bulkImportPreview);

/**
 * @route   POST /api/admin/cvs/bulk-import
 * @desc    Import danh sách ứng viên từ Excel (.xlsx) + ZIP file CV (tùy chọn)
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.post('/bulk-import', authenticate, isSuperAdminOrBackoffice, cvController.bulkImportCVs);

/**
 * @route   POST /api/admin/cvs/scout/bulk-list
 * @desc    Đưa nhiều hồ sơ lên sàn Scout
 */
router.post('/scout/bulk-list', authenticate, isSuperAdminOrBackoffice, scoutListingController.bulkList);

/**
 * @route   POST /api/admin/cvs/scout/bulk-unlist
 * @desc    Gỡ nhiều hồ sơ khỏi sàn Scout
 */
router.post('/scout/bulk-unlist', authenticate, isSuperAdminOrBackoffice, scoutListingController.bulkUnlist);

/**
 * @route   POST /api/admin/cvs/:id/scout/list
 * @desc    Đưa hồ sơ lên sàn Scout
 */
router.post('/:id/scout/list', authenticate, isSuperAdminOrBackoffice, scoutListingController.listCv);

/**
 * @route   POST /api/admin/cvs/:id/scout/unlist
 * @desc    Gỡ hồ sơ khỏi sàn Scout
 */
router.post('/:id/scout/unlist', authenticate, isSuperAdminOrBackoffice, scoutListingController.unlistCv);

/**
 * @route   PATCH /api/admin/cvs/:id/supplement-marks
 * @desc    Lưu đánh dấu bổ sung thông tin (nháp)
 */
router.patch('/:id/supplement-marks', authenticate, isSuperAdminOrBackoffice, cvController.patchSupplementMarks);

/**
 * @route   POST /api/admin/cvs/:id/supplement-marks/send
 * @desc    Gửi yêu cầu bổ sung tới CTV
 */
router.post('/:id/supplement-marks/send', authenticate, isSuperAdminOrBackoffice, cvController.sendSupplementRequest);

/**
 * @route   GET /api/admin/cvs/:id/matching-jobs
 * @desc    Danh sách JD matching với CV, phân trang theo % giảm dần
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.get('/:id/matching-jobs', authenticate, isSuperAdminOrBackoffice, matchingController.getAdminMatchingJobsForCv);

/**
 * @route   GET /api/admin/cvs/:id
 * @desc    Lấy thông tin CV theo ID
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.get('/:id', authenticate, isSuperAdminOrBackoffice, cvController.getCVById);

/**
 * @route   POST /api/admin/cvs
 * @desc    Tạo CV mới
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.post('/', authenticate, isSuperAdminOrBackoffice, cvController.createCV);

/**
 * @route   POST /api/admin/cvs/preview
 * @desc    Preview CV template HTML (không lưu, chỉ render)
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.post('/preview', authenticate, isSuperAdminOrBackoffice, cvController.previewCVTemplate);

/**
 * @route   POST /api/admin/cvs/preview-pdf
 * @desc    Preview CV template PDF (Puppeteer — khớp file PDF khi lưu)
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.post('/preview-pdf', authenticate, isSuperAdminOrBackoffice, cvController.previewCVTemplatePdf);

/**
 * @route   PUT /api/admin/cvs/:id
 * @desc    Cập nhật CV
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.put('/:id', authenticate, isSuperAdminOrBackoffice, cvController.updateCV);

/**
 * @route   DELETE /api/admin/cvs/:id
 * @desc    Xóa CV (soft delete)
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.delete('/:id', authenticate, isSuperAdminOrBackoffice, cvController.deleteCV);

/**
 * @route   GET /api/admin/cvs/:id/history
 * @desc    Lấy lịch sử cập nhật CV
 * @access  Private (Super Admin or Admin Backoffice)
 */
router.get('/:id/history', authenticate, isSuperAdminOrBackoffice, cvController.getCVHistory);

export default router;

