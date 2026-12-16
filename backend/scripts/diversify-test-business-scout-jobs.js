/**
 * Làm dày + đa dạng data TEST đã seed:
 *  - Update jobs TEST_WS_*: title/mô tả + copy scalar “dày” từ job thật
 *  - Clone đầy đủ bảng con: locations, salary, requirements, benefits, OT, smoking, hours, job_values
 *  - Update CV CV-TEST-SCOUT-*
 *
 * Không đụng listing/allowlist (giữ quyền CTV).
 *
 * Usage:
 *   node backend/scripts/diversify-test-business-scout-jobs.js
 *   node backend/scripts/diversify-test-business-scout-jobs.js --dry-run
 */

import { loadBackendEnv } from './loadBackendEnv.js';
import {
  JOB_RICH_SCALAR_FIELDS,
  cloneJobChildTables,
  findRichJobTemplates,
  wipeJobChildTables,
} from './lib/cloneJobChildTables.js';

const loadedFrom = loadBackendEnv();
if (loadedFrom) {
  console.log(`[diversify] .env loaded from: ${loadedFrom}`);
} else {
  console.warn('[diversify] .env not found; using process environment / defaults');
}

const { Op } = await import('sequelize');
const { default: sequelize } = await import('../src/config/database.js');
const models = await import('../src/models/index.js');
const {
  Business,
  CVStorage,
  Job,
  JobCategory,
  BusinessCtvMarketplaceListing,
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
} = models;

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
const CV_CODE_PREFIX = 'CV-TEST-SCOUT-';
const JOB_CODE_PREFIX = 'TEST_WS_';
const dryRun = process.argv.includes('--dry-run');

