/**
 * Căn chỉnh data TEST đã seed để AI matching ra kết quả hữu ích:
 *  - TEST_WS_001..010 ↔ CV-TEST-SCOUT-01..10 (1:1 cùng ngành + từ khóa JD/CV)
 *  - TEST_WS_011..020 map vòng lại 10 profile (cùng category + overlap nội dung)
 *
 * Không đụng listing/allowlist.
 *
 * Usage:
 *   node backend/scripts/align-test-job-cv-matching.js
 *   node backend/scripts/align-test-job-cv-matching.js --dry-run
 *
 * Sau khi chạy, nên embed lại:
 *   node backend/scripts/embed-test-jobs-and-cvs.js
 *   node backend/scripts/check-test-job-cv-ai-matching.js
 */

import { loadBackendEnv } from './loadBackendEnv.js';

const loadedFrom = loadBackendEnv();
if (loadedFrom) {
  console.log(`[align] .env loaded from: ${loadedFrom}`);
} else {
  console.warn('[align] .env not found; using process environment / defaults');
}

const { Op } = await import('sequelize');
const { default: sequelize } = await import('../src/config/database.js');
const {
  Business,
  Job,
  JobCategory,
  CVStorage,
  Requirement,
  BusinessCtvMarketplaceListing,
} = await import('../src/models/index.js');

const BUSINESS_EMAIL = 'kietvu389@gmail.com';
const CV_CODE_PREFIX = 'CV-TEST-SCOUT-';
const JOB_CODE_PREFIX = 'TEST_WS_';
const dryRun = process.argv.includes('--dry-run');

/**
 * 10 profile ghép cặp: job N ↔ CV N (cùng sector + keyword overlap mạnh).
 * sectorKeywords dùng để tìm job_categories.name gần đúng.
 */
