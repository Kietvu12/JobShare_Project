import {
  formatEducationPeriodJa,
  formatProjectPeriodJa,
  formatWorkExperiencePeriodJa,
} from './cvJapanesePeriod.js';
import { getLocalizedScoutDisplayName } from '../i18n/businessApp/scout.js';
import { getJlptDisplay } from './cvFixedCertDisplay.js';
import { uiText } from './uiText.js';
import { getCurrentUiLocale } from './installApiLanguageHeader';

const PLACEHOLDER_TEXTS = new Set(['system', 'unknown', 'n/a', 'null', 'undefined', 'test']);

export function isPlaceholderCandidateValue(value) {
  if (value == null) return true;
  const text = String(value).trim();
  if (!text || text === '—' || text === '-' || text === '–') return true;
  if (PLACEHOLDER_TEXTS.has(text.toLowerCase())) return true;
  return false;
}

export function isInvalidCandidateDateValue(value) {
  if (!value) return true;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return true;
  const y = d.getFullYear();
  const now = new Date().getFullYear();
  return y < 1900 || y > now + 1;
}

export function sanitizeCandidateDisplayText(value) {
  if (isPlaceholderCandidateValue(value)) return null;
  const text = String(value).trim();
  if (/^system$/i.test(text)) return null;
  return text;
}

export function formatCandidateDetailDate(value, language = getCurrentUiLocale()) {
  if (isInvalidCandidateDateValue(value)) return null;
  try {
    return new Date(value).toLocaleDateString(language === 'ja' ? 'ja-JP' : language === 'en' ? 'en-US' : 'vi-VN');
  } catch {
    return null;
  }
}

export function formatCandidateJlptSummary(candidate) {
  const jlpt = getJlptDisplay(candidate?.jlptLevel);
  const parts = [];
  if (jlpt && /^N[1-5]$/i.test(jlpt)) parts.push(jlpt);
  const jp = candidate?.jpConversationLevel;
  const en = candidate?.enConversationLevel;
  if (jp != null && String(jp).trim() && !/^system$/i.test(String(jp))) {
    parts.push(`JP: ${String(jp).trim()}`);
  }
  if (en != null && String(en).trim() && !/^system$/i.test(String(en))) {
    parts.push(`EN: ${String(en).trim()}`);
  }
  return parts.length ? parts.join(' · ') : null;
}

const RESIDENCE_STATUS_LABELS = {
  '1': '技術・人文知識・国際業務',
  '2': '特定技能',
  '3': '留学',
  '4': '永住者',
  '5': '日本人の配偶者等',
  '6': '定住者',
  '7': '不要',
  '8': '高度専門職',
  '9': '技能',
  '10': '家族滞在',
  '11': '短期滞在',
  '12': '企業内転勤',
  '13': '興行',
  '14': '技能実習',
  '15': '永住者の配偶者等',
};

function toArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [trimmed];
    }
  }
  if (typeof value === 'object') return [value];
  return [];
}

function flattenWorkExperienceList(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return flattenWorkExperienceList(parsed);
    } catch {
      return [];
    }
  }
  if (raw && typeof raw === 'object') {
    const shokumu = Array.isArray(raw.shokumu_job_history) ? raw.shokumu_job_history : [];
    const rirekisho = Array.isArray(raw.rirekisho_work_history) ? raw.rirekisho_work_history : [];
    if (shokumu.length || rirekisho.length) return [...shokumu, ...rirekisho];
  }
  return [];
}

export function normalizeScoutEducations(raw) {
  const list = toArray(raw);
  return list
    .map((edu) => {
      const content = edu?.content || [edu?.school_name, edu?.major].filter(Boolean).join(' - ') || '—';
      const period = formatEducationPeriodJa(edu);
      return { content, period };
    })
    .filter((edu) => edu.content !== '—' || (edu.period && edu.period !== '—'));
}

export function normalizeScoutWorkExperiences(raw) {
  const list = flattenWorkExperienceList(raw);

  return list
    .map((work) => ({
      companyName: work?.company_name || work?.companyName || '—',
      period: formatWorkExperiencePeriodJa(work),
      description: work?.description || work?.department_role || work?.business_purpose || work?.scale_role || '—',
      projects: Array.isArray(work?.projects)
        ? work.projects.map((project) => ({
            name: project?.project_name || project?.name || '—',
            role: project?.role || project?.project_role || '',
            period: formatProjectPeriodJa(project),
            description: project?.description || project?.responsibilities || '',
            tools: Array.isArray(project?.tools) ? project.tools.filter(Boolean).join(', ') : (project?.tools_tech || ''),
          }))
        : [],
    }))
    .filter((work) => work.companyName !== '—' || (work.period && work.period !== '—') || work.description !== '—' || work.projects.length > 0);
}