const JOB_VARIANTS = [
  { role: 'Kỹ sư phần mềm Backend', roleEn: 'Backend Software Engineer', roleJp: 'バックエンドエンジニア', sectorHint: 'IT', location: 'Tokyo', salary: '350,000〜450,000円/月', highlights: 'Remote linh hoạt · Stack Node/Java · Visa support', description: 'Phát triển API và dịch vụ backend cho sản phẩm tuyển dụng. Ưu tiên Node.js/Java, team đa quốc gia.' },
  { role: 'Kỹ sư Frontend React', roleEn: 'Frontend Engineer (React)', roleJp: 'フロントエンドエンジニア', sectorHint: 'IT', location: 'Osaka', salary: '320,000〜420,000円/月', highlights: 'UI product · Design system · Hybrid', description: 'Xây dựng giao diện React/TypeScript cho portal doanh nghiệp và ứng viên.' },
  { role: 'Kỹ sư Cơ khí chế tạo', roleEn: 'Mechanical Design Engineer', roleJp: '機械設計エンジニア', sectorHint: 'Cơ khí', location: 'Aichi', salary: '280,000〜380,000円/月', highlights: 'CAD · Nhà máy Nhật · Tăng ca có phụ cấp', description: 'Thiết kế chi tiết máy, đọc bản vẽ, phối hợp sản xuất. Ưu tiên JLPT N3+.' },
  { role: 'Kỹ thuật viên Bảo trì máy', roleEn: 'Equipment Maintenance Technician', roleJp: '設備保全技術者', sectorHint: 'Cơ khí', location: 'Gunma', salary: '260,000〜340,000円/月', highlights: 'Ca hành chính · Đào tạo tại chỗ', description: 'Bảo trì thiết bị sản xuất, xử lý sự cố, kế hoạch bảo dưỡng định kỳ.' },
  { role: 'Nhân viên Kinh doanh B2B', roleEn: 'B2B Sales Representative', roleJp: '法人営業', sectorHint: 'Sales', location: 'Tokyo', salary: '300,000〜500,000円/月+賞与', highlights: 'Hoa hồng rõ · Khách hàng Nhật', description: 'Phát triển khách DN, chăm sóc account, đạt KPI doanh số quý.' },
  { role: 'Sales Engineer giải pháp IT', roleEn: 'IT Solutions Sales Engineer', roleJp: 'ITソリューション営業', sectorHint: 'Sales', location: 'Yokohama', salary: '320,000〜480,000円/月', highlights: 'Pre-sales · Demo sản phẩm', description: 'Tư vấn giải pháp phần mềm, phối hợp kỹ thuật chốt deal.' },
  { role: 'Kỹ sư Điện - Điều khiển', roleEn: 'Electrical Control Engineer', roleJp: '電気制御エンジニア', sectorHint: 'Điện', location: 'Saitama', salary: '290,000〜390,000円/月', highlights: 'PLC · Tủ điện · OEM', description: 'Thiết kế tủ điện, lập trình PLC, nghiệm thu hệ thống điều khiển.' },
  { role: 'Nhân viên QA / Kiểm tra chất lượng', roleEn: 'Quality Assurance Staff', roleJp: '品質管理スタッフ', sectorHint: 'Khác', location: 'Chiba', salary: '250,000〜320,000円/月', highlights: 'ISO · Báo cáo ngày', description: 'Kiểm tra chất lượng đầu vào/đầu ra, cải tiến quy trình.' },
  { role: 'Interpreter / Biên phiên dịch JP-VI', roleEn: 'Japanese-Vietnamese Interpreter', roleJp: '日越通訳', sectorHint: 'Bunkei', location: 'Tokyo', salary: '300,000〜400,000円/月', highlights: 'N2+ · Nhà máy + office', description: 'Phiên dịch họp sản xuất và tài liệu kỹ thuật JP-VI.' },
  { role: 'Nhân viên CSKH tiếng Nhật', roleEn: 'Japanese Customer Support', roleJp: '日本語カスタマーサポート', sectorHint: 'Bunkei', location: 'Fukuoka', salary: '240,000〜300,000円/月', highlights: 'N3+ · Ca văn phòng', description: 'Hỗ trợ khách hàng điện thoại/email tiếng Nhật, xử lý ticket.' },
  { role: 'Kỹ sư DevOps / Cloud', roleEn: 'DevOps / Cloud Engineer', roleJp: 'インフラエンジニア', sectorHint: 'IT', location: 'Tokyo', salary: '380,000〜520,000円/月', highlights: 'AWS · CI/CD · On-call', description: 'Vận hành cloud, CI/CD, monitoring và tối ưu chi phí AWS.' },
  { role: 'Kỹ sư Xây dựng / Giám sát công trình', roleEn: 'Construction Site Supervisor', roleJp: '現場監督', sectorHint: 'Xây', location: 'Kanagawa', salary: '300,000〜420,000円/月', highlights: 'Công trình dân dụng · An toàn LĐ', description: 'Giám sát tiến độ, phối hợp thầu phụ, nhật ký thi công.' },
  { role: 'Nhân viên Kho / Logistics', roleEn: 'Warehouse / Logistics Staff', roleJp: '倉庫・物流スタッフ', sectorHint: 'Khác', location: 'Saitama', salary: '230,000〜280,000円/月', highlights: 'Ca ngày · Forklift ưu tiên', description: 'Nhập xuất kho, kiểm đếm, vận hành WMS cơ bản.' },
  { role: 'Data Analyst', roleEn: 'Data Analyst', roleJp: 'データアナリスト', sectorHint: 'IT', location: 'Osaka', salary: '330,000〜430,000円/月', highlights: 'SQL · BI · Hybrid', description: 'Phân tích dữ liệu tuyển dụng/kinh doanh, xây dashboard.' },
  { role: 'Kỹ sư Hàn / Chế tạo kim loại', roleEn: 'Welding / Fabrication Engineer', roleJp: '溶接・金属加工', sectorHint: 'Cơ khí', location: 'Hiroshima', salary: '270,000〜360,000円/月', highlights: 'Chứng chỉ hàn · Phụ cấp ca', description: 'Gia công hàn kết cấu, đọc bản vẽ, đảm bảo chất lượng mối hàn.' },
  { role: 'HR Generalist (tiếng Nhật)', roleEn: 'HR Generalist (Japanese)', roleJp: '人事総務', sectorHint: 'Bunkei', location: 'Tokyo', salary: '280,000〜360,000円/月', highlights: 'Tuyển dụng · Social insurance · N2', description: 'Hỗ trợ tuyển dụng và thủ tục nhân sự lao động nước ngoài.' },
  { role: 'Mobile Engineer (Flutter)', roleEn: 'Mobile Engineer (Flutter)', roleJp: 'モバイルエンジニア', sectorHint: 'IT', location: 'Nagoya', salary: '340,000〜440,000円/月', highlights: 'App store · Flutter · Agile', description: 'Phát triển app Flutter, tích hợp API, tối ưu performance.' },
  { role: 'Kỹ thuật viên CAD / CAM', roleEn: 'CAD/CAM Technician', roleJp: 'CAD/CAMオペレーター', sectorHint: 'Cơ khí', location: 'Shizuoka', salary: '260,000〜340,000円/月', highlights: 'AutoCAD · Mastercam', description: 'Lập trình gia công CNC, chỉnh sửa bản vẽ theo sản xuất.' },
  { role: 'Account Executive SaaS', roleEn: 'SaaS Account Executive', roleJp: 'SaaS営業', sectorHint: 'Sales', location: 'Tokyo', salary: '350,000〜550,000円/月+インセンティブ', highlights: 'Inbound+outbound · CRM · Quota', description: 'Chốt hợp đồng SaaS SMB/enterprise, quản lý pipeline CRM.' },
  { role: 'Nhân viên R&D thực phẩm', roleEn: 'Food R&D Staff', roleJp: '食品研究開発', sectorHint: 'Khác', location: 'Hokkaido', salary: '270,000〜350,000円/月', highlights: 'Lab · An toàn thực phẩm', description: 'Nghiên cứu công thức, thử nghiệm mẫu, chuyển giao sản xuất.' },
];

