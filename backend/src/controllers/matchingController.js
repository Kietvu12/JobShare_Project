import {
  listMatchingJobsForCv,
  listMatchingCvsForJob,
  getMatchingReason,
  toMatchingErrorResponse,
} from '../services/matchingService.js';

function sendMatchingError(res, next, error) {
  const mapped = toMatchingErrorResponse(error);
  if (mapped) return res.status(mapped.status).json(mapped.body);
  return next(error);
}

export const matchingController = {
  getAdminMatchingJobsForCv: async (req, res, next) => {
    try {
      const data = await listMatchingJobsForCv({
        cvId: req.params.id,
        role: 'admin',
        query: req.query,
        lang: req.query.lang || req.lang,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return sendMatchingError(res, next, error);
    }
  },

  getAdminMatchingCvsForJob: async (req, res, next) => {
    try {
      const data = await listMatchingCvsForJob({
        jobId: req.params.id,
        role: 'admin',
        query: req.query,
        lang: req.query.lang || req.lang,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return sendMatchingError(res, next, error);
    }
  },

  getAdminMatchingReason: async (req, res, next) => {
    try {
      const data = await getMatchingReason({
        cvId: req.query.cv_id || req.query.cvId,
        jobId: req.query.job_id || req.query.jobId,
        score: req.query.score,
        role: 'admin',
        lang: req.query.lang || req.lang,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return sendMatchingError(res, next, error);
    }
  },

  getCtvMatchingJobsForCv: async (req, res, next) => {
    try {
      const data = await listMatchingJobsForCv({
        cvId: req.params.id,
        role: 'ctv',
        collaboratorId: req.collaborator.id,
        query: req.query,
        lang: req.query.lang || req.lang,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return sendMatchingError(res, next, error);
    }
  },

  getCtvMatchingCvsForJob: async (req, res, next) => {
    try {
      const data = await listMatchingCvsForJob({
        jobId: req.params.id,
        role: 'ctv',
        collaboratorId: req.collaborator.id,
        query: req.query,
        lang: req.query.lang || req.lang,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return sendMatchingError(res, next, error);
    }
  },

  getCtvMatchingReason: async (req, res, next) => {
    try {
      const data = await getMatchingReason({
        cvId: req.query.cv_id || req.query.cvId,
        jobId: req.query.job_id || req.query.jobId,
        score: req.query.score,
        role: 'ctv',
        collaboratorId: req.collaborator.id,
        lang: req.query.lang || req.lang,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return sendMatchingError(res, next, error);
    }
  },
};
