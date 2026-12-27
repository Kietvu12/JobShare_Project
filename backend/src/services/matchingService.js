import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import {
  Job,
  JobCategory,
  Company,
  WorkingLocation,
  Requirement,
  SalaryRange,
  JobRecruitingCompany,
  CVStorage,
  Collaborator,
  Admin,
} from '../models/index.js';
import { isCvEligibleForVectorSync } from '../utils/cvMatchingCompleteness.js';
import { buildCtvMarketplacePublishedExistsSql } from '../utils/ctvMarketplaceVisibility.js';
import { canCollaboratorViewJobOnCtvList } from '../utils/ctvMarketplaceVisibility.js';
import { localizeJobPlainForLanguage } from './jobListQueryService.js';
import {
  AiMatchingError,
  fetchJobScoresForCv,
  fetchCvScoresForJob,
  fetchCtvMatchScores,
  fetchPairReason,
  AI_TOP_K_MAX,
} from './aiMatchingClient.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const RANKED_CACHE_TTL_MS = 90 * 1000;
const rankedCache = new Map();

const CV_MATCH_ATTRIBUTES = [
  'id',
  'code',
  'name',
  'email',
  'phone',
  'furigana',
  'status',
  'isDuplicate',
  'duplicateWithCvId',
  'collaboratorId',
  'adminId',
  'jobCategoryId',
  'desiredPosition',
  'currentIncome',
  'desiredIncome',
  'jlptLevel',
  'experienceYears',
  'jpResidenceStatus',
  'cvOriginalPath',
  'curriculumVitae',
  'cvCareerHistoryPath',
  'isParse',
  'completionState',
  'vectorSyncStatus',
];

const JOB_MATCH_ATTRIBUTES = [
  'id',
  'jobCode',
  'jobCategoryId',
  'title',
  'titleEn',
  'titleJp',
  'slug',
  'description',
  'descriptionEn',
  'descriptionJp',
  'instruction',
  'highlights',
  'deadline',
  'status',
  'isPinned',
  'isHot',
  'companyId',
  'businessId',
  'jobCommissionType',
  'createdAt',
  'updatedAt',
  'recruitmentType',
];

export class MatchingHttpError extends Error {
  constructor(message, status = 400, code = 'MATCHING_ERROR') {
    super(message);
    this.name = 'MatchingHttpError';
    this.status = status;
    this.code = code;
  }
}

function parsePositiveInt(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function parseMatchingPagination(query = {}) {
  const page = parsePositiveInt(query.page, 1);
  const requestedLimit = query.limit ?? query.page_size ?? DEFAULT_PAGE_SIZE;
  const limit = Math.min(MAX_PAGE_SIZE, parsePositiveInt(requestedLimit, DEFAULT_PAGE_SIZE));
  const topKRaw = query.top_k ?? query.topK;
  const topK = topKRaw == null || topKRaw === ''
    ? null
    : Math.min(AI_TOP_K_MAX * 20, parsePositiveInt(topKRaw, AI_TOP_K_MAX));
  return { page, limit, topK };
}

export function normalizeMatchingLang(raw) {
  const lang = String(raw || '').trim().toLowerCase();
  if (lang === 'en') return 'en';
  if (lang === 'ja' || lang === 'jp') return 'jp';
  return 'vi';
}

function pickReasonByLang(reasoning, lang) {
  if (!reasoning || typeof reasoning !== 'object') return '';
  if (lang === 'en') return String(reasoning.en || reasoning.vi || reasoning.jp || '').trim();
  if (lang === 'jp') return String(reasoning.jp || reasoning.ja || reasoning.vi || reasoning.en || '').trim();
  return String(reasoning.vi || reasoning.en || reasoning.jp || '').trim();
}

function paginateItems(items, { page, limit }) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit) || 1);
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const pageItems = items.slice(start, start + limit);
  const hasMore = start + pageItems.length < total;
  return {
    items: pageItems,
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages: total === 0 ? 0 : totalPages,
      hasMore,
      nextPage: hasMore ? safePage + 1 : null,
    },
  };
}

