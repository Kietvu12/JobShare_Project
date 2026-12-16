/**
 * Kiểm tra AI matching (API trang doanh nghiệp) cho job/CV test:
 *   GET {AI}/v3/matching/scout/job/{jobId}/cvs/scores?cv_ids=...&top_k=...
 * (cùng endpoint Business JobDetail / Scout dùng qua fetchJobScoutAiMatches)
 *
 * Đối chiếu kết quả với danh sách CV test (CV-TEST-SCOUT-*) xem có trả ra hay không.
 *
 * Usage:
 *   node scripts/check-test-job-cv-ai-matching.js
 *   node scripts/check-test-job-cv-ai-matching.js --dry-run
 *   node scripts/check-test-job-cv-ai-matching.js --embed-first
 *   node scripts/check-test-job-cv-ai-matching.js --job-code=TEST_WS_001
 *   node scripts/check-test-job-cv-ai-matching.js --also-general
 *   node scripts/check-test-job-cv-ai-matching.js --min-score=40
 *   node scripts/check-test-job-cv-ai-matching.js --limit-jobs=5 --json
 *
 * Lưu ý: HTTP 404 từ matching = vector JD/CV chưa có trong AI DB
 * (UI DN cũng hiện "Đang tính toán"). Cần embed trước:
 *   node scripts/embed-test-jobs-and-cvs.js
 * hoặc:
 *   node scripts/check-test-job-cv-ai-matching.js --embed-first
 *
 * Env:
 *   AI_API_BASE_URL=https://ws-jobshare.com/api_ai
 */

import { loadBackendEnv } from './loadBackendEnv.js';

const loadedFrom = loadBackendEnv();
if (loadedFrom) {
  console.log(`[check-match] .env loaded from: ${loadedFrom}`);
} else {
  console.warn('[check-match] .env not found; using process environment / defaults');
}

const { Op } = await import('sequelize');
const { default: sequelize } = await import('../src/config/database.js');
const { Business, Job, CVStorage } = await import('../src/models/index.js');

const BUSINESS_EMAIL = 'kietvu389@gmail.com';
const JOB_CODE_PREFIX = 'TEST_WS_';
const CV_CODE_PREFIX = 'CV-TEST-SCOUT-';
const CHUNK_SIZE = 50;
const TOP_K_MAX = 200;

const AI_API_BASE = (
  process.env.AI_API_BASE_URL
  || process.env.VITE_AI_API_BASE_URL
  || 'https://ws-jobshare.com/api_ai'
).replace(/\/+$/, '');

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    alsoGeneral: false,
    embedFirst: false,
    jobCode: null,
    limitJobs: null,
    minScore: 0,
    json: false,
    delayMs: 300,
    lang: 'vi',
    waitAfterEmbedMs: 3000,
  };
  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--also-general') opts.alsoGeneral = true;
    else if (arg === '--embed-first') opts.embedFirst = true;
    else if (arg === '--json') opts.json = true;
    else if (arg.startsWith('--job-code=')) opts.jobCode = arg.slice(10).trim() || null;
    else if (arg.startsWith('--limit-jobs=')) opts.limitJobs = Math.max(1, parseInt(arg.slice(13), 10) || 0) || null;
    else if (arg.startsWith('--min-score=')) opts.minScore = Math.max(0, Number(arg.slice(12)) || 0);
    else if (arg.startsWith('--delay=')) opts.delayMs = Math.max(0, parseInt(arg.slice(8), 10) || 0);
    else if (arg.startsWith('--lang=')) opts.lang = arg.slice(7).trim() || 'vi';
    else if (arg.startsWith('--wait-after-embed=')) {
      opts.waitAfterEmbedMs = Math.max(0, parseInt(arg.slice(18), 10) || 0);
    }
  }
  return opts;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function scorePercent(row) {
  const raw = Number(row?.score ?? row?.similarity_score ?? row?.match_score ?? 0);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(100, raw <= 1 ? raw * 100 : raw));
}

function extractList(raw) {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw?.scores)) return raw.scores;
  if (Array.isArray(raw?.data?.items)) return raw.data.items;
  if (Array.isArray(raw?.data?.scores)) return raw.data.scores;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.results)) return raw.results;
  return [];
}

