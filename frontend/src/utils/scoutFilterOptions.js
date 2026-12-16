import {
  EXPERIENCE_YEARS_OPTIONS,
  JAPANESE_LEVEL_FILTER_OPTIONS,
} from './requirementPresetOptions';
import { candidateMatchesWorkLocationFilter } from './workLocationFilter.js';
import { getCurrentUiLocale } from './installApiLanguageHeader';
import { uiText } from './uiText.js';

export { EXPERIENCE_YEARS_OPTIONS, JAPANESE_LEVEL_FILTER_OPTIONS };

/** Tư cách lưu trú — đồng bộ nhãn hiển thị Scout. */
export const SCOUT_VISA_FILTER_OPTIONS = [
  { value: '3', get label() { return uiText('Visa du học', 'Student visa', '留学'); } },
  { value: '1', get label() { return uiText('Visa kỹ sư / tri thức nhân văn / nghiệp vụ quốc tế', 'Engineer / Specialist in Humanities / International Services', '技術・人文知識・国際業務'); } },
  { value: '2', get label() { return uiText('Visa kỹ năng đặc định', 'Specified Skilled Worker', '特定技能'); } },
  { value: '9', get label() { return uiText('Visa kỹ năng (lao động tay nghề)', 'Skilled labor visa', '技能'); } },
  { value: '8', get label() { return uiText('Visa lao động trình độ cao', 'Highly Skilled Professional', '高度専門職'); } },
  { value: '12', get label() { return uiText('Visa chuyển công tác nội bộ', 'Intra-company Transferee', '企業内転勤'); } },
  { value: '13', get label() { return uiText('Visa biểu diễn / giải trí', 'Entertainer', '興行'); } },
  { value: '14', get label() { return uiText('Visa thực tập sinh kỹ năng', 'Technical Intern Training', '技能実習'); } },
  { value: '10', get label() { return uiText('Visa gia đình (phụ thuộc)', 'Dependent', '家族滞在'); } },
  { value: '5', get label() { return uiText('Visa vợ/chồng người Nhật', 'Spouse or Child of Japanese National', '日本人の配偶者等'); } },
  { value: '15', get label() { return uiText('Visa vợ/chồng của người vĩnh trú', 'Spouse or Child of Permanent Resident', '永住者の配偶者等'); } },
  { value: '6', get label() { return uiText('Visa cư trú dài hạn', 'Long-term Resident', '定住者'); } },
  { value: '4', get label() { return uiText('Visa vĩnh trú', 'Permanent Resident', '永住者'); } },
  { value: '11', get label() { return uiText('Visa ngắn hạn', 'Short-term Stay', '短期滞在'); } },
  { value: '7', get label() { return uiText('Không yêu cầu', 'No requirement', '不問'); } },
];

export function getLocalizedOptionLabel(opt, language = getCurrentUiLocale()) {
  if (!opt) return '';
  if (language === 'en') return opt.en || opt.label || opt.vi;
  if (language === 'ja') return opt.jp || opt.label || opt.vi;
  return opt.vi || opt.label || '';
}

const JLPT_MIN_LEVEL = {
  N1_up: 1,
  N2_up: 2,
  N3_up: 3,
  N4_up: 4,
  N5_up: 5,
};

export function passesJapaneseLevelFilter(jlptLevel, filterValue) {
  if (!filterValue || filterValue === 'none') return true;
  const maxLevel = JLPT_MIN_LEVEL[filterValue];
  if (!maxLevel) return true;
  const level = Number(jlptLevel);
  if (!Number.isFinite(level) || level < 1) return false;
  return level <= maxLevel;
}

export function passesExperienceYearsFilter(experienceYears, filterValue) {
  if (!filterValue || filterValue === 'none') return true;
  const n = Number(experienceYears);
  const exp = Number.isFinite(n) && n >= 0 ? n : 0;
  if (filterValue === 'under1') return exp < 1;
  const minYears = Number(filterValue);
  if (Number.isFinite(minYears)) return exp >= minYears;
  return true;
}

export function passesScoutCandidateFilters(candidate, filters) {
  if (!candidateMatchesWorkLocationFilter(candidate, filters.locations)) return false;
  if (filters.jobCategoryId) {
    const catId = String(candidate.jobCategoryId ?? candidate.jobCategory?.id ?? '');
    if (catId !== String(filters.jobCategoryId)) return false;
  }
  if (!passesExperienceYearsFilter(candidate.experienceYears, filters.experience)) return false;
  if (!passesJapaneseLevelFilter(candidate.jlptLevel, filters.japaneseLevel)) return false;
  if (filters.visa && String(candidate.jpResidenceStatus ?? '') !== filters.visa) return false;
  const income = Number(candidate.desiredIncome);
  if (filters.salaryMin !== '' && filters.salaryMin != null && !Number.isNaN(Number(filters.salaryMin))) {
    if (!Number.isFinite(income) || income < Number(filters.salaryMin)) return false;
  }
  if (filters.salaryMax !== '' && filters.salaryMax != null && !Number.isNaN(Number(filters.salaryMax))) {
    if (!Number.isFinite(income) || income > Number(filters.salaryMax)) return false;
  }
  return true;
}

export function getDefaultScoutFilters() {
  return {
    locations: [],
    jobCategoryId: '',
    jobCategoryLabel: '',
    experience: '',
    japaneseLevel: '',
    visa: '',
    salaryMin: '',
    salaryMax: '',
  };
}

export function hasActiveScoutFilters(filters) {
  if (!filters) return false;
  if (Array.isArray(filters.locations) && filters.locations.length > 0) return true;
  return Object.entries(filters).some(([key, value]) => {
    if (key === 'locations') return false;
    return value !== '' && value != null;
  });
}
