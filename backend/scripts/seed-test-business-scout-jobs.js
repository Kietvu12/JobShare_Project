/**
 * Seed data test (local/staging only — KHÔNG chạy prod trừ khi được yêu cầu):
 *  - 10 CV Scout (scout_status=1), phân bố ngành 3+3+3+1
 *  - 20 job TEST_WS_001..020 cho DN kietvu389@gmail.com
 *  - 10 job đầu lên sàn (listing PUBLISHED) + allowlist chỉ CTV q.anhchan132@gmail.com
 *
 * Prerequisites:
 *  1) DB đã restore/sync gần với prod dump
 *  2) Đã chạy migration:
 *     backend/migrations/20261106_business_ctv_marketplace_listing_allowlist.sql
 *
 * Usage:
 *   node backend/scripts/seed-test-business-scout-jobs.js
 *   node backend/scripts/seed-test-business-scout-jobs.js --dry-run
 */

import { loadBackendEnv } from './loadBackendEnv.js';
import {
  cloneJobChildTables,
  findRichJobTemplates,
} from './lib/cloneJobChildTables.js';

const loadedFrom = loadBackendEnv();
if (loadedFrom) {
  console.log(`[seed] .env loaded from: ${loadedFrom}`);
} else {
  console.warn('[seed] .env not found; using process environment / defaults');
}

const { Op } = await import('sequelize');
const { default: sequelize } = await import('../src/config/database.js');
const {
  Business,
  Collaborator,
  CVStorage,
  Job,
  JobCategory,
  JobValue,
  BusinessCtvMarketplaceListing,
  BusinessCtvMarketplaceListingAllowlist,
  WorkingLocation,
  WorkingLocationDetail,
  SalaryRange,
  SalaryRangeDetail,
  OvertimeAllowance,
  OvertimeAllowanceDetail,
  Requirement,
  Benefit,
  SmokingPolicy,
  SmokingPolicyDetail,
  WorkingHour,
  WorkingHourDetail,
} = await import('../src/models/index.js');
const { MARKETPLACE_LISTING_STATUS } = await import('../src/constants/candidateSharing.js');

const childModels = {
  WorkingLocation,
  WorkingLocationDetail,
  SalaryRange,
  SalaryRangeDetail,
  OvertimeAllowance,
  OvertimeAllowanceDetail,
  Requirement,
  Benefit,
  SmokingPolicy,
  SmokingPolicyDetail,
  WorkingHour,
  WorkingHourDetail,
  JobValue,
};

const BUSINESS_EMAIL = 'kietvu389@gmail.com';
const CTV_EMAIL = 'q.anhchan132@gmail.com';
const CV_CODE_PREFIX = 'CV-TEST-SCOUT-';
const JOB_CODE_PREFIX = 'TEST_WS_';
const MARKETPLACE_JOB_COUNT = 10;
const TOTAL_JOB_COUNT = 20;
const SCOUT_CV_COUNT = 10;
/** 4 nhóm ngành: 3 + 3 + 3 + 1 */
const CATEGORY_BUCKETS = [3, 3, 3, 1];

const dryRun = process.argv.includes('--dry-run');

function padJobCode(n) {
  return `${JOB_CODE_PREFIX}${String(n).padStart(3, '0')}`;
}

function padCvCode(n) {
  return `${CV_CODE_PREFIX}${String(n).padStart(2, '0')}`;
}

