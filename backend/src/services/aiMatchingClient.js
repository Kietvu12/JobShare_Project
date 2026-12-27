import { getAiApiBaseUrl } from '../utils/aiApiBaseUrl.js';

const AI_MATCH_TIMEOUT_MS = 45000;
const AI_REASON_TIMEOUT_MS = 60000;
const AI_TOP_K_MAX = 200;
const AI_CTV_MATCH_CHUNK = 200;

export class AiMatchingError extends Error {
  constructor(message, status = 502, code = 'AI_MATCHING_FAILED') {
    super(message);
    this.name = 'AiMatchingError';
    this.status = status;
    this.code = code;
  }
}

async function fetchAiJson(url, options = {}, timeoutMs = AI_MATCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text || response.statusText };
    }

    if (response.status === 404) {
      throw new AiMatchingError(
        'AI đang tính matching cho hồ sơ hoặc JD này',
        404,
        'AI_VECTOR_NOT_READY'
      );
    }
    if (!response.ok) {
      throw new AiMatchingError(
        data?.message || data?.detail || `AI matching failed (${response.status})`,
        response.status >= 400 && response.status < 600 ? response.status : 502,
        'AI_MATCHING_FAILED'
      );
    }
    return data;
  } catch (error) {
    if (error instanceof AiMatchingError) throw error;
    if (error?.name === 'AbortError') {
      throw new AiMatchingError('AI matching quá thời gian chờ', 504, 'AI_MATCHING_TIMEOUT');
    }
    throw new AiMatchingError(error?.message || 'Không gọi được service AI matching', 502);
  } finally {
    clearTimeout(timer);
  }
}

function extractItems(raw) {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw?.data?.items)) return raw.data.items;
  if (Array.isArray(raw?.data)) return raw.data;
  return [];
}

export function normalizeMatchScore(rawScore) {
  const score = Number(rawScore);
  if (!Number.isFinite(score)) return 0;
  const percent = score <= 1 ? score * 100 : score;
  return Math.max(0, Math.min(100, percent));
}

function normalizeMatchItems(raw) {
  return extractItems(raw)
    .map((row) => {
      const id = Number(row?.id ?? row?.cv_id ?? row?.job_id ?? row?.cvId ?? row?.jobId);
      if (!Number.isFinite(id) || id <= 0) return null;
      return {
        id,
        score: normalizeMatchScore(row?.score ?? row?.similarity_score ?? row?.match_score),
        reasoning: row?.reasoning && typeof row.reasoning === 'object' ? row.reasoning : null,
      };
    })
    .filter(Boolean);
}

export async function fetchJobScoresForCv(cvId, topK = AI_TOP_K_MAX) {
  const capped = Math.min(AI_TOP_K_MAX, Math.max(1, Number(topK) || AI_TOP_K_MAX));
  const url = `${getAiApiBaseUrl()}/v3/matching/match/cv/${encodeURIComponent(cvId)}/jobs/scores?top_k=${capped}`;
  return normalizeMatchItems(await fetchAiJson(url));
}

export async function fetchCvScoresForJob(jobId, topK = AI_TOP_K_MAX) {
  const capped = Math.min(AI_TOP_K_MAX, Math.max(1, Number(topK) || AI_TOP_K_MAX));
  const url = `${getAiApiBaseUrl()}/v3/matching/match/job/${encodeURIComponent(jobId)}/cvs/scores?top_k=${capped}`;
  return normalizeMatchItems(await fetchAiJson(url));
}

export async function fetchCtvMatchScores(jobId, cvIds) {
  const ids = (Array.isArray(cvIds) ? cvIds : [])
    .map((id) => String(id))
    .filter(Boolean);
  if (!ids.length) return [];

  const merged = [];
  const seen = new Set();
  for (let i = 0; i < ids.length; i += AI_CTV_MATCH_CHUNK) {
    const chunk = ids.slice(i, i + AI_CTV_MATCH_CHUNK);
    const raw = await fetchAiJson(`${getAiApiBaseUrl()}/v2/matching/ctv/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        job_id: String(jobId),
        cv_ids: chunk,
        top_k: chunk.length,
      }),
    });
    normalizeMatchItems(raw).forEach((row) => {
      if (seen.has(row.id)) return;
      seen.add(row.id);
      merged.push(row);
    });
  }
  return merged;
}

export async function fetchPairReason({ cvId, jobId, score }) {
  const params = new URLSearchParams({
    cv_id: String(cvId),
    job_id: String(jobId),
    score: String(normalizeMatchScore(score)),
  });
  const url = `${getAiApiBaseUrl()}/v3/matching/reason?${params.toString()}`;
  const raw = await fetchAiJson(url, {}, AI_REASON_TIMEOUT_MS);
  const reasoning = raw?.reasoning && typeof raw.reasoning === 'object'
    ? raw.reasoning
    : (raw?.data?.reasoning && typeof raw.data.reasoning === 'object' ? raw.data.reasoning : null);
  return {
    cvId: Number(raw?.cv_id ?? raw?.data?.cv_id ?? cvId),
    jobId: Number(raw?.job_id ?? raw?.data?.job_id ?? jobId),
    score: normalizeMatchScore(score),
    reasoning: {
      vi: String(reasoning?.vi || '').trim(),
      en: String(reasoning?.en || '').trim(),
      jp: String(reasoning?.jp || reasoning?.ja || '').trim(),
    },
  };
}

export { AI_TOP_K_MAX };