export function normalizeScoutCertificates(raw) {
  return toArray(raw)
    .map((item) => {
      if (typeof item === 'string') return { name: item };
      return {
        name: item?.name || item?.certificateName || item?.title || '—',
        year: item?.year || item?.issuedYear || null,
      };
    })
    .filter((c) => c.name && c.name !== '—');
}

export function getScoutResidenceStatusLabel(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '—';
  return RESIDENCE_STATUS_LABELS[raw] || raw;
}

export function formatScoutGender(value) {
  const n = Number(value);
  if (n === 1) return uiText('Nam', 'Male', '男性');
  if (n === 2) return uiText('Nữ', 'Female', '女性');
  if (n === 3) return uiText('Khác', 'Other', 'その他');
  return value || '—';
}

export function formatScoutYesNo(value) {
  const n = Number(value);
  if (n === 1) return uiText('Có', 'Yes', 'あり');
  if (n === 0) return uiText('Không', 'No', 'なし');
  return value == null || value === '' ? '—' : String(value);
}

export function formatScoutDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString(uiText('vi-VN', 'en-US', 'ja-JP'));
  } catch {
    return String(value);
  }
}

/**
 * Hiển thị thu nhập Scout theo đơn vị 万円.
 * DB/convention lưu 万円 (vd. 450). Giá trị lớn (≥10_000) coi là yên → quy đổi /10000.
 */