const PAIRED_PROFILES = [
  {
    sector: 'IT',
    sectorKeywords: ['it', 'phần mềm', 'ソフトウェア', '情報', 'エンジニア', 'system', 'cnnt'],
    job: {
      role: 'Kỹ sư phần mềm Backend',
      roleEn: 'Backend Software Engineer',
      roleJp: 'バックエンドエンジニア',
      location: 'Tokyo',
      salary: '350,000〜450,000円/月',
      highlights: 'Node.js · Java · API · Visa support',
      description:
        'Phát triển API backend Node.js/Java cho sản phẩm tuyển dụng. Microservices, SQL, CI/CD. Ưu tiên kinh nghiệm fintech hoặc HR tech tại Nhật.',
    },
    cv: {
      name: 'Nguyen Van Minh (TEST)',
      position: 'Backend Software Engineer / Node.js Java API',
      location: 'Tokyo',
      years: 4,
      jlpt: 2,
      skills: 'Node.js, Java, REST API, SQL, Microservices, CI/CD, AWS cơ bản',
      summary:
        '4 năm Backend Node.js/Java, xây API tuyển dụng/fintech tại Nhật. Thành thạo SQL, microservices, CI/CD.',
      tools: ['Node.js', 'Java', 'SQL', 'Docker', 'AWS'],
      company: 'HR Tech Tokyo Co., Ltd.',
    },
  },
  {
    sector: 'IT',
    sectorKeywords: ['it', 'phần mềm', 'ソフトウェア', '情報', 'フロント', 'web'],
    job: {
      role: 'Kỹ sư Frontend React',
      roleEn: 'Frontend Engineer (React)',
      roleJp: 'フロントエンドエンジニア',
      location: 'Osaka',
      salary: '320,000〜420,000円/月',
      highlights: 'React · TypeScript · Design system · Hybrid',
      description:
        'Xây dựng UI React/TypeScript cho portal doanh nghiệp và ứng viên. Design system, responsive, tích hợp REST API.',
    },
    cv: {
      name: 'Tran Thi Lan (TEST)',
      position: 'Frontend Engineer React TypeScript',
      location: 'Osaka',
      years: 3,
      jlpt: 3,
      skills: 'React, TypeScript, HTML/CSS, Design System, REST API, Next.js',
      summary:
        '3 năm Frontend React/TypeScript, portal HR và design system. Tích hợp API, tối ưu UI.',
      tools: ['React', 'TypeScript', 'Next.js', 'Figma'],
      company: 'Osaka Web Solutions',
    },
  },
  {
    sector: 'Cơ khí',
    sectorKeywords: ['cơ khí', '機械', 'chế tạo', 'manufacturing', 'kỹ thuật'],
    job: {
      role: 'Kỹ sư Cơ khí chế tạo',
      roleEn: 'Mechanical Design Engineer',
      roleJp: '機械設計エンジニア',
      location: 'Aichi',
      salary: '280,000〜380,000円/月',
      highlights: 'CAD · SolidWorks · Nhà máy Nhật',
      description:
        'Thiết kế chi tiết máy, đọc bản vẽ 2D/3D, phối hợp sản xuất. AutoCAD/SolidWorks. Ưu tiên JLPT N3+.',
    },
    cv: {
      name: 'Le Hoang Nam (TEST)',
      position: 'Mechanical Design Engineer CAD SolidWorks',
      location: 'Aichi',
      years: 5,
      jlpt: 3,
      skills: 'AutoCAD, SolidWorks, bản vẽ cơ khí, thiết kế chi tiết máy, ISO nhà máy',
      summary:
        '5 năm thiết kế cơ khí tại nhà máy ô tô Nhật. AutoCAD/SolidWorks, đọc bản vẽ, phối hợp sản xuất.',
      tools: ['AutoCAD', 'SolidWorks', 'CATIA'],
      company: 'Aichi Auto Parts',
    },
  },
  {
    sector: 'Cơ khí',
    sectorKeywords: ['cơ khí', '機械', 'bảo trì', '設備', 'bảo dưỡng'],
    job: {
      role: 'Kỹ thuật viên Bảo trì máy',
      roleEn: 'Equipment Maintenance Technician',
      roleJp: '設備保全技術者',
      location: 'Gunma',
      salary: '260,000〜340,000円/月',
      highlights: 'Bảo trì thiết bị · Xử lý sự cố line',
      description:
        'Bảo trì thiết bị sản xuất, xử lý sự cố line, kế hoạch bảo dưỡng định kỳ. Đào tạo tại chỗ.',
    },
    cv: {
      name: 'Pham Quoc Huy (TEST)',
      position: 'Equipment Maintenance Technician',
      location: 'Gunma',
      years: 6,
      jlpt: 4,
      skills: 'Bảo trì thiết bị, xử lý sự cố line, PM/CM, điện cơ bản, an toàn lao động',
      summary:
        '6 năm bảo trì thiết bị sản xuất tại nhà máy. Xử lý sự cố line, lập kế hoạch bảo dưỡng.',
      tools: ['PLC cơ bản', 'Multimeter', 'PM checklist'],
      company: 'Gunma Manufacturing',
    },
  },
  {
    sector: 'Sales',
    sectorKeywords: ['kinh doanh', 'sales', '営業', 'bán hàng', 'thương mại'],
    job: {
      role: 'Nhân viên Kinh doanh B2B',
      roleEn: 'B2B Sales Representative',
      roleJp: '法人営業',
      location: 'Tokyo',
      salary: '300,000〜500,000円/月+賞与',
      highlights: 'B2B · KPI · Khách hàng Nhật',
      description:
        'Phát triển khách DN, chăm sóc account B2B, đạt KPI doanh số quý. Giao tiếp tiếng Nhật tốt.',
    },
    cv: {
      name: 'Vo Thanh Ha (TEST)',
      position: 'B2B Sales Representative / 法人営業',
      location: 'Tokyo',
      years: 3,
      jlpt: 2,
      skills: 'Kinh doanh B2B, CRM, đàm phán, KPI doanh số, tiếng Nhật thương mại',
      summary:
        '3 năm kinh doanh B2B tại Nhật, chăm sóc account DN, đạt KPI ổn định, JLPT N2.',
      tools: ['Salesforce', 'Excel', 'PowerPoint'],
      company: 'Tokyo B2B Trading',
    },
  },
  {
    sector: 'Sales',
    sectorKeywords: ['kinh doanh', 'sales', '営業', 'it', 'giải pháp'],
    job: {
      role: 'Sales Engineer giải pháp IT',
      roleEn: 'IT Solutions Sales Engineer',
      roleJp: 'ITソリューション営業',
      location: 'Yokohama',
      salary: '320,000〜480,000円/月',
      highlights: 'Pre-sales · Demo sản phẩm · SMB',
      description:
        'Tư vấn giải pháp phần mềm IT, demo sản phẩm, phối hợp kỹ thuật chốt deal SMB/enterprise.',
    },
    cv: {
      name: 'Dang My Anh (TEST)',
      position: 'IT Solutions Sales Engineer Pre-sales',
      location: 'Yokohama',
      years: 4,
      jlpt: 2,
      skills: 'Pre-sales IT, demo SaaS, tư vấn giải pháp, chốt deal SMB, CRM',
      summary:
        '4 năm Sales Engineer IT/SaaS, pre-sales và demo, chốt deal SMB tại Nhật.',
      tools: ['HubSpot', 'Demo sandbox', 'Excel'],
      company: 'Yokohama IT Solutions',
    },
  },
  {
    sector: 'Điện',
    sectorKeywords: ['điện', '電気', 'điều khiển', 'plc', '制御', 'điện tử'],
    job: {
      role: 'Kỹ sư Điện - Điều khiển',
      roleEn: 'Electrical Control Engineer',
      roleJp: '電気制御エンジニア',
      location: 'Saitama',
      salary: '290,000〜390,000円/月',
      highlights: 'PLC · Tủ điện · OEM',
      description:
        'Thiết kế tủ điện, lập trình PLC, nghiệm thu hệ thống điều khiển máy OEM.',
    },
    cv: {
      name: 'Bui Duc Khoa (TEST)',
      position: 'Electrical Control Engineer PLC',
      location: 'Saitama',
      years: 5,
      jlpt: 3,
      skills: 'PLC, tủ điện, ladder, nghiệm thu hệ thống điều khiển, AutoCAD Electrical',
      summary:
        '5 năm kỹ sư điện điều khiển, lập trình PLC và nghiệm thu tủ điện nhà máy.',
      tools: ['Mitsubishi PLC', 'Omron', 'AutoCAD Electrical'],
      company: 'Saitama Control Systems',
    },
  },
  {
    sector: 'QA',
    sectorKeywords: ['chất lượng', '品質', 'qa', 'qc', 'kiểm tra', 'quality'],
    job: {
      role: 'Nhân viên QA / Kiểm tra chất lượng',
      roleEn: 'Quality Assurance Staff',
      roleJp: '品質管理スタッフ',
      location: 'Chiba',
      salary: '250,000〜320,000円/月',
      highlights: 'ISO · QC · Báo cáo ngày',
      description:
        'Kiểm tra chất lượng đầu vào/đầu ra, ISO, báo cáo non-conformance, cải tiến quy trình QA/QC.',
    },
    cv: {
      name: 'Hoang Thu Trang (TEST)',
      position: 'Quality Assurance / QA QC Specialist',
      location: 'Chiba',
      years: 2,
      jlpt: 3,
      skills: 'QA/QC, ISO 9001, kiểm tra đầu vào/đầu ra, báo cáo non-conformance',
      summary:
        '2 năm QA/QC theo ISO, kiểm tra chất lượng và báo cáo sự không phù hợp.',
      tools: ['ISO checklist', 'Excel', 'QC tools'],
      company: 'Chiba Quality Lab',
    },
  },
  {
    sector: 'Bunkei',
    sectorKeywords: ['biên phiên', '通訳', '翻訳', 'ngôn ngữ', 'văn phòng', 'jimu'],
    job: {
      role: 'Interpreter / Biên phiên dịch JP-VI',
      roleEn: 'Japanese-Vietnamese Interpreter',
      roleJp: '日越通訳',
      location: 'Tokyo',
      salary: '300,000〜400,000円/月',
      highlights: 'N1/N2 · Nhà máy + office',
      description:
        'Phiên dịch họp sản xuất và tài liệu kỹ thuật Nhật-Việt. Ưu tiên N2+, thuật ngữ nhà máy.',
    },
    cv: {
      name: 'Ngo Hai Dang (TEST)',
      position: 'Japanese-Vietnamese Interpreter / 日越通訳',
      location: 'Tokyo',
      years: 7,
      jlpt: 1,
      skills: 'Biên phiên dịch JP-VI, thuật ngữ kỹ thuật nhà máy, N1, họp sản xuất',
      summary:
        '7 năm biên phiên dịch nhà máy JP-VI, JLPT N1, thuật ngữ kỹ thuật và họp sản xuất.',
      tools: ['Trados cơ bản', 'Excel', 'PowerPoint'],
      company: 'Tokyo Interpreting Service',
    },
  },
  {
    sector: 'CSKH',
    sectorKeywords: ['chăm sóc', 'cskh', 'カスタマー', 'hỗ trợ', 'customer', 'support', 'dịch vụ'],
    job: {
      role: 'Nhân viên CSKH tiếng Nhật',
      roleEn: 'Japanese Customer Support',
      roleJp: '日本語カスタマーサポート',
      location: 'Fukuoka',
      salary: '240,000〜300,000円/月',
      highlights: 'N3+ · Ticket · Điện thoại/email',
      description:
        'Hỗ trợ khách hàng tiếng Nhật qua điện thoại/email, xử lý ticket CSKH, escalate khi cần. JLPT N3+.',
    },
    cv: {
      name: 'Doan Khanh Linh (TEST)',
      position: 'Japanese Customer Support / CSKH tiếng Nhật',
      location: 'Fukuoka',
      years: 2,
      jlpt: 3,
      skills: 'CSKH tiếng Nhật, xử lý ticket, điện thoại/email, escalate, CRM',
      summary:
        '2 năm CSKH tiếng Nhật N3, xử lý ticket điện thoại/email và escalate.',
      tools: ['Zendesk', 'Excel', 'CRM'],
      company: 'Fukuoka Support Center',
    },
  },
];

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

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildWorkExperiences(cv) {
  const end = new Date();
  const start = new Date();
  start.setFullYear(start.getFullYear() - Math.max(1, Number(cv.years) || 2));
  return [
    {
      company: cv.company,
      companyName: cv.company,
      position: cv.position,
      jobTitle: cv.position,
      startDate: start.toISOString().slice(0, 7),
      endDate: end.toISOString().slice(0, 7),
      description: cv.summary,
      content: cv.summary,
    },
  ];
}

