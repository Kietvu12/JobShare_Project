/**
 * Clone các bảng phụ thuộc của 1 job (để JD chi tiết “dày” như data thật).
 * Không clone: applications, campaigns, pickups, landing pages, marketplace listings.
 */

const META_KEYS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'deletedAt',
  'created_at',
  'updated_at',
  'deleted_at',
]);

export function stripRowMeta(plain) {
  const next = { ...plain };
  for (const key of META_KEYS) delete next[key];
  return next;
}

/** Danh sách model hasMany gắn jobId — thứ tự destroy/create không phụ thuộc FK lẫn nhau. */
export function getJobChildModelSpecs(models) {
  const {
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

  return [
    { key: 'workingLocations', model: WorkingLocation },
    { key: 'workingLocationDetails', model: WorkingLocationDetail },
    { key: 'salaryRanges', model: SalaryRange },
    { key: 'salaryRangeDetails', model: SalaryRangeDetail },
    { key: 'overtimeAllowances', model: OvertimeAllowance },
    { key: 'overtimeAllowanceDetails', model: OvertimeAllowanceDetail },
    { key: 'requirements', model: Requirement },
    { key: 'benefits', model: Benefit },
    { key: 'smokingPolicies', model: SmokingPolicy },
    { key: 'smokingPolicyDetails', model: SmokingPolicyDetail },
    { key: 'workingHours', model: WorkingHour },
    { key: 'workingHourDetails', model: WorkingHourDetail },
    { key: 'jobValues', model: JobValue },
  ];
}

export async function wipeJobChildTables(jobId, { models, transaction }) {
  const specs = getJobChildModelSpecs(models);
  for (const { model } of specs) {
    await model.destroy({ where: { jobId }, force: true, transaction });
  }
}

/**
 * @param {object} [patches]
 * @param {string} [patches.location] — ghi đè working_locations.location (+ En/Jp nhẹ)
 * @param {string} [patches.locationDetail] — prefix/ghi đè working_location_details.content
 * @param {string} [patches.salaryRange] — ghi đè salary_ranges.salaryRange
 * @param {string} [patches.requirementExtra] — thêm 1 requirement must
 * @param {string} [patches.benefitExtra] — thêm 1 benefit
 */
export async function cloneJobChildTables(sourceJobId, targetJobId, { models, transaction, patches = {} }) {
  const specs = getJobChildModelSpecs(models);
  const counts = {};

  for (const { key, model } of specs) {
    const rows = await model.findAll({ where: { jobId: sourceJobId }, transaction });
    counts[key] = rows.length;
    if (!rows.length) continue;

    const payload = rows.map((row, idx) => {
      const plain = stripRowMeta(row.toJSON());
      plain.jobId = targetJobId;

      if (key === 'workingLocations' && patches.location) {
        plain.location = patches.location;
        plain.locationEn = patches.location;
        plain.locationJp = patches.location;
        if (!plain.country) plain.country = 'Japan';
      }

      if (key === 'workingLocationDetails' && patches.locationDetail && idx === 0) {
        const base = plain.content ? `${plain.content}` : '';
        plain.content = `${patches.locationDetail}${base ? `\n${base}` : ''}`;
        if (plain.contentEn) {
          plain.contentEn = `${patches.locationDetail}\n${plain.contentEn}`;
        }
        if (plain.contentJp) {
          plain.contentJp = `${patches.locationDetail}\n${plain.contentJp}`;
        }
      }

      if (key === 'salaryRanges' && patches.salaryRange && idx === 0) {
        plain.salaryRange = patches.salaryRange;
        plain.salaryRangeEn = patches.salaryRange;
        plain.salaryRangeJp = patches.salaryRange;
      }

      return plain;
    });

    await model.bulkCreate(payload, { transaction });
  }

  // Bổ sung requirement/benefit riêng theo variant nếu template không có hoặc muốn nhấn mạnh
  if (patches.requirementExtra && models.Requirement) {
    await models.Requirement.create({
      jobId: targetJobId,
      content: patches.requirementExtra,
      contentEn: patches.requirementExtra,
      contentJp: patches.requirementExtra,
      type: 'must',
      status: 'required',
      typeEn: 'must',
      statusEn: 'required',
      typeJp: 'must',
      statusJp: 'required',
    }, { transaction });
    counts.requirements = (counts.requirements || 0) + 1;
  }

  if (patches.benefitExtra && models.Benefit) {
    await models.Benefit.create({
      jobId: targetJobId,
      content: patches.benefitExtra,
      contentEn: patches.benefitExtra,
      contentJp: patches.benefitExtra,
    }, { transaction });
    counts.benefits = (counts.benefits || 0) + 1;
  }

  // Đảm bảo có ít nhất 1 location / salary nếu template trống
  if (!(counts.workingLocations > 0) && patches.location && models.WorkingLocation) {
    await models.WorkingLocation.create({
      jobId: targetJobId,
      location: patches.location,
      locationEn: patches.location,
      locationJp: patches.location,
      country: 'Japan',
      countryEn: 'Japan',
      countryJp: '日本',
    }, { transaction });
    counts.workingLocations = 1;
  }

  if (!(counts.workingLocationDetails > 0) && patches.location && models.WorkingLocationDetail) {
    await models.WorkingLocationDetail.create({
      jobId: targetJobId,
      content: patches.locationDetail || `Nơi làm việc: ${patches.location}`,
      contentEn: `Work location: ${patches.location}`,
      contentJp: `勤務地: ${patches.location}`,
    }, { transaction });
    counts.workingLocationDetails = 1;
  }

  if (!(counts.salaryRanges > 0) && patches.salaryRange && models.SalaryRange) {
    await models.SalaryRange.create({
      jobId: targetJobId,
      salaryRange: patches.salaryRange,
      salaryRangeEn: patches.salaryRange,
      salaryRangeJp: patches.salaryRange,
      type: 'month',
      typeEn: 'month',
      typeJp: 'month',
    }, { transaction });
    counts.salaryRanges = 1;
  }

  return counts;
}

/** Field mô tả “dày” trên bảng jobs — copy từ template rồi giữ title/code riêng. */
export const JOB_RICH_SCALAR_FIELDS = [
  'instruction', 'instructionEn', 'instructionJp',
  'recruitmentReason', 'recruitmentReasonEn', 'recruitmentReasonJp',
  'bonus', 'bonusEn', 'bonusJp',
  'salaryReview', 'salaryReviewEn', 'salaryReviewJp',
  'holidays', 'holidaysEn', 'holidaysJp',
  'socialInsurance', 'socialInsuranceEn', 'socialInsuranceJp',
  'transportation', 'transportationEn', 'transportationJp',
  'breakTime', 'breakTimeEn', 'breakTimeJp',
  'overtime', 'overtimeEn', 'overtimeJp',
  'contractPeriod', 'contractPeriodEn', 'contractPeriodJp',
  'recruitmentProcess', 'recruitmentProcessEn', 'recruitmentProcessJp',
  'probationPeriod', 'probationPeriodEn', 'probationPeriodJp',
  'probationDetail', 'probationDetailEn', 'probationDetailJp',
  'residenceStatus', 'residenceStatusEn', 'residenceStatusJp',
  'transferAbility', 'transferAbilityEn', 'transferAbilityJp',
  'recruitmentType',
  'salaryCurrency',
  'jobCommissionType',
  'companyId',
];

/**
 * Chọn job mẫu “dày” nhất (nhiều requirement/salary/benefit/location).
 */
export async function findRichJobTemplates({ sequelize, Job, excludeJobCodePrefix, limit = 20 }) {
  const [rows] = await sequelize.query(
    `
    SELECT j.id AS id,
      (SELECT COUNT(*) FROM requirements r WHERE r.job_id = j.id AND r.deleted_at IS NULL) AS req_cnt,
      (SELECT COUNT(*) FROM salary_ranges s WHERE s.job_id = j.id AND s.deleted_at IS NULL) AS sal_cnt,
      (SELECT COUNT(*) FROM benefits b WHERE b.job_id = j.id AND b.deleted_at IS NULL) AS ben_cnt,
      (SELECT COUNT(*) FROM working_locations w WHERE w.job_id = j.id AND w.deleted_at IS NULL) AS loc_cnt,
      (SELECT COUNT(*) FROM working_location_details wd WHERE wd.job_id = j.id AND wd.deleted_at IS NULL) AS locd_cnt,
      (SELECT COUNT(*) FROM job_values jv WHERE jv.job_id = j.id AND jv.deleted_at IS NULL) AS jv_cnt
    FROM jobs j
    WHERE j.deleted_at IS NULL
      AND j.status = 1
      AND (j.job_code IS NULL OR j.job_code NOT LIKE :prefix)
    HAVING (req_cnt + sal_cnt + ben_cnt + loc_cnt + locd_cnt) > 0
    ORDER BY (req_cnt + sal_cnt + ben_cnt + loc_cnt + locd_cnt + jv_cnt) DESC, j.id DESC
    LIMIT :limit
    `,
    {
      replacements: {
        prefix: `${excludeJobCodePrefix || 'TEST_WS_'}%`,
        limit,
      },
    },
  );

  if (!rows.length) {
    const fallback = await Job.findAll({
      where: { status: 1 },
      order: [['updatedAt', 'DESC']],
      limit,
    });
    return fallback;
  }

  const ids = rows.map((r) => Number(r.id));
  const jobs = await Job.findAll({ where: { id: ids } });
  const byId = new Map(jobs.map((j) => [Number(j.id), j]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}