/** Khớp 1:1 với JOB_VARIANTS[0..9] — dùng chung ngành + keyword để AI matching. */
const CV_VARIANTS = [
  { name: 'Nguyen Van Minh (TEST)', position: 'Backend Software Engineer / Node.js Java API', location: 'Tokyo', years: 4, jlpt: 2, summary: '4 năm Backend Node.js/Java, API tuyển dụng/fintech tại Nhật. SQL, microservices, CI/CD.', skills: 'Node.js, Java, REST API, SQL, Microservices, CI/CD', sectorHint: 'IT' },
  { name: 'Tran Thi Lan (TEST)', position: 'Frontend Engineer React TypeScript', location: 'Osaka', years: 3, jlpt: 3, summary: '3 năm React/TypeScript, portal HR và design system, tích hợp REST API.', skills: 'React, TypeScript, Design System, REST API, Next.js', sectorHint: 'IT' },
  { name: 'Le Hoang Nam (TEST)', position: 'Mechanical Design Engineer CAD SolidWorks', location: 'Aichi', years: 5, jlpt: 3, summary: '5 năm thiết kế cơ khí nhà máy ô tô. AutoCAD/SolidWorks, đọc bản vẽ.', skills: 'AutoCAD, SolidWorks, bản vẽ cơ khí, thiết kế chi tiết máy', sectorHint: 'Cơ khí' },
  { name: 'Pham Quoc Huy (TEST)', position: 'Equipment Maintenance Technician', location: 'Gunma', years: 6, jlpt: 4, summary: '6 năm bảo trì thiết bị sản xuất, xử lý sự cố line, kế hoạch bảo dưỡng.', skills: 'Bảo trì thiết bị, xử lý sự cố line, PM/CM, điện cơ bản', sectorHint: 'Cơ khí' },
  { name: 'Vo Thanh Ha (TEST)', position: 'B2B Sales Representative / 法人営業', location: 'Tokyo', years: 3, jlpt: 2, summary: '3 năm kinh doanh B2B tại Nhật, account DN, KPI ổn định, N2.', skills: 'Kinh doanh B2B, CRM, đàm phán, KPI, tiếng Nhật thương mại', sectorHint: 'Sales' },
  { name: 'Dang My Anh (TEST)', position: 'IT Solutions Sales Engineer Pre-sales', location: 'Yokohama', years: 4, jlpt: 2, summary: '4 năm Sales Engineer IT/SaaS, pre-sales demo, chốt deal SMB.', skills: 'Pre-sales IT, demo SaaS, tư vấn giải pháp, CRM', sectorHint: 'Sales' },
  { name: 'Bui Duc Khoa (TEST)', position: 'Electrical Control Engineer PLC', location: 'Saitama', years: 5, jlpt: 3, summary: '5 năm điện điều khiển, PLC và nghiệm thu tủ điện nhà máy.', skills: 'PLC, tủ điện, ladder, nghiệm thu hệ thống điều khiển', sectorHint: 'Điện' },
  { name: 'Hoang Thu Trang (TEST)', position: 'Quality Assurance / QA QC Specialist', location: 'Chiba', years: 2, jlpt: 3, summary: '2 năm QA/QC theo ISO, kiểm tra chất lượng, báo cáo non-conformance.', skills: 'QA/QC, ISO 9001, kiểm tra đầu vào/đầu ra', sectorHint: 'Khác' },
  { name: 'Ngo Hai Dang (TEST)', position: 'Japanese-Vietnamese Interpreter / 日越通訳', location: 'Tokyo', years: 7, jlpt: 1, summary: '7 năm biên phiên dịch nhà máy JP-VI, N1, thuật ngữ kỹ thuật.', skills: 'Biên phiên dịch JP-VI, thuật ngữ kỹ thuật nhà máy, N1', sectorHint: 'Bunkei' },
  { name: 'Doan Khanh Linh (TEST)', position: 'Japanese Customer Support / CSKH tiếng Nhật', location: 'Fukuoka', years: 2, jlpt: 3, summary: '2 năm CSKH tiếng Nhật N3, ticket điện thoại/email.', skills: 'CSKH tiếng Nhật, ticket, điện thoại/email, CRM', sectorHint: 'Bunkei' },
];

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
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