async function loadCategories() {
  return JobCategory.findAll({
    attributes: ['id', 'name', 'nameEn', 'nameJp'],
    order: [['id', 'ASC']],
    limit: 200,
  });
}

function scoreCategory(cat, keywords) {
  const blob = `${cat.name || ''} ${cat.nameEn || ''} ${cat.nameJp || ''}`.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    const k = String(kw || '').toLowerCase().trim();
    if (!k) continue;
    if (blob.includes(k)) score += k.length >= 4 ? 3 : 2;
  }
  return score;
}

/** Cache category id theo sector để các profile cùng ngành dùng chung. */
function resolveCategoryId(categories, profile, cache) {
  const key = profile.sector;
  if (cache.has(key)) return cache.get(key);

  let best = null;
  let bestScore = 0;
  for (const cat of categories) {
    const s = scoreCategory(cat, profile.sectorKeywords);
    if (s > bestScore) {
      bestScore = s;
      best = cat;
    }
  }
  // Fallback: ưu tiên category có id phổ biến nếu không match keyword
  const id = best && bestScore > 0
    ? Number(best.id)
    : (categories[0] ? Number(categories[0].id) : null);
  cache.set(key, id);
  if (best) {
    console.log(`[align] sector "${key}" → category #${id} (${best.name}) score=${bestScore}`);
  } else {
    console.warn(`[align] sector "${key}" → fallback category #${id}`);
  }
  return id;
}

