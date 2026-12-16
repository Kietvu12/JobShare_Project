/**
 * Nhúng vector AI cho data test mẫu (AI matching):
 *  - Jobs: job_code LIKE 'TEST_WS_%'  → POST /v2/vector/jd/{jobId}
 *  - CVs:  code LIKE 'CV-TEST-SCOUT-%' → POST /v2/vector/cv/{cvId}
 *
 * Usage (từ thư mục backend, .env trỏ đúng DB):
 *   node scripts/embed-test-jobs-and-cvs.js
 *   node scripts/embed-test-jobs-and-cvs.js --dry-run
 *   node scripts/embed-test-jobs-and-cvs.js --jobs-only
 *   node scripts/embed-test-jobs-and-cvs.js --cvs-only
 *   node scripts/embed-test-jobs-and-cvs.js --delay=800
 *   node scripts/embed-test-jobs-and-cvs.js --limit=5
 *   node scripts/embed-test-jobs-and-cvs.js --job-code=TEST_WS_001
 *   node scripts/embed-test-jobs-and-cvs.js --cv-code=CV-TEST-SCOUT-01
 *
 * Env (tuỳ chọn):
 *   AI_API_BASE_URL=https://ws-jobshare.com/api_ai
 *   (hoặc VITE_AI_API_BASE_URL)
 */

import { loadBackendEnv } from './loadBackendEnv.js';

const loadedFrom = loadBackendEnv();
if (loadedFrom) {
  console.log(`[embed-test] .env loaded from: ${loadedFrom}`);
} else {
  console.warn('[embed-test] .env not found; using process environment / defaults');
}

const { Op } = await import('sequelize');
const { default: sequelize } = await import('../src/config/database.js');
const { Job, CVStorage, Business } = await import('../src/models/index.js');

const BUSINESS_EMAIL = 'kietvu389@gmail.com';
const JOB_CODE_PREFIX = 'TEST_WS_';
const CV_CODE_PREFIX = 'CV-TEST-SCOUT-';

const AI_API_BASE = (
  process.env.AI_API_BASE_URL
  || process.env.VITE_AI_API_BASE_URL
  || 'https://ws-jobshare.com/api_ai'
).replace(/\/+$/, '');

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    jobsOnly: false,
    cvsOnly: false,
    limit: null,
    delayMs: 500,
    jobCode: null,
    cvCode: null,
    skipUnparsedCv: true,
  };

  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--jobs-only') opts.jobsOnly = true;
    else if (arg === '--cvs-only') opts.cvsOnly = true;
    else if (arg === '--include-unparsed-cv') opts.skipUnparsedCv = false;
    else if (arg.startsWith('--limit=')) opts.limit = Math.max(1, parseInt(arg.slice(8), 10) || 0) || null;
    else if (arg.startsWith('--delay=')) opts.delayMs = Math.max(0, parseInt(arg.slice(8), 10) || 0);
    else if (arg.startsWith('--job-code=')) opts.jobCode = arg.slice(10).trim() || null;
    else if (arg.startsWith('--cv-code=')) opts.cvCode = arg.slice(10).trim() || null;
  }

  if (opts.jobsOnly && opts.cvsOnly) {
    throw new Error('Không dùng đồng thời --jobs-only và --cvs-only');
  }
  return opts;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jdVectorUrl(jobId) {
  return `${AI_API_BASE}/v2/vector/jd/${encodeURIComponent(String(jobId))}`;
}

function cvVectorUrl(cvId) {
  return `${AI_API_BASE}/v2/vector/cv/${encodeURIComponent(String(cvId))}`;
}

async function postJson(url) {
  const response = await fetch(url, { method: 'POST' });
  const text = await response.text().catch(() => '');
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return text;
}

async function loadTestJobs({ limit, jobCode }) {
  const business = await Business.findOne({
    where: { email: BUSINESS_EMAIL },
    attributes: ['id', 'email', 'companyName'],
  });

  const where = {
    jobCode: jobCode || { [Op.like]: `${JOB_CODE_PREFIX}%` },
    status: 1,
  };
  if (business) where.businessId = business.id;

  return Job.findAll({
    where,
    attributes: ['id', 'jobCode', 'title', 'businessId', 'status', 'slug'],
    order: [['jobCode', 'ASC']],
    ...(limit ? { limit } : {}),
  });
}