function cacheGet(key) {
  const hit = rankedCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    rankedCache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  rankedCache.set(key, { value, expiresAt: Date.now() + RANKED_CACHE_TTL_MS });
}

function isCvReadyForMatching(cv) {
  if (!isCvEligibleForVectorSync(cv)) return false;
  const vectorStatus = String(cv.vectorSyncStatus || '').trim();
  return vectorStatus === 'vector_done' || vectorStatus === 'done';
}

function jobInclude() {
  return [
    {
      model: JobCategory,
      as: 'category',
      required: false,
      attributes: ['id', 'name', 'nameEn', 'nameJp', 'slug'],
    },
    {
      model: Company,
      as: 'company',
      required: false,
      attributes: ['id', 'name', 'nameEn', 'nameJp', 'companyCode', 'logo'],
    },
    {
      model: WorkingLocation,
      as: 'workingLocations',
      required: false,
      attributes: ['id', 'location', 'locationEn', 'locationJp', 'country', 'countryEn', 'countryJp'],
    },
    {
      model: Requirement,
      as: 'requirements',
      required: false,
      attributes: ['id', 'content', 'contentEn', 'contentJp', 'type', 'status'],
    },
    {
      model: SalaryRange,
      as: 'salaryRanges',
      required: false,
    },
    {
      model: JobRecruitingCompany,
      as: 'recruitingCompany',
      required: false,
      attributes: ['id', 'companyName', 'companyNameEn', 'companyNameJp'],
    },
  ];
}

function serializeJob(job, lang) {
  const plain = typeof job.get === 'function' ? job.get({ plain: true }) : { ...job };
  const localized = localizeJobPlainForLanguage(plain, lang === 'jp' ? 'jp' : lang);
  const recruiting = localized.recruitingCompany || {};
  if (!localized.companyLocalized) {
    localized.companyLocalized = lang === 'en'
      ? (recruiting.companyNameEn || recruiting.companyName || '')
      : lang === 'jp'
        ? (recruiting.companyNameJp || recruiting.companyName || '')
        : (recruiting.companyName || '');
  }
  localized.code = localized.jobCode || localized.code;
  return localized;
}

function serializeCv(cv) {
  const plain = typeof cv.get === 'function' ? cv.get({ plain: true }) : { ...cv };
  return {
    ...plain,
    is_duplicate: plain.isDuplicate,
    duplicate_with_cv_id: plain.duplicateWithCvId,
    jp_residence_status: plain.jpResidenceStatus,
    managerName: plain.collaborator?.name || plain.admin?.name || '',
  };
}

async function loadCvOrThrow(cvId) {
  const cv = await CVStorage.findByPk(cvId, { attributes: CV_MATCH_ATTRIBUTES });
  if (!cv) throw new MatchingHttpError('Không tìm thấy hồ sơ', 404, 'CV_NOT_FOUND');
  return cv;
}

async function loadJobOrThrow(jobId) {
  const job = await Job.findByPk(jobId, { attributes: ['id', 'status', 'businessId', 'jobCode', 'title'] });
  if (!job) throw new MatchingHttpError('Không tìm thấy việc làm', 404, 'JOB_NOT_FOUND');
  return job;
}

async function assertCtvOwnsCv(cv, collaboratorId) {
  if (Number(cv.collaboratorId) !== Number(collaboratorId)) {
    throw new MatchingHttpError('Không tìm thấy hồ sơ', 404, 'CV_NOT_FOUND');
  }
}

async function assertCtvCanViewJob(job, collaboratorId) {
  if (Number(job.status) !== 1) {
    throw new MatchingHttpError('Việc làm này chưa được công bố', 403, 'JOB_NOT_PUBLISHED');
  }
  const canView = await canCollaboratorViewJobOnCtvList({
    job,
    collaboratorId,
  });
  if (!canView) throw new MatchingHttpError('Không tìm thấy việc làm', 404, 'JOB_NOT_FOUND');
}