function rowCvId(row) {
  const id = row?.id ?? row?.cv_id ?? row?.cvId;
  return id != null ? String(id) : null;
}

async function fetchAiJson(url) {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!response.ok) {
    const msg = data?.message || data?.detail || data?.error || text || response.statusText;
    const err = new Error(`HTTP ${response.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

function buildScoresUrl(kind, jobId, { top_k, cv_ids, lang }) {
  const path = kind === 'scout'
    ? `/v3/matching/scout/job/${encodeURIComponent(jobId)}/cvs/scores`
    : `/v3/matching/match/job/${encodeURIComponent(jobId)}/cvs/scores`;
  const params = new URLSearchParams();
  if (top_k != null) params.set('top_k', String(Math.min(TOP_K_MAX, Math.max(1, top_k))));
  if (lang) params.set('lang', String(lang));
  if (Array.isArray(cv_ids) && cv_ids.length) {
    params.set('cv_ids', cv_ids.map(String).join(','));
  }
  const qs = params.toString();
  return `${AI_API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

async function fetchScoresBatched(kind, jobId, cvIds, { lang, delayMs }) {
  const ids = cvIds.map(String);
  if (!ids.length) {
    const url = buildScoresUrl(kind, jobId, { top_k: TOP_K_MAX, lang });
    const raw = await fetchAiJson(url);
    return extractList(raw);
  }

  const merged = [];
  const seen = new Set();
  const batches = chunk(ids, CHUNK_SIZE);
  for (let i = 0; i < batches.length; i += 1) {
    const batch = batches[i];
    const url = buildScoresUrl(kind, jobId, {
      top_k: Math.min(TOP_K_MAX, batch.length),
      cv_ids: batch,
      lang,
    });
    const raw = await fetchAiJson(url);
    for (const row of extractList(raw)) {
      const id = rowCvId(row);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      merged.push(row);
    }
    if (delayMs > 0 && i < batches.length - 1) await sleep(delayMs);
  }
  return merged;
}

async function postVector(url) {
  const response = await fetch(url, { method: 'POST' });
  const text = await response.text().catch(() => '');
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return text;
}

async function embedJobsAndCvs(jobs, cvs, { delayMs }) {
  const stats = { jobsOk: 0, jobsFail: 0, cvsOk: 0, cvsFail: 0 };
  console.log(`\n[check-match] --embed-first: nhúng ${jobs.length} job + ${cvs.length} CV...`);

  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i];
    const url = `${AI_API_BASE}/v2/vector/jd/${encodeURIComponent(String(job.id))}`;
    try {
      await postVector(url);
      console.log(`[embed job ${i + 1}/${jobs.length}] OK ${job.jobCode} (#${job.id})`);
      stats.jobsOk += 1;
    } catch (error) {
      console.error(`[embed job ${i + 1}/${jobs.length}] FAIL ${job.jobCode}: ${error.message}`);
      stats.jobsFail += 1;
    }
    if (delayMs > 0 && i < jobs.length - 1) await sleep(delayMs);
  }

  for (let i = 0; i < cvs.length; i += 1) {
    const cv = cvs[i];
    const url = `${AI_API_BASE}/v2/vector/cv/${encodeURIComponent(String(cv.id))}`;
    try {
      await postVector(url);
      cv.vectorSyncStatus = 'vector_done';
      cv.vectorSyncCompletedAt = new Date();
      cv.vectorSyncLastError = null;
      await cv.save();
      console.log(`[embed cv ${i + 1}/${cvs.length}] OK ${cv.code} (#${cv.id})`);
      stats.cvsOk += 1;
    } catch (error) {
      cv.vectorSyncStatus = 'vector_failed';
      cv.vectorSyncLastError = String(error.message || error).slice(0, 2000);
      await cv.save().catch(() => {});
      console.error(`[embed cv ${i + 1}/${cvs.length}] FAIL ${cv.code}: ${error.message}`);
      stats.cvsFail += 1;
    }
    if (delayMs > 0 && i < cvs.length - 1) await sleep(delayMs);
  }

  console.log('[check-match] embed stats:', stats);
  return stats;
}

function summarizeCvVectorStatus(cvs) {
  const counts = {};
  for (const cv of cvs) {
    const key = String(cv.vectorSyncStatus || 'null');
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log('[check-match] AI base:', AI_API_BASE);
  console.log('[check-match] options:', opts);
  console.log('[check-match] endpoint DN:', 'GET /v3/matching/scout/job/{jobId}/cvs/scores');

  await sequelize.authenticate();

  const business = await Business.findOne({ where: { email: BUSINESS_EMAIL } });
  if (!business) throw new Error(`Không tìm thấy business ${BUSINESS_EMAIL}`);

  const jobWhere = {
    businessId: business.id,
    status: 1,
    jobCode: opts.jobCode || { [Op.like]: `${JOB_CODE_PREFIX}%` },
  };
  const jobs = await Job.findAll({
    where: jobWhere,
    attributes: ['id', 'jobCode', 'title'],
    order: [['jobCode', 'ASC']],
    ...(opts.limitJobs ? { limit: opts.limitJobs } : {}),
  });

  const testCvs = await CVStorage.findAll({
    where: { code: { [Op.like]: `${CV_CODE_PREFIX}%` } },
    attributes: ['id', 'code', 'name', 'desiredPosition', 'jobCategoryId', 'vectorSyncStatus', 'isParse'],
    order: [['code', 'ASC']],
  });

  const testCvIdSet = new Set(testCvs.map((c) => String(c.id)));
  const testCvById = new Map(testCvs.map((c) => [String(c.id), c]));
  const testCvIds = [...testCvIdSet];

  console.log(`[check-match] business#${business.id} jobs=${jobs.length} testCvs=${testCvs.length}`);
  console.log('[check-match] CV vector_sync_status:', summarizeCvVectorStatus(testCvs));
  if (!jobs.length) throw new Error('Không có job TEST_WS_*');
  if (!testCvs.length) throw new Error('Không có CV-TEST-SCOUT-*');

  const sampleUrl = buildScoresUrl('scout', jobs[0].id, {
    top_k: Math.min(TOP_K_MAX, testCvIds.length),
    cv_ids: testCvIds.slice(0, Math.min(CHUNK_SIZE, testCvIds.length)),
    lang: opts.lang,
  });
  console.log('[check-match] sample URL:', sampleUrl);

  if (opts.dryRun) {
    for (const job of jobs) {
      const url = buildScoresUrl('scout', job.id, {
        top_k: Math.min(TOP_K_MAX, testCvIds.length),
        cv_ids: testCvIds.slice(0, Math.min(CHUNK_SIZE, testCvIds.length)),
        lang: opts.lang,
      });
      console.log(`[dry-run] ${job.jobCode} (#${job.id}) → ${url}`);
    }
    await sequelize.close();
    return;
  }

  if (opts.embedFirst) {
    await embedJobsAndCvs(jobs, testCvs, { delayMs: opts.delayMs });
    if (opts.waitAfterEmbedMs > 0) {
      console.log(`[check-match] chờ ${opts.waitAfterEmbedMs}ms sau embed rồi matching...`);
      await sleep(opts.waitAfterEmbedMs);
    }
  }

  const report = {
    businessId: business.id,
    aiBase: AI_API_BASE,
    testCvCount: testCvs.length,
    cvVectorStatus: summarizeCvVectorStatus(testCvs),
    jobs: [],
    summary: {
      jobsChecked: 0,
      jobsWithTestCvHit: 0,
      jobsWithZeroScores: 0,
      jobsApiError: 0,
      jobsHttp404: 0,
      totalTestCvHits: 0,
    },
  };

  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i];
    const prefix = `[${i + 1}/${jobs.length}] ${job.jobCode} (#${job.id})`;
    const jobResult = {
      jobId: job.id,
      jobCode: job.jobCode,
      title: job.title,
      scout: null,
      general: null,
      error: null,
    };

    try {
      const scoutRows = await fetchScoresBatched('scout', job.id, testCvIds, {
        lang: opts.lang,
        delayMs: opts.delayMs,
      });
      const hits = scoutRows
        .map((row) => {
          const id = rowCvId(row);
          const pct = scorePercent(row);
          if (!id || !testCvIdSet.has(id)) return null;
          if (pct < opts.minScore) return null;
          const cv = testCvById.get(id);
          return {
            cvId: Number(id),
            code: cv?.code || null,
            name: cv?.name || null,
            scorePercent: Math.round(pct * 10) / 10,
          };
        })
        .filter(Boolean)
        .sort((a, b) => b.scorePercent - a.scorePercent);

      jobResult.scout = {
        returnedRows: scoutRows.length,
        testCvHits: hits.length,
        hits,
      };

      report.summary.jobsChecked += 1;
      if (!scoutRows.length) report.summary.jobsWithZeroScores += 1;
      if (hits.length) {
        report.summary.jobsWithTestCvHit += 1;
        report.summary.totalTestCvHits += hits.length;
      }

      const hitPreview = hits.slice(0, 5)
        .map((h) => `${h.code || h.cvId}:${h.scorePercent}%`)
        .join(', ') || '(none)';
      console.log(
        `${prefix} scout rows=${scoutRows.length} testHits=${hits.length}/${testCvs.length}`
        + ` minScore>=${opts.minScore} → ${hitPreview}`,
      );

      if (opts.alsoGeneral) {
        try {
          const generalRows = await fetchScoresBatched('general', job.id, testCvIds, {
            lang: opts.lang,
            delayMs: opts.delayMs,
          });
          const gHits = generalRows
            .map((row) => {
              const id = rowCvId(row);
              const pct = scorePercent(row);
              if (!id || !testCvIdSet.has(id) || pct < opts.minScore) return null;
              const cv = testCvById.get(id);
              return {
                cvId: Number(id),
                code: cv?.code || null,
                scorePercent: Math.round(pct * 10) / 10,
              };
            })
            .filter(Boolean)
            .sort((a, b) => b.scorePercent - a.scorePercent);
          jobResult.general = {
            returnedRows: generalRows.length,
            testCvHits: gHits.length,
            hits: gHits,
          };
          console.log(
            `${prefix} general rows=${generalRows.length} testHits=${gHits.length}`
            + ` → ${gHits.slice(0, 5).map((h) => `${h.code}:${h.scorePercent}%`).join(', ') || '(none)'}`,
          );
        } catch (gErr) {
          jobResult.general = { error: gErr.message, status: gErr.status || null };
          console.warn(`${prefix} general FAIL: ${gErr.message}`);
        }
      }
    } catch (error) {
      report.summary.jobsApiError += 1;
      if (error.status === 404) report.summary.jobsHttp404 += 1;
      jobResult.error = { message: error.message, status: error.status || null };
      const hint404 = error.status === 404
        ? ' (vector JD/CV chưa có trong AI DB — chạy embed trước)'
        : '';
      console.error(`${prefix} FAIL: ${error.message}${hint404}`);
    }

    report.jobs.push(jobResult);
    if (opts.delayMs > 0 && i < jobs.length - 1) await sleep(opts.delayMs);
  }

  console.log('\n[check-match] SUMMARY');
  console.log(report.summary);
  const okRate = report.summary.jobsChecked
    ? Math.round((report.summary.jobsWithTestCvHit / report.summary.jobsChecked) * 100)
    : 0;
  console.log(`[check-match] jobs có ≥1 CV test trong kết quả scout: ${report.summary.jobsWithTestCvHit}/${report.summary.jobsChecked} (${okRate}%)`);

  if (opts.json) {
    console.log('\n[check-match] JSON');
    console.log(JSON.stringify(report, null, 2));
  }

  if (report.summary.jobsHttp404 > 0) {
    console.error(`\n[check-match] ${report.summary.jobsHttp404}/${jobs.length} job bị HTTP 404.`);
    console.error('  Nghĩa là AI service chưa có vector cho job (và/hoặc CV) — UI DN cũng sẽ báo đang tính toán.');
    console.error('  Chạy lần lượt:');
    console.error('    node scripts/embed-test-jobs-and-cvs.js');
    console.error('    node scripts/check-test-job-cv-ai-matching.js --embed-first');
  }

  if (report.summary.jobsWithTestCvHit === 0) {
    process.exitCode = 2;
    console.error('[check-match] Kết luận: KHÔNG có job test nào trả ra CV test trong matching scout.');
  } else {
    console.log('[check-match] Kết luận: Có ít nhất một job test match được CV test.');
  }
}

main()
  .catch((error) => {
    console.error('[check-match] FAILED:', error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch {
      /* ignore */
    }
  });