export function formatScoutIncome(value) {
  if (value == null || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return String(value);
  const manYen = n >= 10000 ? n / 10000 : n;
  const formatted = Number.isInteger(manYen)
    ? String(manYen)
    : manYen.toLocaleString('ja-JP', { maximumFractionDigits: 1 });
  return `${formatted}万円`;
}

export const SCOUT_PERFORMANCE_REQUEST_STATUS_LABELS = {
  get pending() { return uiText('Chờ duyệt', 'Pending approval', '承認待ち'); },
  get approved() { return uiText('Đã duyệt', 'Approved', '承認済み'); },
  get rejected() { return uiText('Từ chối', 'Rejected', '却下'); },
  get cancelled() { return uiText('Đã hủy', 'Cancelled', 'キャンセル済み'); },
};

export const SCOUT_PIPELINE_LABELS = {
  new: { get label() { return uiText('Mới', 'New', '新規'); }, color: '#10b981', bg: '#d1fae5' },
  processing: { get label() { return uiText('Đang xử lý', 'Processing', '対応中'); }, color: '#ea580c', bg: '#fed7aa' },
  interview: { get label() { return uiText('Phỏng vấn', 'Interview', '面接'); }, color: '#f59e0b', bg: '#fef3c7' },
  hired: { get label() { return uiText('Đã tuyển', 'Hired', '採用済み'); }, color: '#059669', bg: '#d1fae5' },
  rejected: { get label() { return uiText('Không phù hợp', 'Not a fit', '不適合'); }, color: '#b45309', bg: '#fef3c7' },
  contact: { get label() { return uiText('Liên hệ', 'Contact', '連絡'); }, color: '#4f46e5', bg: '#e0e7ff' },
};

export const SCOUT_UNLOCK_SOURCE_LABELS = {
  scout_credit: { get label() { return uiText('Scout Trực Tiếp', 'Direct Scout', 'ダイレクトスカウト'); }, color: '#3b82f6' },
  scout_performance: { get label() { return uiText('Scout Ủy Thác', 'Entrusted Scout', '委託スカウト'); }, color: '#f59e0b' },
};

export const SCOUT_PERFORMANCE_REQUEST_STATUS_META = {
  pending: { get label() { return uiText('Chờ WS duyệt', 'Waiting for WS approval', 'WSの承認待ち'); }, color: '#d97706', bg: '#fef3c7' },
  approved: { get label() { return uiText('WS đã gửi gợi ý', 'WS sent suggestions', 'WSが提案を送信済み'); }, color: '#059669', bg: '#d1fae5' },
  rejected: { get label() { return uiText('WS từ chối', 'Rejected by WS', 'WSが却下'); }, color: '#dc2626', bg: '#fee2e2' },
  cancelled: { get label() { return uiText('Đã hủy', 'Cancelled', 'キャンセル済み'); }, color: '#64748b', bg: '#f1f5f9' },
};

export const SCOUT_PERFORMANCE_EXPLORE_META = {
  interested: { get label() { return uiText('Đang làm việc với WS', 'Working with WS', 'WSと対応中'); }, color: '#4f46e5', bg: '#e0e7ff' },
  declined: { get label() { return uiText('Không tìm hiểu thêm', 'Not exploring further', 'これ以上の確認なし'); }, color: '#64748b', bg: '#f1f5f9' },
};

export function getScoutPerformanceRequestMeta(status) {
  return SCOUT_PERFORMANCE_REQUEST_STATUS_META[status] || SCOUT_PERFORMANCE_REQUEST_STATUS_META.pending;
}

export function getScoutPerformanceExploreMeta(exploreStatus) {
  if (!exploreStatus) return null;
  return SCOUT_PERFORMANCE_EXPLORE_META[exploreStatus] || null;
}

export function getScoutPipelineMeta(status) {
  return SCOUT_PIPELINE_LABELS[status] || SCOUT_PIPELINE_LABELS.new;
}

export const SCOUT_APPROACH_STATUS_OPTIONS = Object.entries(SCOUT_PIPELINE_LABELS).map(([value, meta]) => ({
  value,
  get label() { return meta.label; },
}));

export function getScoutUnlockSourceMeta(unlockType) {
  return SCOUT_UNLOCK_SOURCE_LABELS[unlockType] || SCOUT_UNLOCK_SOURCE_LABELS.scout_credit;
}

const SCOUT_CONVERSATION_LEVEL_LABELS = {
  1: 'Native',
  2: 'Business',
  get 3() { return uiText('Hội thoại', 'Conversational', '日常会話'); },
};

export function isScoutEmptyDisplayValue(value) {
  if (value == null) return true;
  const text = String(value).trim();
  return !text || text === '—' || text === '-' || text === '–';
}

export function getScoutMatchBadgeClass(score) {
  if (score == null || !Number.isFinite(Number(score))) {
    return 'text-slate-500 bg-slate-100';
  }
  const s = Math.round(Number(score));
  if (s >= 80) return 'text-emerald-800 bg-emerald-100';
  if (s >= 50) return 'text-amber-800 bg-amber-100';
  return 'text-slate-600 bg-slate-100';
}

export function formatScoutExperienceSeniority(years) {
  const n = Number(years);
  if (!Number.isFinite(n) || n <= 0) return '—';
  let level = 'Junior';
  if (n >= 6) level = 'Senior';
  else if (n >= 3) level = 'Mid';
  return uiText(`${level} · ${n} năm`, `${level} · ${n} yrs`, `${level} · ${n}年`);
}

export function formatScoutExperienceYears(years) {
  const n = Number(years);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return uiText(`${n} năm`, `${n} yrs`, `${n}年`);
}

export function formatScoutConversationLevel(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return '';
  return SCOUT_CONVERSATION_LEVEL_LABELS[n] || '';
}

export function formatScoutLanguageSummary(candidate) {
  const parts = [];
  const jlpt = getJlptDisplay(candidate?.jlptLevel);
  if (jlpt) parts.push(jlpt);
  const jpConv = formatScoutConversationLevel(candidate?.jpConversationLevel);
  if (jpConv) parts.push(`JP ${jpConv}`);
  const enConv = formatScoutConversationLevel(candidate?.enConversationLevel);
  if (enConv) parts.push(`EN ${enConv}`);
  return parts.length ? parts.join(' · ') : '—';
}

export function formatScoutDesiredSalary(candidate) {
  const raw = candidate?.desiredIncome;
  if (raw == null || raw === '') return '—';
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return '—';
    if (/万|円|¥|vnd|đ|triệu/i.test(trimmed)) return trimmed;
    const n = Number(trimmed.replace(/[^\d.-]/g, ''));
    if (Number.isFinite(n) && n > 0) return formatScoutIncome(n);
    return trimmed;
  }
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) return formatScoutIncome(n);
  return '—';
}

export function formatScoutListLocation(candidate) {
  return candidate?.currentLocationRegion
    || candidate?.desiredWorkLocation
    || candidate?.desiredLocation
    || '—';
}