async function hydrateJobsByIds(ids, { lang, collaboratorId = null, publishedOnly = false }) {
  if (!ids.length) return new Map();
  const where = { id: { [Op.in]: ids } };
  if (publishedOnly) where.status = 1;
  if (collaboratorId) {
    where[Op.and] = [
      {
        [Op.or]: [
          { businessId: null },
          sequelize.literal(buildCtvMarketplacePublishedExistsSql(collaboratorId)),
        ],
      },
    ];
  }
  const rows = await Job.findAll({
    where,
    attributes: JOB_MATCH_ATTRIBUTES,
    include: jobInclude(),
  });
  return new Map(rows.map((row) => [Number(row.id), serializeJob(row, lang)]));
}

async function hydrateCvsByIds(ids) {
  if (!ids.length) return new Map();
  const rows = await CVStorage.findAll({
    where: { id: { [Op.in]: ids } },
    attributes: CV_MATCH_ATTRIBUTES,
    include: [
      { model: JobCategory, as: 'jobCategory', required: false, attributes: ['id', 'name', 'nameEn', 'nameJp'] },
      { model: Collaborator, as: 'collaborator', required: false, attributes: ['id', 'name', 'code'] },
      { model: Admin, as: 'admin', required: false, attributes: ['id', 'name'] },
    ],
  });
  return new Map(rows.map((row) => [Number(row.id), row]));
}

function applyTopK(items, topK) {
  if (!topK) return items;
  return items.slice(0, topK);
}

async function buildJobsForCvRanked({ cvId, role, collaboratorId, lang }) {
  const cacheKey = `jobs:${role}:${cvId}:${collaboratorId || 0}:${lang}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const scores = await fetchJobScoresForCv(cvId, AI_TOP_K_MAX);
  const jobMap = await hydrateJobsByIds(scores.map((row) => row.id), {
    lang,
    collaboratorId: role === 'ctv' ? collaboratorId : null,
    publishedOnly: role === 'ctv',
  });

  const ranked = scores
    .filter((row) => jobMap.has(row.id))
    .sort((a, b) => b.score - a.score)
    .map((row) => ({
      id: row.id,
      score: row.score,
      scorePercent: row.score,
      similarity_score: row.score,
      job: jobMap.get(row.id),
    }));

  cacheSet(cacheKey, ranked);
  return ranked;
}

async function buildAdminCvsForJobRanked(jobId) {
  const cacheKey = `admin-cvs:${jobId}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const scores = await fetchCvScoresForJob(jobId, AI_TOP_K_MAX);
  const cvMap = await hydrateCvsByIds(scores.map((row) => row.id));
  const ranked = scores
    .filter((row) => {
      const cv = cvMap.get(row.id);
      return cv && isCvReadyForMatching(cv);
    })
    .sort((a, b) => b.score - a.score)
    .map((row) => ({
      id: row.id,
      score: row.score,
      scorePercent: row.score,
      similarity_score: row.score,
      cv: serializeCv(cvMap.get(row.id)),
    }));

  cacheSet(cacheKey, ranked);
  return ranked;
}

