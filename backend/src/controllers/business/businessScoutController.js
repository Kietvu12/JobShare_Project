import { Business } from '../../models/index.js';
import {
  getScoutCandidateForBusiness,
  getUnlockedCandidateForBusiness,
  updateUnlockedCandidatePipelineStatus,
  listScoutCandidatesForBusiness,
  listUnlockedCandidatesForBusiness,
  attachScoutCandidateToJob,
  listNominationJobsForAccessibleCandidate,
  nominateAccessibleCandidateToJob,
  unlockScoutCandidateForBusiness,
  getScoutUnlockedCvFileList,
} from '../../services/businessScoutService.js';
import { getScoutCreditCost } from '../../services/scoutCreditService.js';
import {
  createScoutPerformanceRequest,
  getScoutPerformanceRequestDetail,
  listScoutPerformanceRequests,
  markScoutPerformanceRequestViewed,
  requestSimilarScoutPerformanceCandidates,
  setScoutPerformanceExploreStatus,
} from '../../services/scoutPerformanceService.js';

function handleServiceError(res, error, next) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ success: false, message: error.message });
  }
  return next(error);
}

export const businessScoutController = {
  /**
   * GET /api/business/scout/candidates
   */
  listCandidates: async (req, res, next) => {
    try {
      const { page, limit, search, sortBy, sortOrder } = req.query;
      const data = await listScoutCandidatesForBusiness({
        businessId: req.business.id,
        page,
        limit,
        search,
        sortBy,
        sortOrder,
      });

      res.json({
        success: true,
        data: {
          ...data,
          credit: Number(req.business.credit) || 0,
        },
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * GET /api/business/scout/unlocked-candidates
   */
  listUnlockedCandidates: async (req, res, next) => {
    try {
      const { page, limit, search, pipelineStatus, unlockType, sortBy, sortOrder } = req.query;
      const data = await listUnlockedCandidatesForBusiness({
        businessId: req.business.id,
        page,
        limit,
        search,
        pipelineStatus,
        unlockType,
        sortBy,
        sortOrder,
      });

      res.json({ success: true, data });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * GET /api/business/scout/unlocked-candidates/:id
   */
  getUnlockedCandidate: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }

      const data = await getUnlockedCandidateForBusiness({
        businessId: req.business.id,
        cvId,
      });

      res.json({ success: true, data });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * PATCH /api/business/scout/unlocked-candidates/:id/pipeline-status
   */
  updateUnlockedCandidatePipeline: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }
      const { pipelineStatus } = req.body || {};
      const data = await updateUnlockedCandidatePipelineStatus({
        businessId: req.business.id,
        cvId,
        pipelineStatus,
      });
      res.json({
        success: true,
        message: 'Đã cập nhật trạng thái',
        data,
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * GET /api/business/scout/candidates/:id
   */
  getCandidate: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }

      const { search } = req.query;
      const data = await getScoutCandidateForBusiness({
        businessId: req.business.id,
        cvId,
        search,
      });

      res.json({
        success: true,
        data: {
          ...data,
          credit: Number(req.business.credit) || 0,
        },
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * POST /api/business/scout/candidates/:id/unlock
   */
  unlockCandidate: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }

      const result = await unlockScoutCandidateForBusiness({
        businessId: req.business.id,
        cvId,
      });

      if (!result.alreadyUnlocked) {
        try {
          const { fireBusinessNotificationEmail, notifyDirectScoutUnlocked } = await import('../../services/businessNotificationEmail/businessNotificationEmailHooks.js');
          fireBusinessNotificationEmail(notifyDirectScoutUnlocked({
            businessId: req.business.id,
            candidateId: cvId,
            candidateName: result.candidate?.name || result.candidate?.displayName || 'Candidate',
            creditCost: result.creditCost,
            locale: 'ja',
          }));
        } catch (mailErr) {
          console.error('[scout unlock] notification email:', mailErr?.message || mailErr);
        }
      }

      const business = await Business.findByPk(req.business.id, {
        attributes: ['id', 'credit'],
      });

      res.json({
        success: true,
        message: result.alreadyUnlocked
          ? 'Hồ sơ đã được mở trước đó'
          : 'Đã mở hồ sơ bằng Scout Trực Tiếp',
        data: {
          candidate: result.candidate,
          scoutCreditCost: result.scoutCreditCost,
          creditCost: result.creditCost,
          alreadyUnlocked: result.alreadyUnlocked,
          unlockedAt: result.unlockedAt,
          credit: Number(business?.credit) || 0,
        },
      });
    } catch (error) {
      if (error.message?.includes('credit') || error.message?.includes('Credit')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      return handleServiceError(res, error, next);
    }
  },

  /**
   * POST /api/business/scout/candidates/:id/attach-job
   */
  attachCandidateToJob: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }
      const { jobId, note } = req.body || {};
      const data = await attachScoutCandidateToJob({
        businessId: req.business.id,
        cvId,
        jobId,
        note,
      });
      if (data.alreadyExists) {
        return res.status(409).json({
          success: false,
          code: 'NOMINATION_ALREADY_EXISTS',
          message: 'Đã có đơn ứng tuyển tương tự cho hồ sơ và JD này.',
          data,
        });
      }
      res.json({
        success: true,
        message: 'Đã tạo đơn tiến cử cho hồ sơ này',
        data,
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  listNominationJobs: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }
      const data = await listNominationJobsForAccessibleCandidate({
        businessId: req.business.id,
        cvId,
      });
      res.json({ success: true, data });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  nominateCandidate: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }
      const { jobId, note } = req.body || {};
      const data = await nominateAccessibleCandidateToJob({
        businessId: req.business.id,
        cvId,
        jobId,
        note,
      });
      res.json({
        success: true,
        message: data.alreadyExists
          ? 'Ứng viên đã có đơn tiến cử cho JD này'
          : 'Đã tạo đơn tiến cử thành công',
        data,
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * POST /api/business/scout/candidates/:id/performance-request
   */
  createPerformanceRequest: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }
      const { message, jobId, jobTitle, wantsSimilarCandidates } = req.body || {};
      const request = await createScoutPerformanceRequest({
        businessId: req.business.id,
        cvId,
        message,
        jobId: jobId != null && jobId !== '' ? parseInt(jobId, 10) : null,
        jobTitle: jobTitle || null,
        wantsSimilarCandidates: !!wantsSimilarCandidates,
      });
      res.json({
        success: true,
        message: 'Đã mở hồ sơ bằng Scout Performance.',
        data: { request },
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  requestSimilarCandidates: async (req, res, next) => {
    try {
      const requestId = parseInt(req.params.id, 10);
      if (Number.isNaN(requestId)) {
        return res.status(400).json({ success: false, message: 'ID yêu cầu không hợp lệ' });
      }
      const { message } = req.body || {};
      const request = await requestSimilarScoutPerformanceCandidates({
        businessId: req.business.id,
        requestId,
        message,
      });
      res.json({
        success: true,
        message: 'Đã gửi yêu cầu tìm thêm ứng viên tương tự. JobShare WS sẽ trao đổi qua Tin nhắn.',
        data: { request },
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * GET /api/business/scout/performance-requests
   */
  listPerformanceRequests: async (req, res, next) => {
    try {
      const { page, limit, status } = req.query;
      const data = await listScoutPerformanceRequests({
        page,
        limit,
        status,
        businessId: req.business.id,
      });
      res.json({ success: true, data });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  getPerformanceRequest: async (req, res, next) => {
    try {
      const requestId = parseInt(req.params.id, 10);
      if (Number.isNaN(requestId)) {
        return res.status(400).json({ success: false, message: 'ID yêu cầu không hợp lệ' });
      }
      const request = await getScoutPerformanceRequestDetail({
        requestId,
        businessId: req.business.id,
      });
      res.json({ success: true, data: { request } });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  markPerformanceRequestViewed: async (req, res, next) => {
    try {
      const requestId = parseInt(req.params.id, 10);
      if (Number.isNaN(requestId)) {
        return res.status(400).json({ success: false, message: 'ID yêu cầu không hợp lệ' });
      }
      const data = await markScoutPerformanceRequestViewed({
        requestId,
        businessId: req.business.id,
      });
      res.json({ success: true, data });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  setPerformanceExploreStatus: async (req, res, next) => {
    try {
      const requestId = parseInt(req.params.id, 10);
      if (Number.isNaN(requestId)) {
        return res.status(400).json({ success: false, message: 'ID yêu cầu không hợp lệ' });
      }
      const { action } = req.body || {};
      const data = await setScoutPerformanceExploreStatus({
        requestId,
        businessId: req.business.id,
        action,
      });
      res.json({
        success: true,
        message: action === 'interested'
          ? 'Cảm ơn bạn. JobShare WS sẽ liên hệ hỗ trợ thêm.'
          : 'Đã ghi nhận phản hồi của bạn.',
        data,
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * GET /api/business/scout/candidates/:id/cv-file-list
   * GET /api/business/scout/unlocked-candidates/:id/cv-file-list
   */
  getCandidateCvFileList: async (req, res, next) => {
    try {
      const cvId = parseInt(req.params.id, 10);
      if (Number.isNaN(cvId)) {
        return res.status(400).json({ success: false, message: 'ID hồ sơ không hợp lệ' });
      }
      const { originals, templates } = await getScoutUnlockedCvFileList({
        businessId: req.business.id,
        cvId,
        req,
      });
      res.json({ success: true, data: { originals, templates } });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },

  /**
   * GET /api/business/scout/settings
   */
  getSettings: async (req, res, next) => {
    try {
      const scoutCreditCost = await getScoutCreditCost();
      res.json({
        success: true,
        data: {
          scoutCreditCost,
          credit: Number(req.business.credit) || 0,
        },
      });
    } catch (error) {
      return handleServiceError(res, error, next);
    }
  },
};

export default businessScoutController;