async function pickCategories(limit = 12) {
  return JobCategory.findAll({
    attributes: ['id', 'name'],
    order: [['id', 'ASC']],
    limit: 40,
  }).then((rows) => rows.slice(0, limit));
}

function matchCategory(cats, hint) {
  if (!cats.length) return null;
  const h = String(hint || '').toLowerCase();
  return cats.find((c) => String(c.name || '').toLowerCase().includes(h)) || cats[0];
}

function pickScalarFromTemplate(templatePlain) {
  const out = {};
  for (const field of JOB_RICH_SCALAR_FIELDS) {
    if (templatePlain[field] != null) out[field] = templatePlain[field];
  }
  return out;
}

async function diversifyJobs(businessId, categories, templates) {
  const jobs = await Job.findAll({
    where: {
      businessId,
      jobCode: { [Op.like]: `${JOB_CODE_PREFIX}%` },
    },
    order: [['jobCode', 'ASC']],
  });

  if (!jobs.length) {
    console.warn('[diversify] Không tìm thấy job TEST_WS_*');
    return 0;
  }
  if (!templates.length) {
    throw new Error('Không tìm thấy job mẫu giàu quan hệ để clone bảng con');
  }

  let updated = 0;
  for (const job of jobs) {
    const m = String(job.jobCode || '').match(/TEST_WS_(\d+)/i);
    const idx = m ? Math.max(parseInt(m[1], 10) - 1, 0) : updated;
    const variant = JOB_VARIANTS[idx % JOB_VARIANTS.length];
    const template = templates[idx % templates.length];
    const templatePlain = template.toJSON();
    const cat = matchCategory(categories, variant.sectorHint);
    const deadline = addDays(new Date(), 20 + (idx % 10) * 7);
    const title = `[TEST] ${variant.role} (${job.jobCode})`;

    const payload = {
      ...pickScalarFromTemplate(templatePlain),
      title,
      titleEn: `[TEST] ${variant.roleEn} (${job.jobCode})`,
      titleJp: `【TEST】${variant.roleJp}（${job.jobCode}）`,
      slug: `${slugify(variant.role)}-${job.jobCode.toLowerCase()}-${Date.now().toString(36).slice(-4)}`,
      description: `${variant.description}\n\nMã test: ${job.jobCode}. Địa điểm: ${variant.location}. Lương tham chiếu: ${variant.salary}.`,
      descriptionEn: `${variant.description}\n\nTest code: ${job.jobCode}. Location: ${variant.location}. Salary: ${variant.salary}.`,
      descriptionJp: `${variant.description}\n\nテストコード: ${job.jobCode}。勤務地: ${variant.location}。給与: ${variant.salary}。`,
      highlights: variant.highlights,
      deadline,
      interviewLocation: variant.location,
      jobCategoryId: cat?.id ?? job.jobCategoryId ?? templatePlain.jobCategoryId,
      businessId,
      status: 1,
    };

    const patches = {
      location: variant.location,
      locationDetail: `[TEST ${job.jobCode}] Nơi làm việc ưu tiên: ${variant.location}`,
      salaryRange: variant.salary,
      requirementExtra: `[TEST] Ứng tuyển vị trí ${variant.role} — JLPT/kinh nghiệm phù hợp JD.`,
      benefitExtra: `[TEST] Phúc lợi bổ sung cho ${job.jobCode}: hỗ trợ onboarding 1 tháng.`,
    };

    if (dryRun) {
      console.log(
        `[dry-run] ${job.jobCode} ← template#${template.id} | ${payload.title} | ${variant.location} | ${variant.salary}`,
      );
      updated += 1;
      continue;
    }

    await sequelize.transaction(async (transaction) => {
      await job.update(payload, { transaction });
      await wipeJobChildTables(job.id, { models: childModels, transaction });
      const counts = await cloneJobChildTables(template.id, job.id, {
        models: childModels,
        transaction,
        patches,
      });
      await BusinessCtvMarketplaceListing.update(
        {
          requirements: `Ưu tiên: ${variant.role}. ${variant.highlights}. Lương: ${variant.salary}.`,
          recruitmentDeadline: deadline,
        },
        { where: { jobId: job.id }, transaction },
      );
      console.log(
        `[diversify] ${job.jobCode} ← template#${template.id}`
        + ` req=${counts.requirements || 0} sal=${counts.salaryRanges || 0}`
        + ` loc=${counts.workingLocations || 0}/${counts.workingLocationDetails || 0}`
        + ` ben=${counts.benefits || 0} jv=${counts.jobValues || 0}`,
      );
    });

    updated += 1;
  }
  return updated;
}