async function buildCtvCvsForJobRanked({ jobId, collaboratorId }) {
  const cacheKey = `ctv-cvs:${jobId}:${collaboratorId}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const cvs = await CVStorage.findAll({
    where: { collaboratorId },
    attributes: CV_MATCH_ATTRIBUTES,
    include: [
      { model: JobCategory, as: 'jobCategory', required: false, attributes: ['id', 'name', 'nameEn', 'nameJp'] },
      { model: Collaborator, as: 'collaborator', required: false, attributes: ['id', 'name', 'code'] },
    ],
  });
  const validCvs = cvs.filter((cv) => isCvReadyForMatching(cv));
  const cvMap = new Map(validCvs.map((cv) => [Number(cv.id), cv]));
  const scores = await fetchCtvMatchScores(jobId, validCvs.map((cv) => cv.id));
  const scoreMap = new Map(scores.map((row) => [row.id, row]));

  const ranked = validCvs
    .map((cv) => {
      const scored = scoreMap.get(Number(cv.id));
      const score = scored ? scored.score : 0;
      return {
        id: Number(cv.id),
        score,
        scorePercent: score,
        similarity_score: score,
        reasoning: scored?.reasoning || null,
        cv: serializeCv(cvMap.get(Number(cv.id))),
      };
    })
    .sort((a, b) => b.score - a.score || a.id - b.id);

  cacheSet(cacheKey, ranked);
  return ranked;
}

function withLocalizedReason(item, lang) {
  return {
    ...item,
    reason: pickReasonByLang(item.reasoning, lang),
  };
}

export async function listMatchingJobsForCv({
  cvId,
  role,
  collaboratorId = null,
  query = {},
  lang: langRaw,
}) {
  const cv = await loadCvOrThrow(cvId);
  if (role === 'ctv') await assertCtvOwnsCv(cv, collaboratorId);
  if (!isCvReadyForMatching(cv)) {
    throw new MatchingHttpError('Hồ sơ chưa sẵn sàng để matching', 409, 'CV_NOT_READY');
  }

  const lang = normalizeMatchingLang(langRaw || query.lang);
  const pagination = parseMatchingPagination(query);
  const ranked = applyTopK(
    await buildJobsForCvRanked({ cvId: Number(cv.id), role, collaboratorId, lang }),
    pagination.topK
  );
  const page = paginateItems(ranked, pagination);
  return {
    items: page.items.map((item) => withLocalizedReason(item, lang)),
    pagination: page.pagination,
  };
}

export async function listMatchingCvsForJob({
  jobId,
  role,
  collaboratorId = null,
  query = {},
  lang: langRaw,
}) {
  const job = await loadJobOrThrow(jobId);
  if (role === 'ctv') await assertCtvCanViewJob(job, collaboratorId);

  const lang = normalizeMatchingLang(langRaw || query.lang);
  const pagination = parseMatchingPagination(query);
  const ranked = applyTopK(
    role === 'ctv'
      ? await buildCtvCvsForJobRanked({ jobId: Number(job.id), collaboratorId })
      : await buildAdminCvsForJobRanked(Number(job.id)),
    pagination.topK
  );
  const page = paginateItems(ranked, pagination);
  return {
    items: page.items.map((item) => withLocalizedReason(item, lang)),
    pagination: page.pagination,
  };
}

async function resolvePairScore({ cvId, jobId, score }) {
  if (score != null && score !== '') return Number(score);
  const scored = await fetchCtvMatchScores(jobId, [cvId]);
  if (!scored.length) {
    const jobScores = await fetchJobScoresForCv(cvId, AI_TOP_K_MAX);
    const hit = jobScores.find((row) => Number(row.id) === Number(jobId));
    if (!hit) throw new MatchingHttpError('Chưa có điểm matching cho cặp hồ sơ/JD này', 404, 'MATCH_SCORE_NOT_FOUND');
    return hit.score;
  }
  return scored[0].score;
}

export async function getMatchingReason({
  cvId,
  jobId,
  score,
  role,
  collaboratorId = null,
  lang: langRaw,
}) {
  const cv = await loadCvOrThrow(cvId);
  const job = await loadJobOrThrow(jobId);
  if (role === 'ctv') {
    await assertCtvOwnsCv(cv, collaboratorId);
    await assertCtvCanViewJob(job, collaboratorId);
  }

  const lang = normalizeMatchingLang(langRaw);
  const resolvedScore = await resolvePairScore({ cvId: Number(cv.id), jobId: Number(job.id), score });
  const result = await fetchPairReason({
    cvId: Number(cv.id),
    jobId: Number(job.id),
    score: resolvedScore,
  });

  return {
    cvId: Number(cv.id),
    jobId: Number(job.id),
    score: result.score,
    scorePercent: result.score,
    reasoning: result.reasoning,
    reason: pickReasonByLang(result.reasoning, lang),
    lang: lang === 'jp' ? 'ja' : lang,
  };
}

export function toMatchingErrorResponse(error) {
  if (error instanceof MatchingHttpError || error instanceof AiMatchingError) {
    return {
      status: error.status || 500,
      body: {
        success: false,
        message: error.message,
        code: error.code,
      },
    };
  }
  return null;
}