async function loadTestCvs({ limit, cvCode, skipUnparsedCv }) {
  const where = {
    code: cvCode || { [Op.like]: `${CV_CODE_PREFIX}%` },
  };

  return CVStorage.findAll({
    where,
    attributes: [
      'id', 'code', 'name', 'isParse', 'status', 'scoutStatus',
      'vectorSyncStatus', 'vectorSyncRetryCount',
    ],
    order: [['code', 'ASC']],
    ...(limit ? { limit } : {}),
  }).then((rows) => {
    if (!skipUnparsedCv) return rows;
    return rows;
  });
}

async function embedJobs(jobs, opts, stats) {
  console.log(`\n[embed-test] === JOBS (${jobs.length}) → POST /v2/vector/jd/{id} ===`);
  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i];
    const label = `#${job.id} ${job.jobCode} ${job.title || ''}`.trim();
    const prefix = `[job ${i + 1}/${jobs.length}]`;
    const url = jdVectorUrl(job.id);

    if (opts.dryRun) {
      console.log(`${prefix} DRY-RUN → POST ${url}`);
      stats.jobs.ok += 1;
      continue;
    }

    try {
      const body = await postJson(url);
      console.log(`${prefix} OK: ${label}${body ? ` | ${body.slice(0, 120)}` : ''}`);
      stats.jobs.ok += 1;
    } catch (error) {
      console.error(`${prefix} FAIL: ${label} — ${error.message}`);
      stats.jobs.fail += 1;
    }

    if (opts.delayMs > 0 && i < jobs.length - 1) await sleep(opts.delayMs);
  }
}

async function embedCvs(cvs, opts, stats) {
  console.log(`\n[embed-test] === CVS (${cvs.length}) → POST /v2/vector/cv/{id} ===`);
  for (let i = 0; i < cvs.length; i += 1) {
    const cv = cvs[i];
    const label = `#${cv.id} ${cv.code || ''} ${cv.name || ''}`.trim();
    const prefix = `[cv ${i + 1}/${cvs.length}]`;
    const url = cvVectorUrl(cv.id);

    if (opts.skipUnparsedCv && !cv.isParse) {
      console.warn(`${prefix} SKIP (chưa parse / isParse=false): ${label}`);
      stats.cvs.skip += 1;
      continue;
    }

    if (opts.dryRun) {
      console.log(`${prefix} DRY-RUN → POST ${url}`);
      stats.cvs.ok += 1;
      continue;
    }

    cv.vectorSyncStatus = 'vector_processing';
    cv.vectorSyncRequestedAt = new Date();
    cv.vectorSyncLastError = null;
    await cv.save();

    try {
      const body = await postJson(url);
      cv.vectorSyncStatus = 'vector_done';
      cv.vectorSyncCompletedAt = new Date();
      cv.vectorSyncLastError = null;
      await cv.save();
      console.log(`${prefix} OK: ${label}${body ? ` | ${body.slice(0, 120)}` : ''}`);
      stats.cvs.ok += 1;
    } catch (error) {
      cv.vectorSyncStatus = 'vector_failed';
      cv.vectorSyncRetryCount = Number(cv.vectorSyncRetryCount || 0) + 1;
      cv.vectorSyncLastError = String(error?.message || error).slice(0, 2000);
      await cv.save();
      console.error(`${prefix} FAIL: ${label} — ${error.message}`);
      stats.cvs.fail += 1;
    }

    if (opts.delayMs > 0 && i < cvs.length - 1) await sleep(opts.delayMs);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log('[embed-test] AI base:', AI_API_BASE);
  console.log('[embed-test] options:', opts);

  await sequelize.authenticate();

  const stats = {
    jobs: { ok: 0, fail: 0, skip: 0 },
    cvs: { ok: 0, fail: 0, skip: 0 },
  };

  if (!opts.cvsOnly) {
    const jobs = await loadTestJobs(opts);
    if (!jobs.length) {
      console.warn(`[embed-test] Không tìm thấy job ${opts.jobCode || `${JOB_CODE_PREFIX}*`} (DN ${BUSINESS_EMAIL}).`);
    } else {
      await embedJobs(jobs, opts, stats);
    }
  }

  if (!opts.jobsOnly) {
    const cvs = await loadTestCvs(opts);
    if (!cvs.length) {
      console.warn(`[embed-test] Không tìm thấy CV ${opts.cvCode || `${CV_CODE_PREFIX}*`}.`);
    } else {
      await embedCvs(cvs, opts, stats);
    }
  }

  console.log('\n[embed-test] DONE');
  console.log('  jobs:', stats.jobs);
  console.log('  cvs:', stats.cvs);
  console.log('  Tip matching: GET {AI}/v2/matching/match/cv/{cvId}/jobs?top_k=10');
}

main()
  .catch((error) => {
    console.error('[embed-test] FAILED:', error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch {
      /* ignore */
    }
  });