function slugify(text) {
  return String(text || 'job')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function stripMeta(plain) {
  const next = { ...plain };
  delete next.id;
  delete next.createdAt;
  delete next.updatedAt;
  delete next.deletedAt;
  delete next.created_at;
  delete next.updated_at;
  delete next.deleted_at;
  return next;
}

async function resolveCategoryIds() {
  const scoutCats = await CVStorage.findAll({
    attributes: ['jobCategoryId', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
    where: {
      scoutStatus: 1,
      status: 1,
      jobCategoryId: { [Op.ne]: null },
      [Op.or]: [{ isDuplicate: 0 }, { isDuplicate: false }, { isDuplicate: null }],
    },
    group: ['jobCategoryId'],
    order: [[sequelize.literal('cnt'), 'DESC']],
    limit: 12,
    raw: true,
  });

  const fromScout = scoutCats
    .map((r) => Number(r.jobCategoryId))
    .filter((id) => Number.isFinite(id) && id > 0);

  if (fromScout.length >= 4) return fromScout.slice(0, 4);

  const fallback = await JobCategory.findAll({
    attributes: ['id'],
    where: { id: { [Op.in]: [4, 1, 11, 6] } },
    order: [['id', 'ASC']],
  });
  const ids = [...new Set([...fromScout, ...fallback.map((c) => Number(c.id))])];
  if (ids.length < 4) {
    const more = await JobCategory.findAll({ attributes: ['id'], order: [['id', 'ASC']], limit: 8 });
    for (const c of more) {
      if (ids.length >= 4) break;
      const id = Number(c.id);
      if (!ids.includes(id)) ids.push(id);
    }
  }
  if (ids.length < 4) {
    throw new Error('Không đủ job_categories để phân 4 nhóm ngành');
  }
  return ids.slice(0, 4);
}

async function cleanupPrevious({ businessId }) {
  const existingJobs = await Job.findAll({
    where: {
      businessId,
      jobCode: { [Op.like]: `${JOB_CODE_PREFIX}%` },
    },
    attributes: ['id', 'jobCode'],
    paranoid: false,
  });
  const jobIds = existingJobs.map((j) => j.id);

  if (jobIds.length) {
    const listings = await BusinessCtvMarketplaceListing.findAll({
      where: { jobId: { [Op.in]: jobIds } },
      attributes: ['id'],
      paranoid: false,
    });
    const listingIds = listings.map((l) => l.id);
    if (listingIds.length) {
      await BusinessCtvMarketplaceListingAllowlist.destroy({
        where: { listingId: { [Op.in]: listingIds } },
        force: true,
      });
      await BusinessCtvMarketplaceListing.destroy({
        where: { id: { [Op.in]: listingIds } },
        force: true,
      });
    }
    await JobValue.destroy({ where: { jobId: { [Op.in]: jobIds } }, force: true });
    await Job.destroy({ where: { id: { [Op.in]: jobIds } }, force: true });
    console.log(`[seed] cleaned ${jobIds.length} previous TEST_WS jobs`);
  }

  const deletedCvs = await CVStorage.destroy({
    where: { code: { [Op.like]: `${CV_CODE_PREFIX}%` } },
    force: true,
  });
  if (deletedCvs) console.log(`[seed] cleaned ${deletedCvs} previous ${CV_CODE_PREFIX}* CVs`);
}

async function seedScoutCvs(categoryIds) {
  const sources = await CVStorage.findAll({
    where: {
      scoutStatus: 1,
      status: 1,
      code: { [Op.notLike]: `${CV_CODE_PREFIX}%` },
      [Op.or]: [{ isDuplicate: 0 }, { isDuplicate: false }, { isDuplicate: null }],
    },
    order: [['scoutListedAt', 'DESC'], ['id', 'DESC']],
    limit: 30,
  });
  if (sources.length < 1) {
    throw new Error('Không tìm thấy CV scout_status=1 thật để clone');
  }

  const categoryPlan = [];
  categoryIds.forEach((catId, idx) => {
    const n = CATEGORY_BUCKETS[idx] || 0;
    for (let i = 0; i < n; i += 1) categoryPlan.push(catId);
  });
  if (categoryPlan.length !== SCOUT_CV_COUNT) {
    throw new Error(`CATEGORY_BUCKETS phải tổng = ${SCOUT_CV_COUNT}`);
  }

  const created = [];
  for (let i = 0; i < SCOUT_CV_COUNT; i += 1) {
    const src = sources[i % sources.length].toJSON();
    const plain = stripMeta(src);
    const code = padCvCode(i + 1);
    const jobCategoryId = categoryPlan[i];
    const toManYen = (v) => {
      if (v == null || v === '') return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n <= 0) return null;
      // Giá trị lớn coi là yên → quy về 万円 (integer gần nhất)
      const man = n >= 10000 ? Math.round(n / 10000) : Math.round(n);
      // Lọc outlier: lương năm Scout thường 200–2000 万円
      if (man < 50 || man > 5000) return null;
      return man;
    };
    const payload = {
      ...plain,
      code,
      jobCategoryId,
      name: plain.name ? `${String(plain.name).slice(0, 40)} (TEST ${i + 1})` : `Ứng viên Scout Test ${i + 1}`,
      email: `scout.test.${String(i + 1).padStart(2, '0')}@example.test`,
      phone: null,
      applicantId: null,
      // Scout pool: không gắn CTV — tránh lọt vào list cá nhân CTV / phí trùng
      collaboratorId: null,
      adminId: null,
      status: 1,
      isDuplicate: 0,
      duplicateWithCvId: null,
      scoutStatus: 1,
      scoutListedAt: new Date(),
      scoutUnlistedAt: null,
      scoutPublicSummary:
        plain.scoutPublicSummary
        || plain.careerSummary
        || `Hồ sơ Scout test nhóm ngành #${jobCategoryId}`,
      desiredPosition: plain.desiredPosition || `Vị trí test ${i + 1}`,
      currentIncome: toManYen(plain.currentIncome),
      desiredIncome: toManYen(plain.desiredIncome),
    };

    if (dryRun) {
      console.log(`[dry-run] CV ${code} category=${jobCategoryId}`);
      created.push({ code, jobCategoryId });
      continue;
    }

    const row = await CVStorage.create(payload);
    created.push({ id: row.id, code: row.code, jobCategoryId: row.jobCategoryId });
    console.log(`[seed] CV ${row.code} id=${row.id} category=${row.jobCategoryId}`);
  }
  return created;
}

async function pickJobTemplate(businessId) {
  const own = await Job.findOne({
    where: {
      businessId,
      jobCode: { [Op.notLike]: `${JOB_CODE_PREFIX}%` },
      status: 1,
    },
    order: [['updatedAt', 'DESC']],
  });
  if (own) return own;

  const marketplaceJob = await Job.findOne({
    include: [{
      model: BusinessCtvMarketplaceListing,
      as: 'ctvMarketplaceListings',
      required: true,
      where: { status: MARKETPLACE_LISTING_STATUS.PUBLISHED },
      attributes: [],
    }],
    where: { status: 1 },
    order: [['updatedAt', 'DESC']],
  });
  if (marketplaceJob) return marketplaceJob;

  const any = await Job.findOne({ where: { status: 1 }, order: [['id', 'DESC']] });
  if (!any) throw new Error('Không tìm thấy job mẫu để clone');
  return any;
}

const JOB_ROLE_VARIANTS = [
  { role: 'Kỹ sư Backend', location: 'Tokyo', salary: '350,000〜450,000円/月' },
  { role: 'Frontend React', location: 'Osaka', salary: '320,000〜420,000円/月' },
  { role: 'Cơ khí chế tạo', location: 'Aichi', salary: '280,000〜380,000円/月' },
  { role: 'Bảo trì máy', location: 'Gunma', salary: '260,000〜340,000円/月' },
  { role: 'Kinh doanh B2B', location: 'Tokyo', salary: '300,000〜500,000円/月' },
  { role: 'Sales Engineer IT', location: 'Yokohama', salary: '320,000〜480,000円/月' },
  { role: 'Điện - Điều khiển', location: 'Saitama', salary: '290,000〜390,000円/月' },
  { role: 'QA', location: 'Chiba', salary: '250,000〜320,000円/月' },
  { role: 'Biên phiên dịch JP', location: 'Tokyo', salary: '300,000〜400,000円/月' },
  { role: 'CSKH tiếng Nhật', location: 'Fukuoka', salary: '240,000〜300,000円/月' },
  { role: 'DevOps Cloud', location: 'Tokyo', salary: '380,000〜520,000円/月' },
  { role: 'Giám sát xây dựng', location: 'Kanagawa', salary: '300,000〜420,000円/月' },
  { role: 'Kho Logistics', location: 'Saitama', salary: '230,000〜280,000円/月' },
  { role: 'Data Analyst', location: 'Osaka', salary: '330,000〜430,000円/月' },
  { role: 'Hàn / Chế tạo', location: 'Hiroshima', salary: '270,000〜360,000円/月' },
  { role: 'HR Generalist', location: 'Tokyo', salary: '280,000〜360,000円/月' },
  { role: 'Mobile Flutter', location: 'Nagoya', salary: '340,000〜440,000円/月' },
  { role: 'CAD/CAM', location: 'Shizuoka', salary: '260,000〜340,000円/月' },
  { role: 'Account Executive SaaS', location: 'Tokyo', salary: '350,000〜550,000円/月' },
  { role: 'R&D thực phẩm', location: 'Hokkaido', salary: '270,000〜350,000円/月' },
];

async function seedJobs({ businessId, collaboratorId, templateJobs }) {
  const templates = templateJobs?.length ? templateJobs : [];
  if (!templates.length) throw new Error('Thiếu job template để clone quan hệ');

  const now = new Date();
  const createdJobs = [];

  for (let i = 1; i <= TOTAL_JOB_COUNT; i += 1) {
    const jobCode = padJobCode(i);
    const variant = JOB_ROLE_VARIANTS[(i - 1) % JOB_ROLE_VARIANTS.length];
    const templateJob = templates[(i - 1) % templates.length];
    const raw = stripMeta(templateJob.toJSON());
    const {
      category,
      company,
      recruitingCompany,
      jobValues,
      jobCampaigns,
      ctvMarketplaceListings,
      workingLocations,
      salaryRanges,
      requirements,
      ...templatePlain
    } = raw;

    const title = `[TEST] ${variant.role} (${jobCode})`;
    const slug = `${slugify(variant.role)}-${jobCode.toLowerCase()}-${Date.now().toString(36)}-${i}`;
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 20 + ((i - 1) % 10) * 7);
    const payload = {
      ...templatePlain,
      jobCode,
      title,
      titleEn: `[TEST] ${variant.role} (${jobCode})`,
      titleJp: `【TEST】${variant.role}（${jobCode}）`,
      slug,
      description: `Job test dày #${i}: ${variant.role}. Mã ${jobCode}. Clone quan hệ từ job#${templateJob.id}.`,
      descriptionEn: `Thick test job #${i}: ${variant.role}. Code ${jobCode}.`,
      descriptionJp: `テスト求人 #${i}: ${variant.role}。コード ${jobCode}。`,
      highlights: `TEST · ${variant.role} · ${variant.location} · ${variant.salary}`,
      deadline: deadline.toISOString().slice(0, 10),
      interviewLocation: variant.location,
      businessId,
      status: 1,
      jobCommissionType: templatePlain.jobCommissionType || 'percent',
      viewsCount: 0,
      isPinned: 0,
      isHot: 0,
    };

    if (dryRun) {
      console.log(`[dry-run] Job ${jobCode} ← template#${templateJob.id} marketplace=${i <= MARKETPLACE_JOB_COUNT}`);
      createdJobs.push({ jobCode, onMarketplace: i <= MARKETPLACE_JOB_COUNT });
      continue;
    }

    const job = await sequelize.transaction(async (transaction) => {
      const created = await Job.create(payload, { transaction });
      await cloneJobChildTables(templateJob.id, created.id, {
        models: childModels,
        transaction,
        patches: {
          location: variant.location,
          locationDetail: `[TEST ${jobCode}] Nơi làm việc: ${variant.location}`,
          salaryRange: variant.salary,
          requirementExtra: `[TEST] Ứng tuyển ${variant.role}`,
          benefitExtra: `[TEST] Phúc lợi bổ sung ${jobCode}`,
        },
      });

      if (i <= MARKETPLACE_JOB_COUNT) {
        const listing = await BusinessCtvMarketplaceListing.create({
          businessId,
          jobId: created.id,
          referralFeeType: 'percent',
          referralFeeValue: 30,
          headcount: 1,
          platformFeePercent: 20,
          status: MARKETPLACE_LISTING_STATUS.PUBLISHED,
          submittedAt: now,
          approvedAt: now,
          publishedAt: now,
          requirements: `Seed test listing for ${jobCode} — ${variant.role}`,
          recruitmentDeadline: deadline.toISOString().slice(0, 10),
        }, { transaction });

        await BusinessCtvMarketplaceListingAllowlist.create({
          listingId: listing.id,
          collaboratorId,
        }, { transaction });
      }

      return created;
    });

    createdJobs.push({
      id: job.id,
      jobCode: job.jobCode,
      onMarketplace: i <= MARKETPLACE_JOB_COUNT,
    });
    console.log(
      `[seed] Job ${job.jobCode} id=${job.id} ← template#${templateJob.id}`
      + (i <= MARKETPLACE_JOB_COUNT ? ` + listing allowlist CTV#${collaboratorId}` : ' (no marketplace)'),
    );
  }

  return createdJobs;
}