async function alignJobs(businessId, categories, categoryCache) {
  const jobs = await Job.findAll({
    where: {
      businessId,
      jobCode: { [Op.like]: `${JOB_CODE_PREFIX}%` },
    },
    order: [['jobCode', 'ASC']],
  });
  if (!jobs.length) {
    console.warn('[align] Không có job TEST_WS_*');
    return 0;
  }

  let updated = 0;
  for (const job of jobs) {
    const m = String(job.jobCode || '').match(/TEST_WS_(\d+)/i);
    const num = m ? parseInt(m[1], 10) : updated + 1;
    const profileIdx = (Math.max(num, 1) - 1) % PAIRED_PROFILES.length;
    const profile = PAIRED_PROFILES[profileIdx];
    const { job: jv, cv } = profile;
    const jobCategoryId = resolveCategoryId(categories, profile, categoryCache);
    const deadline = addDays(new Date(), 30 + (num % 10) * 5);
    const title = `[TEST] ${jv.role} (${job.jobCode})`;
    const description = [
      jv.description,
      `Vị trí: ${jv.role} / ${jv.roleEn}.`,
      `Kỹ năng ưu tiên: ${cv.skills}.`,
      `Địa điểm: ${jv.location}. Lương: ${jv.salary}.`,
      `Mã test: ${job.jobCode}. Ghép matching với ${padCvCode(profileIdx + 1)}.`,
    ].join('\n\n');

    const payload = {
      title,
      titleEn: `[TEST] ${jv.roleEn} (${job.jobCode})`,
      titleJp: `【TEST】${jv.roleJp}（${job.jobCode}）`,
      slug: `${slugify(jv.role)}-${String(job.jobCode).toLowerCase()}-${Date.now().toString(36).slice(-4)}`,
      description,
      descriptionEn: description,
      descriptionJp: `${jv.roleJp}。${jv.description}\n優先スキル: ${cv.skills}\n勤務地: ${jv.location}`,
      highlights: jv.highlights,
      deadline,
      interviewLocation: 2, // Tại Nhật Bản (enum)
      jobCategoryId,
      status: 1,
    };

    if (dryRun) {
      console.log(`[dry-run] ${job.jobCode} ← profile#${profileIdx + 1} cat=${jobCategoryId} | ${jv.role}`);
    } else {
      await job.update(payload);
      // Gắn 1 requirement trùng keyword với CV để matching dày hơn
      const existingReq = await Requirement.findOne({
        where: { jobId: job.id, type: 'technique' },
        order: [['id', 'ASC']],
      });
      const reqContent = `Bắt buộc/ưu tiên: ${cv.skills}. Kinh nghiệm ${cv.position}.`;
      if (existingReq) {
        await existingReq.update({
          content: reqContent,
          contentEn: reqContent,
          contentJp: reqContent,
          status: 'required',
        });
      } else {
        await Requirement.create({
          jobId: job.id,
          type: 'technique',
          status: 'required',
          content: reqContent,
          contentEn: reqContent,
          contentJp: reqContent,
        });
      }
      await BusinessCtvMarketplaceListing.update(
        {
          requirements: `Ưu tiên ghép ${padCvCode(profileIdx + 1)}: ${cv.position}. ${jv.highlights}.`,
          recruitmentDeadline: deadline,
        },
        { where: { jobId: job.id } },
      );
      console.log(`[align] ${job.jobCode} ← CV-${String(profileIdx + 1).padStart(2, '0')} cat=${jobCategoryId} | ${jv.role}`);
    }
    updated += 1;
  }
  return updated;
}