async function diversifyCvs(categories) {
  const cvs = await CVStorage.findAll({
    where: { code: { [Op.like]: `${CV_CODE_PREFIX}%` } },
    order: [['code', 'ASC']],
  });
  if (!cvs.length) {
    console.warn('[diversify] Không tìm thấy CV-TEST-SCOUT-*');
    return 0;
  }

  let updated = 0;
  for (const cv of cvs) {
    const m = String(cv.code || '').match(/CV-TEST-SCOUT-(\d+)/i);
    const idx = m ? Math.max(parseInt(m[1], 10) - 1, 0) : updated;
    const variant = CV_VARIANTS[idx % CV_VARIANTS.length];
    const jobVariant = JOB_VARIANTS[idx % JOB_VARIANTS.length];
    // Cùng cách match category với job (sectorHint) → CV N khớp job N
    const cat = matchCategory(categories, variant.sectorHint || jobVariant.sectorHint);
    const payload = {
      name: variant.name,
      desiredPosition: variant.position,
      desiredWorkLocation: variant.location,
      experienceYears: variant.years,
      jlptLevel: variant.jlpt,
      technicalSkills: variant.skills || variant.summary,
      strengths: variant.skills || variant.summary,
      scoutPublicSummary: `${variant.summary} Target: ${jobVariant.roleEn || jobVariant.role}.`,
      careerSummary: `${variant.summary} Phù hợp JD ${jobVariant.role}.`,
      motivation: `Muốn ứng tuyển ${jobVariant.role} tại ${jobVariant.location}.`,
      jobCategoryId: cat?.id ?? cv.jobCategoryId ?? categories[0]?.id ?? null,
      email: `scout.test.${String(idx + 1).padStart(2, '0')}@example.test`,
      scoutStatus: 1,
      status: 1,
      collaboratorId: null,
      adminId: null,
    };

    if (dryRun) {
      console.log(`[dry-run] ${cv.code} → ${payload.desiredPosition} cat=${payload.jobCategoryId} ↔ ${jobVariant.role}`);
    } else {
      await cv.update(payload);
      console.log(`[diversify] ${cv.code} → ${payload.desiredPosition} cat=${payload.jobCategoryId} ↔ ${jobVariant.role}`);
    }
    updated += 1;
  }
  return updated;
}

async function main() {
  await sequelize.authenticate();
  const business = await Business.findOne({ where: { email: BUSINESS_EMAIL } });
  if (!business) throw new Error(`Không tìm thấy business ${BUSINESS_EMAIL}`);

  const categories = await pickCategories(12);
  console.log('[diversify] categories:', categories.map((c) => `${c.id}:${c.name}`).join(', ') || '(none)');

  const templates = await findRichJobTemplates({
    sequelize,
    Job,
    excludeJobCodePrefix: JOB_CODE_PREFIX,
    limit: 20,
  });
  console.log(`[diversify] rich templates: ${templates.length} (ids: ${templates.map((t) => t.id).join(', ')})`);

  const jobCount = await diversifyJobs(business.id, categories, templates);
  const cvCount = await diversifyCvs(categories);

  console.log(`\n[diversify] DONE jobs=${jobCount} cvs=${cvCount}${dryRun ? ' (dry-run)' : ''}`);
  console.log('  Mỗi job TEST giờ clone: locations, salary, requirements, benefits, OT, smoking, hours, job_values');
}

main()
  .catch((err) => {
    console.error('[diversify] FAILED:', err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch {
      /* ignore */
    }
  });