const SCOUT_SKILL_TAG_MAX_LEN = 32;

function truncateScoutSkillTag(tag) {
  const text = String(tag).trim();
  if (text.length <= SCOUT_SKILL_TAG_MAX_LEN) return text;
  return `${text.slice(0, SCOUT_SKILL_TAG_MAX_LEN - 1)}…`;
}

function splitScoutSkillString(value) {
  return String(value)
    .split(/[,;|/\n\r、・•·]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getScoutSkillTags(candidate) {
  const raw = candidate?.technicalSkills;
  if (Array.isArray(raw)) {
    return raw.filter(Boolean).map(String).map(truncateScoutSkillTag);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.filter(Boolean).map(String).map(truncateScoutSkillTag);
        }
      } catch {
        // fall through
      }
    }
    const parts = splitScoutSkillString(trimmed);
    if (parts.length === 0) return [];
    if (parts.length === 1) return [truncateScoutSkillTag(parts[0])];
    return parts.map(truncateScoutSkillTag);
  }
  return [];
}

/** Trích kỹ năng 1 dòng cho card danh sách Scout — không dùng PR/CV thô dài. */
export function getScoutListSkillChips(candidate, maxVisible = 5) {
  const all = getScoutSkillTags(candidate);
  if (!all.length) return { visible: [], extra: 0, title: '' };
  const visible = all.slice(0, maxVisible);
  const extra = Math.max(0, all.length - maxVisible);
  return { visible, extra, title: all.join(' · ') };
}

export function resolveCandidateMatchScore(candidate) {
  if (!candidate) return null;
  const raw = candidate.matchScore ?? candidate.match_score ?? candidate.bestMatchScore
    ?? candidate.best_match_score ?? candidate.aiMatchScore ?? candidate.ai_match_score;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.round(n);
}

export function getScoutListSkillExcerpt(candidate, maxLen = 96) {
  const tags = getScoutSkillTags(candidate);
  if (tags.length) {
    const text = tags.slice(0, 4).join(' · ');
    if (text.length <= maxLen) return text;
    return `${text.slice(0, maxLen - 1).trim()}…`;
  }
  const raw = candidate?.technicalSkills;
  if (typeof raw === 'string' && raw.trim()) {
    const first = splitScoutSkillString(raw.trim())[0];
    if (first) {
      return first.length > maxLen ? `${first.slice(0, maxLen - 1).trim()}…` : first;
    }
  }
  return '';
}

export function getScoutDisplayName(candidate, language = getCurrentUiLocale()) {
  return getLocalizedScoutDisplayName(candidate, language);
}

export function getScoutPrSummary(candidate) {
  return candidate?.scoutPublicSummary || candidate?.careerSummary || candidate?.strengths || '';
}

export function formatScoutAgeGender(candidate) {
  const gender = formatScoutGender(candidate?.gender);
  let agePart = '';
  if (candidate?.birthDate) {
    const birth = new Date(candidate.birthDate);
    if (!Number.isNaN(birth.getTime())) {
      const age = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 3600 * 1000));
      if (age > 0) agePart = `${age} tuổi`;
    }
  }
  return [gender !== '—' ? gender : null, agePart].filter(Boolean).join(', ') || '—';
}

export function getScoutApproximateAgeLabel(candidate) {
  if (candidate?.approximateAgeRange) return String(candidate.approximateAgeRange);
  return null;
}

export function getScoutAvailabilityLabel(candidate) {
  const raw = candidate?.nyushaTime || candidate?.desiredStartDate;
  if (raw == null || raw === '') return null;
  return String(raw).trim();
}

export function normalizeScoutWorkExperiencesTier2(raw) {
  const list = toArray(raw);
  return list
    .map((work) => ({
      role: work?.role || work?.department_role || '—',
      companyTypeLabel: work?.companyTypeLabel || work?.business_purpose || work?.scale_role || '—',
      period: work?.period || '—',
      isAnonymized: Boolean(work?.isAnonymized ?? true),
    }))
    .filter((work) => work.role !== '—' || work.period !== '—' || work.companyTypeLabel !== '—');
}

export function isScoutWorkExperienceAnonymized(work) {
  return Boolean(work?.isAnonymized);
}

export function formatScoutJlptSummary(candidate) {
  return formatScoutLanguageSummary(candidate);
}