async function alignCvs(categories, categoryCache) {
  const cvs = await CVStorage.findAll({
    where: { code: { [Op.like]: `${CV_CODE_PREFIX}%` } },
    order: [['code', 'ASC']],
  });
  if (!cvs.length) {
    console.warn('[align] Không có CV-TEST-SCOUT-*');
    return 0;
  }

  let updated = 0;
  for (const cvRow of cvs) {
    const m = String(cvRow.code || '').match(/CV-TEST-SCOUT-(\d+)/i);
    const num = m ? parseInt(m[1], 10) : updated + 1;
    const profileIdx = (Math.max(num, 1) - 1) % PAIRED_PROFILES.length;
    const profile = PAIRED_PROFILES[profileIdx];
    const { job: jv, cv } = profile;
    const jobCategoryId = resolveCategoryId(categories, profile, categoryCache);
    const pairedJobCode = padJobCode(profileIdx + 1);

    const payload = {
      name: cv.name,
      desiredPosition: cv.position,
      desiredWorkLocation: cv.location,
      experienceYears: cv.years,
      jlptLevel: cv.jlpt,
      technicalSkills: cv.skills,
      experienceTools: cv.tools,
      learnedTools: cv.tools,
      careerSummary: `${cv.summary} Phù hợp JD ${jv.role} (${pairedJobCode}).`,
      scoutPublicSummary: `${cv.summary} Target: ${jv.roleEn}.`,
      strengths: cv.skills,
      motivation: `Muốn ứng tuyển ${jv.role} tại ${jv.location}. Có overlap kỹ năng: ${cv.skills}.`,
      workExperiences: buildWorkExperiences(cv),
      jobCategoryId,
      email: `scout.test.${String(profileIdx + 1).padStart(2, '0')}@example.test`,
      scoutStatus: 1,
      status: 1,
      collaboratorId: null,
      adminId: null,
    };

    if (dryRun) {
      console.log(`[dry-run] ${cvRow.code} → ${cv.position} cat=${jobCategoryId} ↔ ${pairedJobCode}`);
    } else {
      await cvRow.update(payload);
      console.log(`[align] ${cvRow.code} → ${cv.position} cat=${jobCategoryId} ↔ ${pairedJobCode}`);
    }
    updated += 1;
  }
  return updated;
}

async function main() {
  await sequelize.authenticate();
  const business = await Business.findOne({ where: { email: BUSINESS_EMAIL } });
  if (!business) throw new Error(`Không tìm thấy business ${BUSINESS_EMAIL}`);

  const categories = await loadCategories();
  if (!categories.length) throw new Error('Không có job_categories trong DB');
  console.log(`[align] categories loaded: ${categories.length}`);

  const categoryCache = new Map();
  const jobCount = await alignJobs(business.id, categories, categoryCache);
  const cvCount = await alignCvs(categories, categoryCache);

  console.log(`\n[align] DONE jobs=${jobCount} cvs=${cvCount}${dryRun ? ' (dry-run)' : ''}`);
  console.log('Ghép: TEST_WS_00N ↔ CV-TEST-SCOUT-0N (cùng ngành + keyword JD/CV).');
  if (!dryRun) {
    console.log('Tiếp theo (để AI matching thấy vector mới):');
    console.log('  node backend/scripts/embed-test-jobs-and-cvs.js');
    console.log('  node backend/scripts/check-test-job-cv-ai-matching.js');
  }
}

main()
  .catch((err) => {
    console.error('[align] FAILED:', err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch {
      /* ignore */
    }
  });
