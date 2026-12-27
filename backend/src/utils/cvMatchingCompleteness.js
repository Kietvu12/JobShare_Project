import {
  CV_STATUS_NEW,
  isCvPromotedInactive,
} from '../constants/cvStatus.js';

function hasValue(value) {
  if (value == null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim() !== '';
  return String(value).trim() !== '';
}

function hasCvOriginalFile(cv = {}) {
  if (hasValue(cv.cvOriginalPath) || hasValue(cv.cv_original_path)) return true;
  if (hasValue(cv.curriculumVitae) || hasValue(cv.cvCareerHistoryPath)) return true;
  return false;
}

export function getCvMatchingMissingFields(cv = {}) {
  return [
    { key: 'name', missing: !hasValue(cv.name) },
    { key: 'jobCategory', missing: !hasValue(cv.jobCategoryId ?? cv.job_category_id) },
    { key: 'desiredPosition', missing: !hasValue(cv.desiredPosition ?? cv.desired_position) },
    { key: 'currentSalary', missing: !hasValue(cv.currentIncome ?? cv.currentSalary ?? cv.current_income) },
    { key: 'desiredSalary', missing: !hasValue(cv.desiredIncome ?? cv.desiredSalary ?? cv.desired_income) },
    { key: 'jpLevel', missing: !hasValue(cv.jlptLevel ?? cv.jpLevel ?? cv.jlpt_level) },
    { key: 'experienceYears', missing: !hasValue(cv.experienceYears ?? cv.experience_years) },
    { key: 'residenceStatus', missing: !hasValue(cv.jpResidenceStatus ?? cv.jp_residence_status) },
    { key: 'cvFile', missing: !hasCvOriginalFile(cv) },
  ].filter((item) => item.missing);
}

export function isCvEligibleForVectorSync(cv) {
  if (!cv) return false;
  if (Number(cv.status) !== CV_STATUS_NEW) return false;
  if (cv.isDuplicate === true || cv.isDuplicate === 1 || cv.is_duplicate === 1) return false;
  if (isCvPromotedInactive(cv)) return false;
  return getCvMatchingMissingFields(cv).length === 0;
}