async function main() {
  await sequelize.authenticate();

  const business = await Business.findOne({ where: { email: BUSINESS_EMAIL } });
  if (!business) throw new Error(`Không tìm thấy business email=${BUSINESS_EMAIL}`);

  const collaborator = await Collaborator.findOne({ where: { email: CTV_EMAIL } });
  if (!collaborator) throw new Error(`Không tìm thấy collaborator email=${CTV_EMAIL}`);

  console.log(`[seed] business id=${business.id} (${business.companyName || BUSINESS_EMAIL})`);
  console.log(`[seed] collaborator id=${collaborator.id} (${CTV_EMAIL})`);

  // Ensure allowlist table exists (migration may not have been applied yet)
  const [tables] = await sequelize.query(
    "SHOW TABLES LIKE 'business_ctv_marketplace_listing_allowlist'",
  );
  if (!tables.length) {
    throw new Error(
      'Thiếu bảng business_ctv_marketplace_listing_allowlist. '
      + 'Chạy migration backend/migrations/20261106_business_ctv_marketplace_listing_allowlist.sql trước.',
    );
  }

  const categoryIds = await resolveCategoryIds();
  const cats = await JobCategory.findAll({
    where: { id: { [Op.in]: categoryIds } },
    attributes: ['id', 'name'],
  });
  console.log('[seed] category buckets (3+3+3+1):', cats.map((c) => `${c.id}:${c.name}`).join(', '));

  if (!dryRun) {
    await cleanupPrevious({ businessId: business.id });
  }

  const cvs = await seedScoutCvs(categoryIds);
  let templateJobs = await findRichJobTemplates({
    sequelize,
    Job,
    excludeJobCodePrefix: JOB_CODE_PREFIX,
    limit: 20,
  });
  if (!templateJobs.length) {
    const fallback = await pickJobTemplate(business.id);
    templateJobs = [fallback];
  }
  console.log(`[seed] rich templates: ${templateJobs.length} (ids: ${templateJobs.map((t) => t.id).join(', ')})`);
  const jobs = await seedJobs({
    businessId: business.id,
    collaboratorId: collaborator.id,
    templateJobs,
  });

  console.log('\n[seed] DONE');
  console.log(`  Scout CVs: ${cvs.length}`);
  console.log(`  Jobs: ${jobs.length} (marketplace: ${jobs.filter((j) => j.onMarketplace).length})`);
  console.log(`  Allowlist CTV: ${CTV_EMAIL} (id=${collaborator.id})`);
  if (dryRun) console.log('  (dry-run — không ghi DB)');
}

main()
  .catch((err) => {
    console.error('[seed] FAILED:', err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch {
      /* ignore */
    }
  });
