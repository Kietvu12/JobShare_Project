import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import apiService from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { translations } from '../../translations/translations';
import useBusinessUser from '../../hooks/useBusinessUser';
import useFluidPageScale from '../../hooks/useFluidPageScale.js';
import { buildAddJobPatchFromJdBuilder, consumeJdBuilderPrefill } from '../../utils/applyJdBuilderPrefill.js';
import { applyJdFormStatePatch, applyParsedJdToFormState } from '../../utils/applyParsedJdToFormState.js';
import { formatJdDescriptionText } from '../../utils/jdDescriptionFormat.js';
import { parseJdFile } from '../../utils/parseJdFile.js';
import { BUSINESS_SECTOR_OPTIONS } from '../../utils/businessSectorOptions';
import { downloadBlobAsFile } from '../../utils/safeFileDownload.js';
import {
  JOB_SALARY_CURRENCY_OPTIONS,
  jobSalaryCurrencyToJdCode,
  normalizeJobSalaryCurrency,
  getJobCurrencyShortLabel,
  formatFixedAmountWithCurrency,
} from '../../utils/jobSalaryCurrency.js';
import JdTemplate from '../../component/Admin/AddJob/JdTemplate';
import { JOB_HIGHLIGHT_OPTIONS } from '../../utils/jobHighlightOptions';
import { JAPANESE_LEVEL_OPTIONS, EXPERIENCE_YEARS_OPTIONS, DRIVER_LICENSE_OPTIONS } from '../../utils/requirementPresetOptions';
import { JAPAN_REGIONS, JAPAN_PREFECTURES, fetchJapanCitiesByPrefecture, kanaToRomaji } from '../../utils/japanLocationData';
import {
  createAddJobJapanRegionEntry,
  createAddJobJapanPrefectureEntry,
  createAddJobJapanCityEntry,
  createAddJobJapanWardEntry,
  collapseJapanWorkingLocationsForDisplay,
  normalizeJapanWorkingLocations,
  removeJapanWorkingLocationsByMemberJpIds,
  collectJapanPrefectureCodesForCollapse,
  getJapanWorkingLocationJpId,
  isPrefectureFullySelected,
  isRegionFullySelected,
} from '../../utils/japanWorkingLocations';
import {
  getRecruitmentLocationLabel,
  recruitmentLocationLangFromFormTab,
} from '../../utils/recruitmentLocationLabels.js';
import {
  NUMBER_OF_HIRES_OPTION_VALUES,
  normalizeNumberOfHiresStored,
  getNumberOfHiresDisplayLabel,
} from '../../utils/numberOfHiresOptions.js';
import { isPersistableJobValue } from '../../utils/jobCommissionUi';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  MapPin,
  DollarSign,
  Clock,
  FileText,
  Tag,
  Calendar,
  Upload,
  Plus,
  Save,
  X,
  DollarSign as Money,
  Award,
  Users,
  CheckSquare,
  Eye,
  Download,
  Languages,
  Pencil,
  Trash2,
} from 'lucide-react';
import { uiText } from '../../utils/uiText.js';

// Dữ liệu quốc gia và tỉnh/thành phố
const countryProvincesData = {
  'Vietnam': [
    'Hà Nội', 'Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ', 'An Giang', 'Bà Rịa - Vũng Tàu',
    'Bắc Giang', 'Bắc Kạn', 'Bạc Liêu', 'Bắc Ninh', 'Bến Tre', 'Bình Định', 'Bình Dương',
    'Bình Phước', 'Bình Thuận', 'Cà Mau', 'Cao Bằng', 'Đắk Lắk', 'Đắk Nông', 'Điện Biên',
    'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Giang', 'Hà Nam', 'Hà Tĩnh', 'Hải Dương',
    'Hậu Giang', 'Hòa Bình', 'Hưng Yên', 'Khánh Hòa', 'Kiên Giang', 'Kon Tum', 'Lai Châu',
    'Lâm Đồng', 'Lạng Sơn', 'Lào Cai', 'Long An', 'Nam Định', 'Nghệ An', 'Ninh Bình',
    'Ninh Thuận', 'Phú Thọ', 'Phú Yên', 'Quảng Bình', 'Quảng Nam', 'Quảng Ngãi', 'Quảng Ninh',
    'Quảng Trị', 'Sóc Trăng', 'Sơn La', 'Tây Ninh', 'Thái Bình', 'Thái Nguyên', 'Thanh Hóa',
    'Thừa Thiên Huế', 'Tiền Giang', 'Trà Vinh', 'Tuyên Quang', 'Vĩnh Long', 'Vĩnh Phúc', 'Yên Bái'
  ],
  'Japan': [
    'Tokyo', 'Osaka', 'Kyoto', 'Yokohama', 'Nagoya', 'Sapporo', 'Fukuoka', 'Kobe', 'Kawasaki',
    'Saitama', 'Hiroshima', 'Sendai', 'Chiba', 'Kitakyushu', 'Sakai', 'Niigata', 'Hamamatsu',
    'Shizuoka', 'Sagamihara', 'Okayama', 'Kumamoto', 'Kagoshima', 'Utsunomiya', 'Hachioji',
    'Matsuyama', 'Kanazawa', 'Nagano', 'Toyama', 'Gifu', 'Fukushima', 'Mito', 'Akita', 'Aomori',
    'Morioka', 'Yamagata', 'Fukui', 'Tottori', 'Matsue', 'Kofu', 'Maebashi', 'Takamatsu',
    'Tokushima', 'Kochi', 'Miyazaki', 'Naha', 'Okinawa'
  ],
  'Other': [] // Cho phép nhập tùy chỉnh
};

const TAB_LANG_META = {
  vi: { suffix: '', code: 'vi' },
  en: { suffix: 'En', code: 'en' },
  jp: { suffix: 'Jp', code: 'ja' },
};
/** JD parse: description có thể là string, mảng, hoặc { vi, en, ja } với giá trị string hoặc mảng — mỗi ý một dòng. */
function jdDescriptionToText(desc, lang) {
  if (desc == null) return '';
  if (typeof desc === 'string') return formatJdDescriptionText(desc, lang);
  if (Array.isArray(desc)) {
    return formatJdDescriptionText(desc.map((x) => String(x).trim()).filter(Boolean).join('\n'), lang);
  }
  if (typeof desc === 'object') {
    let v;
    if (lang === 'vi') v = desc.vi;
    else if (lang === 'en') v = desc.en;
    else v = desc.ja ?? desc.jp;
    if (Array.isArray(v)) return formatJdDescriptionText(v.map((x) => String(x).trim()).filter(Boolean).join('\n'), lang);
    if (v != null && v !== '') return formatJdDescriptionText(String(v), lang);
    return '';
  }
  return formatJdDescriptionText(String(desc), lang);
}

/** Preset dropdown «Ngày nghỉ»: khớp theo đúng field ngôn ngữ (holidays / holidaysEn / holidaysJp). */
function getHolidaysPresetSelectValue(languageTab, fd) {
  if (languageTab === 'vi') {
    const v = String(fd.holidays ?? '').trim().toLowerCase();
    if (v === 'nghỉ t7, cn' || v === 'nghỉ t7,cn') return 'weekend';
    if (v === 'nghỉ hoàn toàn 2 ngày mỗi tuần') return 'twoDays';
    if (v === 'nghỉ 1–2 ngày mỗi tuần (theo lịch ca)' || v === 'nghỉ 1-2 ngày mỗi tuần (theo lịch ca)') return 'oneToTwoShift';
    if (v === 'nghỉ theo ca') return 'shiftOff';
    if (v === 'làm việc luân phiên / xoay ca' || v === 'làm việc luân phiên/ xoay ca') return 'rotating';
    if (v === 'nghỉ theo lịch công ty') return 'companyCalendar';
    if (v === 'nghỉ theo lịch dự án') return 'projectSchedule';
    return '';
  }
  if (languageTab === 'en') {
    const e = String(fd.holidaysEn ?? '').trim().toLowerCase();
    if (e === 'sat/sun off' || e === 'sat & sun off') return 'weekend';
    if (e === 'two full days off per week' || e === 'two days off per week') return 'twoDays';
    if (e === '1–2 days off per week (shift-based)' || e === '1-2 days off per week (shift-based)') return 'oneToTwoShift';
    if (e === 'shift-based days off' || e === 'days off by shift') return 'shiftOff';
    if (e === 'rotating shifts' || e === 'rotation / shift work') return 'rotating';
    if (e === 'according to company calendar' || e === 'company calendar') return 'companyCalendar';
    if (e === 'according to project schedule' || e === 'project schedule') return 'projectSchedule';
    return '';
  }
  const j = String(fd.holidaysJp ?? '').trim();
  if (j === '土日休み') return 'weekend';
  if (j === '完全週休2日') return 'twoDays';
  if (j === 'シフトにより週休1〜2日') return 'oneToTwoShift';
  if (j === 'シフト休') return 'shiftOff';
  if (j === '交代制／シフト制') return 'rotating';
  if (j === '会社カレンダーによる休日') return 'companyCalendar';
  if (j === 'プロジェクトスケジュールによる休日') return 'projectSchedule';
  return '';
}

/**
 * JD parse: requirements_must / requirements_preferred dạng { vi: [], en: [], ja: [] } — mỗi phần tử một dòng requirement.
 * JdTemplate "Điều kiện ưu tiên" chỉ gom type `education` (không gồm `other`).
 */
function jdLocalizedRequirementRows(obj, reqType, status) {
  if (obj == null) return [];
  if (Array.isArray(obj)) {
    return obj
      .map((t) => {
        if (t == null) return null;
        if (typeof t === 'string' || typeof t === 'number') {
          return { content: String(t), contentEn: '', contentJp: '', type: reqType, status };
        }
        if (typeof t === 'object') {
          return {
            content: String(t.vi ?? t.en ?? '').trim(),
            contentEn: String(t.en ?? '').trim(),
            contentJp: String(t.ja ?? t.jp ?? '').trim(),
            type: reqType,
            status,
          };
        }
        return { content: String(t), contentEn: '', contentJp: '', type: reqType, status };
      })
      .filter((r) => r && (r.content || r.contentEn || r.contentJp));
  }
  if (typeof obj === 'object') {
    const vi = obj.vi;
    const en = obj.en;
    const ja = obj.ja ?? obj.jp;
    const viA = Array.isArray(vi);
    const enA = Array.isArray(en);
    const jaA = Array.isArray(ja);
    if (viA || enA || jaA) {
      const n = Math.max(viA ? vi.length : vi != null && vi !== '' ? 1 : 0, enA ? en.length : en != null && en !== '' ? 1 : 0, jaA ? ja.length : ja != null && ja !== '' ? 1 : 0);
      const rows = [];
      for (let i = 0; i < n; i++) {
        const cVi = viA ? vi[i] : i === 0 ? vi : '';
        const cEn = enA ? en[i] : i === 0 ? en : '';
        const cJa = jaA ? ja[i] : i === 0 ? ja : '';
        rows.push({
          content: cVi != null ? String(cVi).trim() : '',
          contentEn: cEn != null ? String(cEn).trim() : '',
          contentJp: cJa != null ? String(cJa).trim() : '',
          type: reqType,
          status,
        });
      }
      return rows.filter((r) => r.content || r.contentEn || r.contentJp);
    }
    return [
      {
        content: String(vi ?? en ?? '').trim(),
        contentEn: String(en ?? '').trim(),
        contentJp: String(ja ?? '').trim(),
        type: reqType,
        status,
      },
    ].filter((r) => r.content || r.contentEn || r.contentJp);
  }
  return [];
}

/**
 * JD parse: `location` có thể là string, mảng, hoặc { vi: [], en: [], ja: [] } — trả về từng dòng địa điểm.
 */
function jdLocationEntriesFromRaw(locRaw) {
  if (locRaw == null) return [];
  if (Array.isArray(locRaw)) return locRaw;
  if (typeof locRaw === 'string') return [{ vi: locRaw, en: '', ja: '' }];
  if (typeof locRaw === 'object') {
    const vi = locRaw.vi;
    const en = locRaw.en;
    const ja = locRaw.ja ?? locRaw.jp;
    const viA = Array.isArray(vi);
    const enA = Array.isArray(en);
    const jaA = Array.isArray(ja);
    if (viA || enA || jaA) {
      const n = Math.max(
        viA ? vi.length : vi != null && vi !== '' ? 1 : 0,
        enA ? en.length : en != null && en !== '' ? 1 : 0,
        jaA ? ja.length : ja != null && ja !== '' ? 1 : 0
      );
      const rows = [];
      for (let i = 0; i < n; i++) {
        const v = viA ? vi[i] : i === 0 ? vi : '';
        const e = enA ? en[i] : i === 0 ? en : '';
        const j = jaA ? ja[i] : i === 0 ? ja : '';
        rows.push({
          vi: v != null ? String(v).trim() : '',
          en: e != null ? String(e).trim() : '',
          ja: j != null ? String(j).trim() : '',
        });
      }
      return rows.filter((r) => r.vi || r.en || r.ja);
    }
    return [
      {
        vi: vi != null ? String(vi).trim() : '',
        en: en != null ? String(en).trim() : '',
        ja: ja != null ? String(ja).trim() : '',
      },
    ].filter((r) => r.vi || r.en || r.ja);
  }
  return [];
}

/** Format số tiền từ API JD (yearly_salary / monthly_salary). */
function formatJdSalaryAmount(val, currency) {
  if (val == null || val === '') return '';
  const cur = currency || 'JPY';
  const raw = String(val).replace(/,/g, '').trim();
  const n = Number(raw);
  if (Number.isFinite(n)) return `${n.toLocaleString('en-US')} ${cur}`.trim();
  return `${String(val).trim()} ${cur}`.trim();
}

/** `location` có thể là string hoặc object đa ngôn ngữ từ parse/API — chuẩn hóa trước khi .trim / gửi lưu. */
function normalizeWorkingLocationField(loc) {
  if (loc == null || loc === '') return '';
  if (typeof loc === 'string') return loc.trim();
  if (typeof loc === 'object') {
    const s = loc.vi ?? loc.en ?? loc.name ?? loc.ja ?? loc.jp;
    return s != null ? String(s).trim() : '';
  }
  return String(loc).trim();
}

function sanitizeWorkingLocationsForApi(locs, languageTab = 'vi', prefectureTrees = {}) {
  const collapsed = normalizeJapanWorkingLocations(locs, languageTab, prefectureTrees);
  return (collapsed || [])
    .map((wl) => {
      let location = normalizeWorkingLocationField(wl?.location);
      if (!location && wl?.locationJp != null && String(wl.locationJp).trim()) {
        location = String(wl.locationJp).trim();
      }
      const rawHires = wl?.numberOfHires;
      const numberOfHires =
        rawHires != null && String(rawHires).trim() !== ''
          ? normalizeNumberOfHiresStored(rawHires)
          : rawHires;
      const { locationLevel, jpId, searchTerm, parentPrefectureJp, parentPrefectureEn, _collapseMemberJpIds, ...rest } =
        wl || {};
      return { ...rest, location, numberOfHires };
    })
    .filter((wl) => wl.location);
}

function getWorkingLocationsNumberOfHires(locs) {
  const raw =
    (locs || []).find((wl) => wl?.numberOfHires != null && String(wl.numberOfHires).trim() !== '')?.numberOfHires || '';
  return normalizeNumberOfHiresStored(raw);
}

/** Mã job duy nhất khi tạo mới (backend vẫn bắt buộc jobCode). */
function generateNewJobCode() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `WS-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    }
  } catch (_) {
    /* ignore */
  }
  return `WS-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

const AdminAddJobPage = ({ portal = 'admin' } = {}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { jobId } = useParams();
  const { language } = useLanguage();
  const t = translations[language] || translations.vi;
  const isBusinessPortal = portal === 'business';
  const jobsListPath = isBusinessPortal ? '/business/jobs' : '/admin/jobs';
  const jobDetailPath = (id) => (isBusinessPortal ? `/business/jobs/${id}` : `/admin/jobs/${id}`);
  const { hostRef, fluidStyle, isNarrow } = useFluidPageScale();
  const formLayoutGridClass = isNarrow
    ? 'grid grid-cols-1 gap-2 items-stretch min-w-0'
    : 'grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 flex-1 min-h-0 overflow-hidden items-stretch min-w-0';
  const formColumnClass = isNarrow
    ? 'min-h-0 min-w-0'
    : 'min-h-0 min-w-0 h-full overflow-y-auto overscroll-y-contain pr-0.5 lg:pr-1';
  const previewStickyClass = isNarrow
    ? 'flex flex-col min-h-[280px] min-w-0'
    : 'flex flex-col min-h-0 min-w-0 h-full overflow-hidden';
  const previewPanelClass = isNarrow
    ? 'rounded-lg border overflow-hidden flex flex-col flex-1 min-h-0 max-h-[calc(100dvh-8rem)]'
    : 'rounded-lg border overflow-hidden flex flex-col flex-1 min-h-0 h-full';
  const twoColGridClass = isNarrow ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 gap-3';
  const pageRootClass = isNarrow
    ? 'relative space-y-3 min-w-0 max-w-full'
    : 'relative flex flex-col flex-1 min-h-0 overflow-hidden gap-2 min-w-0 max-w-full';
  const hostClass = isNarrow
    ? 'add-job-fluid-host w-full min-w-0 min-h-0 overflow-x-hidden'
    : 'add-job-fluid-host w-full min-w-0 flex flex-col overflow-hidden overflow-x-hidden h-[calc(100svh-4.25rem)] max-h-[calc(100svh-4.25rem)]';
  const stickyBarClass = isNarrow
    ? 'sticky top-0 z-20 -mx-0.5 px-0.5 py-1 bg-gradient-to-b from-slate-100/95 to-slate-100/0 backdrop-blur-[2px] mb-1 shrink-0'
    : 'z-10 -mx-0.5 px-0.5 py-1 bg-white border-b border-gray-100 mb-0 shrink-0';
  const formGapClass = 'grid grid-cols-1 gap-3';
  const sectionCardClass = 'rounded-xl border border-gray-200/90 bg-white p-4 shadow-sm';
  const sectionTitleClass = 'text-sm font-bold mb-3 flex items-center gap-2 pb-2.5 border-b border-gray-100';
  const fieldLabelClass = 'block text-xs font-semibold mb-2';
  const fieldInputClass = 'w-full px-3 py-2 border rounded-lg text-xs';
  const sectionTitleInlineClass = 'text-sm font-bold m-0 flex items-center gap-2 min-w-0';
  const { user: businessUser } = useBusinessUser();
  const [viewTab, setViewTab] = useState('form');

  useEffect(() => {
    if (!isNarrow && viewTab !== 'form') setViewTab('form');
  }, [isNarrow, viewTab]);

  const pickByLanguage = (item, fieldBase = 'name') => {
    if (!item) return '';
    const vi = item[fieldBase] || '';
    const en = item[`${fieldBase}En`] || item[`${fieldBase}_en`] || '';
    const ja = item[`${fieldBase}Jp`] || item[`${fieldBase}_jp`] || '';

    if (language === 'en') return en || vi;
    if (language === 'ja') return ja || vi;
    return vi;
  };

  const sanitizeFilenamePart = (input) => String(input ?? '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim() || 'download';

  const getJdTitleForLang = (lang) => {
    if (lang === 'en') return formData.titleEn || '';
    if (lang === 'jp') return formData.titleJp || '';
    return formData.title || '';
  };

  const buildJdPdfFilename = (lang) => {
    const code = sanitizeFilenamePart(formData.jobCode);
    const title = sanitizeFilenamePart(getJdTitleForLang(lang));
    return `${code}_${title}.pdf`;
  };
  const [formData, setFormData] = useState({
    // Basic Information (required)
    jobCode: '',
    title: '',
    titleEn: '',
    titleJp: '',
    slug: '', // Auto-generate from title
    description: '',
    descriptionEn: '',
    descriptionJp: '',

    // Job category (Loại công việc) - chọn bằng popup
    categoryId: '',
    // Lĩnh vực (business sector key) - danh sách giống block Lĩnh vực kinh doanh
    businessSectorKey: '',
    companyId: '',
    // Location
    interviewLocation: '',
    numberOfHires: '',
    numberOfHiresEn: '',
    numberOfHiresJp: '',
    // Salary & Benefits
    bonus: '',
    bonusEn: '',
    bonusJp: '',
    salaryCurrency: 'JPY',
    salaryReview: '',
    salaryReviewEn: '',
    salaryReviewJp: '',
    socialInsurance: '',
    socialInsuranceEn: '',
    socialInsuranceJp: '',
    transportation: '',
    transportationEn: '',
    transportationJp: '',
    breakTime: '',
    breakTimeEn: '',
    breakTimeJp: '',
    overtime: '',
    overtimeEn: '',
    overtimeJp: '',
    holidays: '',
    holidaysEn: '',
    holidaysJp: '',
    holidayDetails: '',
    holidayDetailsEn: '',
    holidayDetailsJp: '',
    deadline: '',
    // Recruitment Type
    recruitmentType: '',
    residenceStatuses: [],
    residenceStatus: '',
    residenceStatusEn: '',
    residenceStatusJp: '',
    contractPeriod: '',
    contractPeriodEn: '',
    contractPeriodJp: '',
    probationPeriod: '',
    probationPeriodEn: '',
    probationPeriodJp: '',
    probationDetail: '',
    probationDetailEn: '',
    probationDetailJp: '',
    recruitmentProcess: '',
    recruitmentProcessEn: '',
    recruitmentProcessJp: '',
    transferAbility: '',
    transferAbilityEn: '',
    transferAbilityJp: '',
    highlights: '',
    // Commission
    jobCommissionType: 'fixed', // 'fixed' or 'percent'
    // Status
    status: 1, // 0: Draft, 1: Published, 2: Closed, 3: Expired
    isPinned: false,
    isHot: false,
  });
  const formDataRef = useRef(formData);
  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  // Related data arrays
  const [workingLocations, setWorkingLocations] = useState([]);
  const [workingLocationDetails, setWorkingLocationDetails] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState('');
  const [salaryRanges, setSalaryRanges] = useState([
    { salaryRange: '', salaryRangeEn: '', salaryRangeJp: '', type: 'yearly' },   // Thu nhập năm
    { salaryRange: '', salaryRangeEn: '', salaryRangeJp: '', type: 'monthly' },   // Lương tháng
  ]);
  const [salaryRangeDetails, setSalaryRangeDetails] = useState([]);
  const [overtimeAllowances, setOvertimeAllowances] = useState([]);
  const [overtimeAllowanceDetails, setOvertimeAllowanceDetails] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [smokingPolicies, setSmokingPolicies] = useState([]);
  const [smokingPolicyDetails, setSmokingPolicyDetails] = useState([]);
  const [workingHours, setWorkingHours] = useState([]);
  const [workingHourDetails, setWorkingHourDetails] = useState([]);
  /** Các dòng phúc lợi bổ sung (bảng `benefits`: content / content_en / content_jp) */
  const [jobBenefitRows, setJobBenefitRows] = useState([]);
  const [jdFileJp, setJdFileJp] = useState(null);
  /** Khi sửa job: tên file JD gốc đã lưu trên server (input file không load lại được từ DB) */
  const [existingJdOriginalFilename, setExistingJdOriginalFilename] = useState(null);
  const [categories, setCategories] = useState([]);
  const [categoryTree, setCategoryTree] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignIds, setSelectedCampaignIds] = useState([]);
  const [types, setTypes] = useState([]);
  const [valuesByType, setValuesByType] = useState({});
  const [jobValues, setJobValues] = useState([]);
  const [errors, setErrors] = useState({});
  const [validationPopup, setValidationPopup] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAddTypeModal, setShowAddTypeModal] = useState(false);
  const [showAddValueModal, setShowAddValueModal] = useState(false);
  const [showEditTypeModal, setShowEditTypeModal] = useState(false);
  const [showEditValueModal, setShowEditValueModal] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [editingValue, setEditingValue] = useState(null);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeNameEn, setNewTypeNameEn] = useState('');
  const [newTypeNameJp, setNewTypeNameJp] = useState('');
  const [newValueNames, setNewValueNames] = useState(''); // Textarea: mỗi dòng là một Value
  const [newValueNamesEn, setNewValueNamesEn] = useState('');
  const [newValueNamesJp, setNewValueNamesJp] = useState('');
  const [newValueNameEn, setNewValueNameEn] = useState('');
  const [newValueNameJp, setNewValueNameJp] = useState('');
  const [selectedTypeForValue, setSelectedTypeForValue] = useState('');
  const [useComparisonOperator, setUseComparisonOperator] = useState(false);
  const [comparisonOperator, setComparisonOperator] = useState('');
  const [comparisonValue, setComparisonValue] = useState('');
  const [comparisonValueEnd, setComparisonValueEnd] = useState('');
  const [highlightKeys, setHighlightKeys] = useState([]);
  const [showJobTypeModal, setShowJobTypeModal] = useState(false);
  const [isResidenceStatusOpen, setIsResidenceStatusOpen] = useState(false);
  const residenceStatusDropdownRef = useRef(null);
  /** Parent category selected in job type modal (left panel) — right panel shows its children */
  const [selectedJobTypeParentId, setSelectedJobTypeParentId] = useState(null);
  // Recruiting Company state
  const [recruitingCompany, setRecruitingCompany] = useState({
    companyName: '',
    companyNameEn: '',
    companyNameJp: '',
    revenue: '',
    revenueEn: '',
    revenueJp: '',
    numberOfEmployees: '',
    numberOfEmployeesEn: '',
    numberOfEmployeesJp: '',
    headquarters: '',
    headquartersEn: '',
    headquartersJp: '',
    companyIntroduction: '',
    companyIntroductionEn: '',
    companyIntroductionJp: '',
    stockExchangeInfo: '',
    stockExchangeInfoEn: '',
    stockExchangeInfoJp: '',
    investmentCapital: '',
    investmentCapitalEn: '',
    investmentCapitalJp: '',
    establishedDate: '',
    establishedDateEn: '',
    establishedDateJp: '',
    services: [],
    businessSectors: []
  });
  const recruitingCompanyRef = useRef(recruitingCompany);
  useEffect(() => {
    recruitingCompanyRef.current = recruitingCompany;
  }, [recruitingCompany]);

  // Hover states
  const [hoveredBackButton, setHoveredBackButton] = useState(false);
  const [hoveredCancelButton, setHoveredCancelButton] = useState(false);
  const [hoveredSaveButton, setHoveredSaveButton] = useState(false);
  const [parseJdLoading, setParseJdLoading] = useState(false);
  const [parseJdError, setParseJdError] = useState('');
  const [dragOverJdUpload, setDragOverJdUpload] = useState(false);
  /** Tạo mới: bật parse khi upload JD; sửa job: mặc định tắt (tránh gọi parse không chủ ý). */
  const [parseJdEnabled, setParseJdEnabled] = useState(() => !jobId);
  const parseJdAbortRef = useRef(null);
  const jdBuilderPrefillAppliedRef = useRef(false);
  const originalJobRef = useRef(null);
  const prevParseJdEnabledRef = useRef(parseJdEnabled);

  // JD PDF (A4) preview + download (không lưu DB)
  const [jdPdfPreviewUrl, setJdPdfPreviewUrl] = useState(null);
  const [jdPdfLoading, setJdPdfLoading] = useState(false);
  const jdPdfBlobRef = useRef(null);
  const [showJdPreviewModal, setShowJdPreviewModal] = useState(false);
  const [jdPreviewLoading, setJdPreviewLoading] = useState(false);
  const [translatingInputs, setTranslatingInputs] = useState(false);
  /** Sau khi dịch: remount JD template để contentEditable bám đúng formData (tránh DOM cũ). */
  const [jdTemplateSyncKey, setJdTemplateSyncKey] = useState(0);

  useEffect(() => {
    return () => {
      if (jdPdfPreviewUrl) URL.revokeObjectURL(jdPdfPreviewUrl);
    };
  }, [jdPdfPreviewUrl]);
  /** Tab ngôn ngữ form: 'vi' | 'en' | 'jp' — mỗi tab là form nhập riêng cho ngôn ngữ đó; ô chung hiển thị ở cả 3 tab. */
  const [languageTab, setLanguageTab] = useState('vi');
  /** Chọn nhanh điều kiện bắt buộc (mục 11) */
  const [presetJapanese, setPresetJapanese] = useState('');
  const [presetExperience, setPresetExperience] = useState('');
  const [presetDriver, setPresetDriver] = useState('');
  /** Japan 3-level location: region → prefecture → city */
  const [selectedJapanRegion, setSelectedJapanRegion] = useState(null);
  const [selectedJapanPrefecture, setSelectedJapanPrefecture] = useState(null);
  const [japanLocationData, setJapanLocationData] = useState({ flat: [], tree: [] });
  const [japanPrefTreeCache, setJapanPrefTreeCache] = useState({});
  const [japanCitiesLoading, setJapanCitiesLoading] = useState(false);
  /** Popup chọn địa điểm (Việt Nam / Nhật Bản) */
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [bulkJapanAdding, setBulkJapanAdding] = useState(false);
  // Lĩnh vực kinh doanh: select dropdown để thêm nhiều mục
  const [recruitingBusinessSectorKey, setRecruitingBusinessSectorKey] = useState('');

  const getFieldKeyForTab = useCallback((baseField, tabId) => {
    const suffix = TAB_LANG_META[tabId]?.suffix ?? '';
    return `${baseField}${suffix}`;
  }, []);

  const translateJdViaApi = useCallback(async (payload) => apiService.translateJd(payload), []);

  const buildJdTranslationPayload = useCallback(() => {
    const fd = formDataRef.current || {};
    const rc = recruitingCompanyRef.current || {};
    const tab = languageTab;
    const suffix = TAB_LANG_META[tab]?.suffix ?? '';
    const contentLang = TAB_LANG_META[tab]?.code ?? 'vi';
    const trimVal = (v) => (v != null && String(v).trim() !== '' ? v : null);
    const formTab = (base) => trimVal(fd[`${base}${suffix}`]);
    const companyTab = (base) => trimVal(rc[`${base}${suffix}`]);
    const rowContentKey = tab === 'en' ? 'contentEn' : tab === 'jp' ? 'contentJp' : 'content';
    const rowTab = (row) => trimVal(row?.[rowContentKey]);
    const whKey = tab === 'en' ? 'workingHoursEn' : tab === 'jp' ? 'workingHoursJp' : 'workingHours';
    const salaryKey = tab === 'en' ? 'salaryRangeEn' : tab === 'jp' ? 'salaryRangeJp' : 'salaryRange';
    const locKey = tab === 'en' ? 'locationEn' : tab === 'jp' ? 'locationJp' : 'location';

    const salaryYearly = trimVal(salaryRanges.find((sr) => sr.type === 'yearly')?.[salaryKey]);
    const salaryMonthly = trimVal(salaryRanges.find((sr) => sr.type === 'monthly')?.[salaryKey]);

    const sourceRequirementsMust = requirements
      .filter((req) => req.status === 'required')
      .map((req) => rowTab(req))
      .filter(Boolean);
    const sourceRequirementsPreferred = requirements
      .filter((req) => req.status === 'preferred')
      .map((req) => rowTab(req))
      .filter(Boolean);

    const locationDetailTexts = workingLocationDetails.map((row) => rowTab(row)).filter(Boolean);
    const workingHourDetailTexts = workingHourDetails.map((row) => rowTab(row)).filter(Boolean);
    const workingHourTexts = workingHours.map((row) => trimVal(row?.[whKey])).filter(Boolean);
    const overtimeDetailTexts = overtimeAllowanceDetails.map((row) => rowTab(row)).filter(Boolean);
    const salaryDetailTexts = salaryRangeDetails.map((row) => rowTab(row)).filter(Boolean);
    const benefitTexts = jobBenefitRows.map((row) => rowTab(row)).filter(Boolean);

    return {
      job_code: trimVal(fd.jobCode),
      job_title: formTab('title'),
      content_language: contentLang,
      headcount: formTab('numberOfHires'),
      experience_job: null,
      experience_industry: null,
      features: Array.isArray(highlightKeys) ? highlightKeys : [],
      description: formTab('description'),
      requirements_must: sourceRequirementsMust,
      requirements_preferred: sourceRequirementsPreferred,
      salary: {
        currency: jobSalaryCurrencyToJdCode(fd.salaryCurrency),
        monthly: salaryMonthly,
        yearly: salaryYearly,
        salary_details: salaryDetailTexts[0] ?? null,
        bonus_details: formTab('bonus'),
        raise_details: formTab('salaryReview'),
      },
      location: trimVal(
        workingLocations
          .map((wl) => normalizeWorkingLocationField(wl[locKey] || ''))
          .filter(Boolean)
          .join(', '),
      ),
      location_detail: trimVal(locationDetailTexts[0] ?? formTab('locationDetail')),
      working_hours: workingHourTexts,
      working_hour_detail: trimVal(workingHourDetailTexts[0] ?? formTab('workingHourDetail')),
      overtime_details: trimVal(overtimeDetailTexts[0] ?? formTab('overtime')),
      overtime_fee: trimVal(overtimeDetailTexts[0] ?? formTab('overtimeFee') ?? formTab('overtime')),
      probation_detail: formTab('probationDetail'),
      rest_time: formTab('breakTime'),
      benefits: benefitTexts,
      holidays: formTab('holidays'),
      holiday_detail: formTab('holidayDetails'),
      hiring_reason: formTab('recruitmentReason'),
      social_insurance: formTab('socialInsurance'),
      transportation: formTab('transportation'),
      probation: trimVal(formTab('probationPeriod') ?? formTab('probationDetail')),
      recruitment_process: formTab('recruitmentProcess'),
      company: {
        name: companyTab('companyName'),
        listing_status: null,
        industry_class: null,
        revenue: companyTab('revenue'),
        capital: companyTab('investmentCapital'),
        employee_count: companyTab('numberOfEmployees'),
        established_year: companyTab('establishedDate'),
        headquarter: companyTab('headquarters'),
        overview: companyTab('companyIntroduction'),
      },
    };
  }, [
    highlightKeys,
    jobBenefitRows,
    languageTab,
    requirements,
    workingHourDetails,
    workingHours,
    workingLocationDetails,
    workingLocations,
    salaryRanges,
    salaryRangeDetails,
    overtimeAllowanceDetails,
  ]);

  const applyTranslatedJd = useCallback((translated, sourceTab = null) => {
    const pick = (obj, keys) => {
      if (!obj || typeof obj !== 'object') return '';
      for (const key of keys) {
        const val = obj[key];
        if (val != null && String(val).trim() !== '') return val;
      }
      return '';
    };

    const src = {
      vi: translated?.vi || {},
      en: translated?.en || {},
      jp: translated?.jp || translated?.ja || {},
    };
    if (!Object.keys(src.vi).length && !Object.keys(src.en).length && !Object.keys(src.jp).length) {
      throw new Error(uiText('Phản hồi dịch không hợp lệ', 'Invalid translation response', '翻訳レスポンスが無効です'));
    }

    const text = (obj, keys) => String(pick(obj, keys) || '').trim();
    const list = (obj, key) => (Array.isArray(obj?.[key]) ? obj[key] : []);
    const toText = (value) => {
      if (value == null) return '';
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value).trim();
      if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(', ');
      if (typeof value === 'object') {
        return [value.content, value.contentEn, value.contentJp, value.value, value.text, value.label]
          .map((v) => (v == null ? '' : String(v).trim()))
          .find(Boolean) || '';
      }
      return String(value).trim();
    };
    const skipTab = (tab) => sourceTab != null && tab === sourceTab;

    const applyForTab = (tab, obj) => {
      const prevForm = formDataRef.current || {};
      const prefix = tab === 'en' ? 'En' : tab === 'jp' ? 'Jp' : '';
      setFormData((prev) => ({
        ...prev,
        [`title${prefix}`]: text(obj, ['job_title']) || '',
        [`description${prefix}`]: jdDescriptionToText(obj?.description, tab) || '',
        [`instruction${prefix}`]: text(obj, ['instruction']) || '',
        [`recruitmentReason${prefix}`]: text(obj, ['hiring_reason']) || '',
        [`bonus${prefix}`]: text(obj?.salary, ['bonus_details']) || '',
        [`salaryReview${prefix}`]: text(obj?.salary, ['raise_details']) || '',
        [`overtimeFee${prefix}`]: text(obj, ['overtime_fee']) || text(obj, ['overtime_details']) || '',
        [`overtime${prefix}`]: text(obj, ['overtime_details']) || '',
        [`holidays${prefix}`]: text(obj, ['holidays']) || '',
        [`holidayDetails${prefix}`]: text(obj, ['holiday_detail', 'holiday_details', 'holidayDetails', 'holidays_details']) || '',
        [`workingHourDetail${prefix}`]: text(obj, ['working_hour_detail']) || '',
        [`locationDetail${prefix}`]: text(obj, ['location_detail', 'location_details', 'working_location_detail', 'working_location_details']) || '',
        [`salaryDetail${prefix}`]: text(obj?.salary, ['salary_details', 'salaryDetail', 'salary_detail']) || '',
        [`breakTime${prefix}`]: toText(pick(obj, ['rest_time', 'break_time', 'breakTime', 'break_time_detail', 'break_detail'])) || '',
        [`probationDetail${prefix}`]: text(obj, ['probation_detail']) || '',
        [`socialInsurance${prefix}`]: text(obj, ['social_insurance']) || '',
        [`transportation${prefix}`]: text(obj, ['transportation']) || '',
        [`probationPeriod${prefix}`]: text(obj, ['probation']) || '',
        [`recruitmentProcess${prefix}`]: text(obj, ['recruitment_process']) || '',
        [`numberOfHires${prefix}`]: String(text(obj, ['headcount']) || ''),
        businessSectorKey: prev.businessSectorKey,
        categoryId: prev.categoryId,
        recruitmentType: prev.recruitmentType,
        residenceStatus: prevForm.residenceStatus,
        residenceStatuses: prevForm.residenceStatuses,
      }));
    };

    if (!skipTab('vi')) applyForTab('vi', src.vi || {});
    if (!skipTab('en')) applyForTab('en', src.en || {});
    if (!skipTab('jp')) applyForTab('jp', src.jp || src.ja || {});

    setFormData((prev) => ({
      ...prev,
      title: text(src.vi, ['job_title']) || prev.title,
      titleEn: text(src.en, ['job_title']) || prev.titleEn,
      titleJp: text(src.jp, ['job_title']) || prev.titleJp,
      description: jdDescriptionToText(src.vi?.description, 'vi') || prev.description,
      descriptionEn: jdDescriptionToText(src.en?.description, 'en') || prev.descriptionEn,
      descriptionJp: jdDescriptionToText(src.jp?.description, 'jp') || prev.descriptionJp,
    }));

    const mergeContentRows = (key, type, status, prevRows = []) => {
      const viList = list(src.vi, key);
      const enList = list(src.en, key);
      const jpList = list(src.jp, key);
      const max = Math.max(viList.length, enList.length, jpList.length, prevRows.length);
      const rows = [];
      for (let i = 0; i < max; i += 1) {
        const existing = prevRows[i] || {};
        const vi = skipTab('vi')
          ? String(existing.content ?? '').trim()
          : (viList[i] != null ? String(viList[i]).trim() : String(existing.content ?? '').trim());
        const en = skipTab('en')
          ? String(existing.contentEn ?? '').trim()
          : (enList[i] != null ? String(enList[i]).trim() : String(existing.contentEn ?? '').trim());
        const jp = skipTab('jp')
          ? String(existing.contentJp ?? '').trim()
          : (jpList[i] != null ? String(jpList[i]).trim() : String(existing.contentJp ?? '').trim());
        if (!vi && !en && !jp) continue;
        rows.push({
          content: vi,
          contentEn: en,
          contentJp: jp,
          type: existing.type ?? type,
          status: existing.status ?? status,
        });
      }
      return rows;
    };

    setRequirements((prev) => {
      const mustPrev = prev.filter((r) => r.status === 'required');
      const prefPrev = prev.filter((r) => r.status === 'preferred');
      const must = mergeContentRows('requirements_must', 'technique', 'required', mustPrev);
      const pref = mergeContentRows('requirements_preferred', 'education', 'preferred', prefPrev);
      const combined = [...must, ...pref];
      return combined.length ? combined : prev;
    });

    const applyContentDetailRows = (key, setter, mapRow) => {
      setter((prev) => {
        const merged = mergeContentRows(key, 'detail', 'preferred', prev);
        if (!merged.length) return prev;
        return merged.map(mapRow);
      });
    };

    applyContentDetailRows('location_detail', setWorkingLocationDetails, (row, index) => ({
      id: index,
      content: row.content,
      contentEn: row.contentEn,
      contentJp: row.contentJp,
    }));

    const locationDetailFallback = {
      vi: skipTab('vi') ? '' : text(src.vi, ['location_detail', 'location_details', 'working_location_detail', 'working_location_details']),
      en: skipTab('en') ? '' : text(src.en, ['location_detail', 'location_details', 'working_location_detail', 'working_location_details']),
      jp: skipTab('jp') ? '' : text(src.jp, ['location_detail', 'location_details', 'working_location_detail', 'working_location_details']),
    };
    const hasLocationList = list(src.vi, 'location_detail').length || list(src.en, 'location_detail').length || list(src.jp, 'location_detail').length;
    if (!hasLocationList && (locationDetailFallback.vi || locationDetailFallback.en || locationDetailFallback.jp)) {
      setWorkingLocationDetails((prev) => {
        if (prev.length) {
          const row = { ...prev[0] };
          if (locationDetailFallback.vi) row.content = locationDetailFallback.vi;
          if (locationDetailFallback.en) row.contentEn = locationDetailFallback.en;
          if (locationDetailFallback.jp) row.contentJp = locationDetailFallback.jp;
          return [{ ...row, id: row.id ?? 0 }, ...prev.slice(1)];
        }
        return [{
          id: 0,
          content: locationDetailFallback.vi || '',
          contentEn: locationDetailFallback.en || '',
          contentJp: locationDetailFallback.jp || '',
        }];
      });
    }

    applyContentDetailRows('salary_details', setSalaryRangeDetails, (row, index) => ({
      id: index,
      content: row.content,
      contentEn: row.contentEn,
      contentJp: row.contentJp,
    }));

    const salaryDetailFallback = {
      vi: skipTab('vi') ? '' : text(src.vi?.salary, ['salary_details', 'salaryDetail', 'salary_detail']),
      en: skipTab('en') ? '' : text(src.en?.salary, ['salary_details', 'salaryDetail', 'salary_detail']),
      jp: skipTab('jp') ? '' : text(src.jp?.salary, ['salary_details', 'salaryDetail', 'salary_detail']),
    };
    const hasSalaryDetailList = list(src.vi, 'salary_details').length || list(src.en, 'salary_details').length || list(src.jp, 'salary_details').length;
    if (!hasSalaryDetailList && (salaryDetailFallback.vi || salaryDetailFallback.en || salaryDetailFallback.jp)) {
      setSalaryRangeDetails((prev) => {
        if (prev.length) {
          const row = { ...prev[0] };
          if (salaryDetailFallback.vi) row.content = salaryDetailFallback.vi;
          if (salaryDetailFallback.en) row.contentEn = salaryDetailFallback.en;
          if (salaryDetailFallback.jp) row.contentJp = salaryDetailFallback.jp;
          return [{ ...row, id: row.id ?? 0 }, ...prev.slice(1)];
        }
        return [{
          id: 0,
          content: salaryDetailFallback.vi || '',
          contentEn: salaryDetailFallback.en || '',
          contentJp: salaryDetailFallback.jp || '',
        }];
      });
    }

    const salaryYearlyVi = skipTab('vi') ? null : text(src.vi?.salary, ['yearly', 'yearly_salary']);
    const salaryYearlyEn = skipTab('en') ? null : text(src.en?.salary, ['yearly', 'yearly_salary']);
    const salaryYearlyJp = skipTab('jp') ? null : text(src.jp?.salary, ['yearly', 'yearly_salary']);
    const salaryMonthlyVi = skipTab('vi') ? null : text(src.vi?.salary, ['monthly', 'monthly_salary']);
    const salaryMonthlyEn = skipTab('en') ? null : text(src.en?.salary, ['monthly', 'monthly_salary']);
    const salaryMonthlyJp = skipTab('jp') ? null : text(src.jp?.salary, ['monthly', 'monthly_salary']);
    if (salaryYearlyVi || salaryYearlyEn || salaryYearlyJp || salaryMonthlyVi || salaryMonthlyEn || salaryMonthlyJp) {
      setSalaryRanges((prev) => {
        const next = (Array.isArray(prev) ? prev : []).map((sr) => ({ ...sr }));
        const ensureType = (type) => {
          let row = next.find((sr) => sr.type === type);
          if (!row) {
            row = { salaryRange: '', salaryRangeEn: '', salaryRangeJp: '', type };
            next.push(row);
          }
          return row;
        };
        if (salaryYearlyVi || salaryYearlyEn || salaryYearlyJp) {
          const row = ensureType('yearly');
          if (salaryYearlyVi) row.salaryRange = salaryYearlyVi;
          if (salaryYearlyEn) row.salaryRangeEn = salaryYearlyEn;
          if (salaryYearlyJp) row.salaryRangeJp = salaryYearlyJp;
        }
        if (salaryMonthlyVi || salaryMonthlyEn || salaryMonthlyJp) {
          const row = ensureType('monthly');
          if (salaryMonthlyVi) row.salaryRange = salaryMonthlyVi;
          if (salaryMonthlyEn) row.salaryRangeEn = salaryMonthlyEn;
          if (salaryMonthlyJp) row.salaryRangeJp = salaryMonthlyJp;
        }
        return next;
      });
    }

    const mergeWorkingHours = (prevRows = []) => {
      const viList = list(src.vi, 'working_hours');
      const enList = list(src.en, 'working_hours');
      const jpList = list(src.jp, 'working_hours');
      const max = Math.max(viList.length, enList.length, jpList.length, prevRows.length);
      const rows = [];
      for (let i = 0; i < max; i += 1) {
        const existing = prevRows[i] || {};
        const vi = skipTab('vi')
          ? String(existing.workingHours ?? '').trim()
          : (viList[i] != null ? String(viList[i]).trim() : String(existing.workingHours ?? '').trim());
        const en = skipTab('en')
          ? String(existing.workingHoursEn ?? '').trim()
          : (enList[i] != null ? String(enList[i]).trim() : String(existing.workingHoursEn ?? '').trim());
        const jp = skipTab('jp')
          ? String(existing.workingHoursJp ?? '').trim()
          : (jpList[i] != null ? String(jpList[i]).trim() : String(existing.workingHoursJp ?? '').trim());
        if (!vi && !en && !jp) continue;
        rows.push({ workingHours: vi, workingHoursEn: en, workingHoursJp: jp });
      }
      return rows;
    };

    setWorkingHours((prev) => {
      const merged = mergeWorkingHours(prev);
      return merged.length ? merged.map((row, index) => ({ id: index, ...row })) : prev;
    });

    applyContentDetailRows('working_hour_detail', setWorkingHourDetails, (row, index) => ({
      id: index,
      content: row.content,
      contentEn: row.contentEn,
      contentJp: row.contentJp,
    }));

    const workingHourDetailFallback = {
      vi: skipTab('vi') ? '' : text(src.vi, ['working_hour_detail']),
      en: skipTab('en') ? '' : text(src.en, ['working_hour_detail']),
      jp: skipTab('jp') ? '' : text(src.jp, ['working_hour_detail']),
    };
    const hasWorkingHourDetailList = list(src.vi, 'working_hour_detail').length || list(src.en, 'working_hour_detail').length || list(src.jp, 'working_hour_detail').length;
    if (!hasWorkingHourDetailList && (workingHourDetailFallback.vi || workingHourDetailFallback.en || workingHourDetailFallback.jp)) {
      setWorkingHourDetails((prev) => {
        if (prev.length) {
          const row = { ...prev[0] };
          if (workingHourDetailFallback.vi) row.content = workingHourDetailFallback.vi;
          if (workingHourDetailFallback.en) row.contentEn = workingHourDetailFallback.en;
          if (workingHourDetailFallback.jp) row.contentJp = workingHourDetailFallback.jp;
          return [{ ...row, id: row.id ?? 0 }, ...prev.slice(1)];
        }
        return [{
          id: 0,
          content: workingHourDetailFallback.vi || '',
          contentEn: workingHourDetailFallback.en || '',
          contentJp: workingHourDetailFallback.jp || '',
        }];
      });
    }

    applyContentDetailRows('overtime_details', setOvertimeAllowanceDetails, (row, index) => ({
      id: index,
      content: row.content,
      contentEn: row.contentEn,
      contentJp: row.contentJp,
    }));

    const overtimeDetailFallback = {
      vi: skipTab('vi') ? '' : text(src.vi, ['overtime_details', 'overtime_fee', 'overtimeDetails']),
      en: skipTab('en') ? '' : text(src.en, ['overtime_details', 'overtime_fee', 'overtimeDetails']),
      jp: skipTab('jp') ? '' : text(src.jp, ['overtime_details', 'overtime_fee', 'overtimeDetails']),
    };
    const hasOvertimeList = list(src.vi, 'overtime_details').length || list(src.en, 'overtime_details').length || list(src.jp, 'overtime_details').length;
    if (!hasOvertimeList && (overtimeDetailFallback.vi || overtimeDetailFallback.en || overtimeDetailFallback.jp)) {
      setOvertimeAllowanceDetails((prev) => {
        if (prev.length) {
          const row = { ...prev[0] };
          if (overtimeDetailFallback.vi) row.content = overtimeDetailFallback.vi;
          if (overtimeDetailFallback.en) row.contentEn = overtimeDetailFallback.en;
          if (overtimeDetailFallback.jp) row.contentJp = overtimeDetailFallback.jp;
          return [{ ...row, id: row.id ?? 0 }, ...prev.slice(1)];
        }
        return [{
          id: 0,
          content: overtimeDetailFallback.vi || '',
          contentEn: overtimeDetailFallback.en || '',
          contentJp: overtimeDetailFallback.jp || '',
        }];
      });
    }

    setJobBenefitRows((prev) => {
      const merged = mergeContentRows('benefits', 'benefit', 'preferred', prev);
      return merged.length ? merged.map((row, index) => ({ id: index, content: row.content, contentEn: row.contentEn, contentJp: row.contentJp })) : prev;
    });

    const locationVi = skipTab('vi') ? '' : text(src.vi, ['location']);
    const locationEn = skipTab('en') ? '' : text(src.en, ['location']);
    const locationJp = skipTab('jp') ? '' : text(src.jp, ['location']);
    if (locationVi || locationEn || locationJp) {
      setWorkingLocations((prev) => {
        const rows = Array.isArray(prev) && prev.length ? prev.map((row) => ({ ...row })) : [{ country: 'Japan' }];
        rows[0] = {
          ...rows[0],
          location: locationVi || rows[0].location || '',
          locationEn: locationEn || rows[0].locationEn || '',
          locationJp: locationJp || rows[0].locationJp || '',
        };
        return rows;
      });
    }

    setRecruitingCompany((prev) => ({
      ...prev,
      companyName: skipTab('vi') ? prev.companyName : (text(src.vi.company, ['name']) || prev.companyName || ''),
      companyNameEn: skipTab('en') ? prev.companyNameEn : (text(src.en.company, ['name']) || prev.companyNameEn || ''),
      companyNameJp: skipTab('jp') ? prev.companyNameJp : (text(src.jp.company, ['name']) || prev.companyNameJp || ''),
      companyIntroduction: skipTab('vi') ? prev.companyIntroduction : (text(src.vi.company, ['overview']) || prev.companyIntroduction || ''),
      companyIntroductionEn: skipTab('en') ? prev.companyIntroductionEn : (text(src.en.company, ['overview']) || prev.companyIntroductionEn || ''),
      companyIntroductionJp: skipTab('jp') ? prev.companyIntroductionJp : (text(src.jp.company, ['overview']) || prev.companyIntroductionJp || ''),
      headquarters: skipTab('vi') ? prev.headquarters : (text(src.vi.company, ['headquarter']) || prev.headquarters || ''),
      headquartersEn: skipTab('en') ? prev.headquartersEn : (text(src.en.company, ['headquarter']) || prev.headquartersEn || ''),
      headquartersJp: skipTab('jp') ? prev.headquartersJp : (text(src.jp.company, ['headquarter']) || prev.headquartersJp || ''),
      numberOfEmployees: skipTab('vi') ? prev.numberOfEmployees : (text(src.vi.company, ['employee_count']) || prev.numberOfEmployees || ''),
      numberOfEmployeesEn: skipTab('en') ? prev.numberOfEmployeesEn : (text(src.en.company, ['employee_count']) || prev.numberOfEmployeesEn || ''),
      numberOfEmployeesJp: skipTab('jp') ? prev.numberOfEmployeesJp : (text(src.jp.company, ['employee_count']) || prev.numberOfEmployeesJp || ''),
      establishedDate: skipTab('vi') ? prev.establishedDate : (text(src.vi.company, ['established_year']) || prev.establishedDate || ''),
      establishedDateEn: skipTab('en') ? prev.establishedDateEn : (text(src.en.company, ['established_year']) || prev.establishedDateEn || ''),
      establishedDateJp: skipTab('jp') ? prev.establishedDateJp : (text(src.jp.company, ['established_year']) || prev.establishedDateJp || ''),
      investmentCapital: skipTab('vi') ? prev.investmentCapital : (text(src.vi.company, ['capital']) || prev.investmentCapital || ''),
      investmentCapitalEn: skipTab('en') ? prev.investmentCapitalEn : (text(src.en.company, ['capital']) || prev.investmentCapitalEn || ''),
      investmentCapitalJp: skipTab('jp') ? prev.investmentCapitalJp : (text(src.jp.company, ['capital']) || prev.investmentCapitalJp || ''),
      revenue: skipTab('vi') ? prev.revenue : (text(src.vi.company, ['revenue']) || prev.revenue || ''),
      revenueEn: skipTab('en') ? prev.revenueEn : (text(src.en.company, ['revenue']) || prev.revenueEn || ''),
      revenueJp: skipTab('jp') ? prev.revenueJp : (text(src.jp.company, ['revenue']) || prev.revenueJp || ''),
    }));

    setJdTemplateSyncKey((k) => k + 1);
  }, []);

  const handleTranslateCurrentTabInputs = useCallback(async () => {
    try {
      setTranslatingInputs(true);
      const payload = buildJdTranslationPayload();
      const translated = await translateJdViaApi(payload);
      applyTranslatedJd(translated, languageTab);
    } catch (error) {
      console.error('Translate JD inputs error:', error);
      alert(error?.message || uiText('Không dịch được dữ liệu.', 'Could not translate the data.', 'データを翻訳できませんでした。'));
    } finally {
      setTranslatingInputs(false);
    }
  }, [applyTranslatedJd, buildJdTranslationPayload, languageTab, translateJdViaApi]);

  const upsertJapanWorkingLocation = (entry, checked) => {
    if (!entry?.jpId) return;
    setWorkingLocations((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const exists = list.some((wl) => wl.country === 'Japan' && (wl.jpId || `${wl.location}_${wl.country}`) === entry.jpId);
      if (checked) {
        return exists ? list : [...list, entry];
      }
      return list.filter((wl) => !(wl.country === 'Japan' && (wl.jpId || `${wl.location}_${wl.country}`) === entry.jpId));
    });
  };

  const upsertManyJapanWorkingLocations = (entries, checked) => {
    const valid = (entries || []).filter((entry) => entry?.jpId);
    if (!valid.length) return;
    setWorkingLocations((prev) => {
      let next = Array.isArray(prev) ? [...prev] : [];
      valid.forEach((entry) => {
        const exists = next.some((wl) => wl.country === 'Japan' && (wl.jpId || `${wl.location}_${wl.country}`) === entry.jpId);
        if (checked && !exists) next.push(entry);
        if (!checked && exists) {
          next = next.filter((wl) => !(wl.country === 'Japan' && (wl.jpId || `${wl.location}_${wl.country}`) === entry.jpId));
        }
      });
      return next;
    });
  };

  const getCategoryDisplayName = (cat) => {
    if (!cat) return '';
    const vi = (cat.name || '').trim();
    const en = (cat.nameEn || cat.name_en || '').trim();
    const ja = (cat.nameJp || cat.name_jp || '').trim();
    if (language === 'en') return en || vi;
    if (language === 'ja') return ja || vi;
    return vi;
  };

  /** Find a category node in tree by id (searches root and nested children) */
  const findCategoryInTree = (tree, targetId) => {
    if (!tree || !targetId) return null;
    for (const node of tree) {
      if (String(node.id) === String(targetId)) return node;
      if (node.children?.length) {
        const found = findCategoryInTree(node.children, targetId);
        if (found) return found;
      }
    }
    return null;
  };

  const getHighlightLabel = (key) => {
    const opt = JOB_HIGHLIGHT_OPTIONS.find((o) => o.key === key);
    if (!opt) return key;
    if (language === 'en') return opt.en;
    if (language === 'ja') return opt.jp;
    return opt.vi;
  };

  const syncHighlightsToForm = (keysUpdater) => {
    setHighlightKeys((prev) => {
      const next = typeof keysUpdater === 'function' ? keysUpdater(prev) : keysUpdater;
      setFormData((prevForm) => ({
        ...prevForm,
        highlights: next.length ? JSON.stringify(next) : '',
      }));
      return next;
    });
  };

  useEffect(() => {
    loadCategories();
    if (!isBusinessPortal) {
      loadCompanies();
      loadCampaigns();
      loadTypes();
    }
    if (jobId) {
      loadJobData();
    }
  }, [jobId, isBusinessPortal]);

  useEffect(() => {
    if (!isBusinessPortal || jobId || !businessUser) return;
    setRecruitingCompany((prev) => ({
      ...prev,
      companyName: prev.companyName || businessUser.companyName || '',
      companyNameEn: prev.companyNameEn || businessUser.companyNameEn || '',
      companyNameJp: prev.companyNameJp || businessUser.companyNameJp || '',
      headquarters: prev.headquarters || businessUser.address || '',
      headquartersEn: prev.headquartersEn || businessUser.addressEn || '',
      headquartersJp: prev.headquartersJp || businessUser.addressJp || '',
    }));
  }, [isBusinessPortal, businessUser, jobId]);

  useEffect(() => {
    if (!isBusinessPortal || jobId || jdBuilderPrefillAppliedRef.current) return;
    if (!location.state?.fromJdBuilder) return;
    const prefillData = consumeJdBuilderPrefill();
    if (!prefillData) return;

    jdBuilderPrefillAppliedRef.current = true;
    const patch = buildAddJobPatchFromJdBuilder(prefillData);

    if (patch.languageTab) setLanguageTab(patch.languageTab);
    if (patch.formDataPatch && Object.keys(patch.formDataPatch).length) {
      setFormData((prev) => ({ ...prev, ...patch.formDataPatch }));
    }
    if (patch.recruitingCompanyPatch && Object.keys(patch.recruitingCompanyPatch).length) {
      setRecruitingCompany((prev) => ({ ...prev, ...patch.recruitingCompanyPatch }));
    }
    if (patch.requirements?.length) setRequirements(patch.requirements);
    if (patch.workingLocations?.length) setWorkingLocations(patch.workingLocations);
    else if (patch.formDataPatch?.highlights) {
      try {
        const keys = JSON.parse(patch.formDataPatch.highlights);
        if (Array.isArray(keys)) setHighlightKeys(keys);
      } catch {
        /* ignore invalid highlights JSON */
      }
    }
    if (patch.workingLocationDetails?.length) setWorkingLocationDetails(patch.workingLocationDetails);
    if (patch.salaryRangeDetails?.length) setSalaryRangeDetails(patch.salaryRangeDetails);
    if (patch.workingHours?.length) setWorkingHours(patch.workingHours);
    if (patch.workingHourDetails?.length) setWorkingHourDetails(patch.workingHourDetails);
    if (patch.overtimeAllowances?.length) setOvertimeAllowances(patch.overtimeAllowances);
    if (patch.overtimeAllowanceDetails?.length) setOvertimeAllowanceDetails(patch.overtimeAllowanceDetails);
    if (patch.jobBenefitRows?.length) setJobBenefitRows(patch.jobBenefitRows);
    if (patch.salaryRanges?.length) setSalaryRanges(patch.salaryRanges);
    setJdTemplateSyncKey((k) => k + 1);

    navigate(location.pathname, { replace: true, state: {} });
  }, [isBusinessPortal, jobId, location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!jobId) {
      setExistingJdOriginalFilename(null);
    }
  }, [jobId]);

  useEffect(() => {
    if (campaigns.length === 0) return;
    setSelectedCampaignIds(prev => {
      const validIds = prev.filter(id => campaigns.some(c => String(c.id) === String(id)));
      return validIds.length === prev.length ? prev : validIds;
    });
  }, [campaigns]);

  /** Tạo mới: tự điền mã công việc để người dùng không phải nhập. */
  useEffect(() => {
    if (jobId) return;
    setFormData((prev) => {
      if (prev.jobCode && String(prev.jobCode).trim()) return prev;
      return { ...prev, jobCode: generateNewJobCode() };
    });
  }, [jobId]);

  useEffect(() => {
    if (selectedCountry !== 'Japan') {
      setSelectedJapanRegion(null);
      setSelectedJapanPrefecture(null);
      setJapanLocationData({ flat: [], tree: [] });
    }
  }, [selectedCountry]);

  useEffect(() => {
    const handleClickOutsideResidenceStatus = (event) => {
      if (
        residenceStatusDropdownRef.current &&
        !residenceStatusDropdownRef.current.contains(event.target)
      ) {
        setIsResidenceStatusOpen(false);
      }
    };

    const handleEscapeKey = (event) => {
      if (event.key === 'Escape') {
        setIsResidenceStatusOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutsideResidenceStatus);
    document.addEventListener('touchstart', handleClickOutsideResidenceStatus);
    document.addEventListener('keydown', handleEscapeKey);

    return () => {
      document.removeEventListener('mousedown', handleClickOutsideResidenceStatus);
      document.removeEventListener('touchstart', handleClickOutsideResidenceStatus);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, []);

  useEffect(() => {
    if (!selectedJapanPrefecture) {
      setJapanLocationData({ flat: [], tree: [] });
      return;
    }
    let cancelled = false;
    setJapanCitiesLoading(true);
    fetchJapanCitiesByPrefecture(selectedJapanPrefecture)
      .then((result) => {
        if (!cancelled) {
          setJapanLocationData(result);
          setJapanPrefTreeCache((prev) => ({ ...prev, [selectedJapanPrefecture]: result.tree || [] }));
        }
      })
      .catch(() => { if (!cancelled) setJapanLocationData({ flat: [], tree: [] }); })
      .finally(() => { if (!cancelled) setJapanCitiesLoading(false); });
    return () => { cancelled = true; };
  }, [selectedJapanPrefecture]);

  useEffect(() => {
    const prefCodes = collectJapanPrefectureCodesForCollapse(workingLocations);
    if (!prefCodes.length) return undefined;
    let cancelled = false;
    prefCodes.forEach((code) => {
      fetchJapanCitiesByPrefecture(code)
        .then((result) => {
          if (cancelled) return;
          setJapanPrefTreeCache((prev) => {
            if (prev[code]) return prev;
            return { ...prev, [code]: result.tree || [] };
          });
        })
        .catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [workingLocations]);

  useEffect(() => {
    if (!Object.keys(japanPrefTreeCache).length) return;
    setWorkingLocations((prev) => normalizeJapanWorkingLocations(prev, languageTab, japanPrefTreeCache));
  }, [japanPrefTreeCache, languageTab]);

  const displayWorkingLocations = useMemo(
    () => collapseJapanWorkingLocationsForDisplay(workingLocations, languageTab, japanPrefTreeCache),
    [workingLocations, languageTab, japanPrefTreeCache]
  );

  const loadJobData = async () => {
    try {
      setLoading(true);
      const response = isBusinessPortal
        ? await apiService.getBusinessJobById(jobId)
        : await apiService.getAdminJobEditData(jobId);
      if (response.success && response.data?.job) {
        const job = response.data.job;
        const origPath = job.jdOriginalFile || job.jd_original_file;
        const origFilename = job.jdOriginalFilename || job.jd_original_filename;
        const parseResidenceStatuses = (raw) => {
          if (Array.isArray(raw)) return raw.filter(Boolean).map((v) => String(v).trim()).filter(Boolean);
          if (raw == null) return [];
          if (typeof raw === 'string') {
            const text = raw.trim();
            if (!text) return [];
            try {
              const parsed = JSON.parse(text);
              if (Array.isArray(parsed)) return parsed.filter(Boolean).map((v) => String(v).trim()).filter(Boolean);
            } catch (_) {
              // keep fallback below
            }
            return text.startsWith('[') && text.endsWith(']')
              ? text.slice(1, -1).split(',').map((v) => String(v).replace(/^[\s"']+|[\s"']+$/g, '').trim()).filter(Boolean)
              : text.split(',').map((v) => String(v).trim()).filter(Boolean);
          }
          return [];
        };
        const residenceStatusesFromJob = parseResidenceStatuses(
          job.residenceStatuses ?? job.residence_statuses ?? job.residenceStatus ?? job.residence_status ?? ''
        );
        if (origPath && String(origPath).trim()) {
          setExistingJdOriginalFilename(
            origFilename && String(origFilename).trim()
              ? String(origFilename).trim()
              : String(origPath).split(/[/\\]/).pop() || 'jd_original'
          );
        } else {
          setExistingJdOriginalFilename(null);
        }
        setJdFileJp(null);
        originalJobRef.current = job;
        setFormData({
          jobCode: job.jobCode || '',
          title: job.title || '',
          titleEn: job.titleEn || job.title_en || '',
          titleJp: job.titleJp || job.title_jp || '',
          slug: job.slug || generateSlug(job.title || ''),
          description: formatJdDescriptionText(job.description || '', 'vi'),
          descriptionEn: formatJdDescriptionText(job.descriptionEn || job.description_en || '', 'en'),
          descriptionJp: formatJdDescriptionText(job.descriptionJp || job.description_jp || '', 'jp'),
          // Loại công việc (categoryId) vẫn lấy từ jobCategoryId
          categoryId: job.jobCategoryId || job.categoryId || '',
          // Lĩnh vực: ưu tiên lấy từ trường riêng trên job; fallback từ recruitingCompany.businessSectors cho job cũ
          businessSectorKey: (() => {
            if (job.businessSectorKey) return job.businessSectorKey;
            try {
              const sectors = job.recruitingCompany?.businessSectors || [];
              if (!Array.isArray(sectors) || sectors.length === 0) return '';
              const first = sectors[0];
              const nameVi = String(first.sectorName || '').trim();
              const nameEn = String(first.sectorNameEn || first.sector_name_en || '').trim();
              const nameJp = String(first.sectorNameJp || first.sector_name_jp || '').trim();
              const found = BUSINESS_SECTOR_OPTIONS.find(opt =>
                [opt.key, opt.vi, opt.en, opt.ja].some((v) => String(v || '').trim() && [nameVi, nameEn, nameJp].includes(String(v).trim()))
              );
              return found?.key || found?.vi || found?.en || found?.ja || '';
            } catch {
              return '';
            }
          })(),
          companyId: job.companyId || '',
          interviewLocation: job.interviewLocation || '',
          numberOfHires: normalizeNumberOfHiresStored(
            job.numberOfHires ?? job.number_of_hires ?? job.number_of_hires_en ?? job.number_of_hires_jp ?? getWorkingLocationsNumberOfHires(job.workingLocations) ?? ''
          ),
          numberOfHiresEn: normalizeNumberOfHiresStored(job.numberOfHiresEn ?? job.number_of_hires_en ?? getWorkingLocationsNumberOfHires(job.workingLocations) ?? ''),
          numberOfHiresJp: normalizeNumberOfHiresStored(job.numberOfHiresJp ?? job.number_of_hires_jp ?? getWorkingLocationsNumberOfHires(job.workingLocations) ?? ''),
          bonus: job.bonus || '',
          bonusEn: job.bonusEn || job.bonus_en || '',
          bonusJp: job.bonusJp || job.bonus_jp || '',
          salaryCurrency: normalizeJobSalaryCurrency(job.salaryCurrency ?? job.salary_currency),
          salaryReview: job.salaryReview || '',
          salaryReviewEn: job.salaryReviewEn || job.salary_review_en || '',
          salaryReviewJp: job.salaryReviewJp || job.salary_review_jp || '',
          socialInsurance: job.socialInsurance || '',
          socialInsuranceEn: job.socialInsuranceEn || job.social_insurance_en || '',
          socialInsuranceJp: job.socialInsuranceJp || job.social_insurance_jp || '',
          transportation: job.transportation || '',
          transportationEn: job.transportationEn || job.transportation_en || '',
          transportationJp: job.transportationJp || job.transportation_jp || '',
          breakTime: job.breakTime || '',
          breakTimeEn: job.breakTimeEn || job.break_time_en || '',
          breakTimeJp: job.breakTimeJp || job.break_time_jp || '',
          overtime: job.overtime || '',
          overtimeEn: job.overtimeEn || job.overtime_en || '',
          overtimeJp: job.overtimeJp || job.overtime_jp || '',
          holidays: job.holidays || '',
          holidaysEn: job.holidaysEn || job.holidays_en || '',
          holidaysJp: job.holidaysJp || job.holidays_jp || '',
          holidayDetails: job.holidayDetails || job.holiday_details || '',
          holidayDetailsEn: job.holidayDetailsEn || job.holiday_details_en || '',
          holidayDetailsJp: job.holidayDetailsJp || job.holiday_details_jp || '',
          deadline: job.deadline || '',
          recruitmentType: job.recruitmentType || '',
          residenceStatuses: residenceStatusesFromJob,
          residenceStatus: residenceStatusesFromJob.length ? JSON.stringify(residenceStatusesFromJob) : (job.residenceStatus || job.residence_status || ''),
          residenceStatusEn: job.residenceStatusEn || job.residence_status_en || '',
          residenceStatusJp: job.residenceStatusJp || job.residence_status_jp || '',
          contractPeriod: job.contractPeriod || '',
          contractPeriodEn: job.contractPeriodEn || job.contract_period_en || '',
          contractPeriodJp: job.contractPeriodJp || job.contract_period_jp || '',
          probationPeriod: job.probationPeriod || job.probation_period || '',
          probationPeriodEn: job.probationPeriodEn || job.probation_period_en || '',
          probationPeriodJp: job.probationPeriodJp || job.probation_period_jp || '',
          probationDetail: job.probationDetail || job.probation_detail || '',
          probationDetailEn: job.probationDetailEn || job.probation_detail_en || '',
          probationDetailJp: job.probationDetailJp || job.probation_detail_jp || '',
          recruitmentProcess: job.recruitmentProcess || '',
          recruitmentProcessEn: job.recruitmentProcessEn || job.recruitment_process_en || '',
          recruitmentProcessJp: job.recruitmentProcessJp || job.recruitment_process_jp || '',
          transferAbility: job.transferAbility || job.transfer_ability || '',
          transferAbilityEn: job.transferAbilityEn || job.transfer_ability_en || '',
          transferAbilityJp: job.transferAbilityJp || job.transfer_ability_jp || '',
          highlights: job.highlights || '',
          jobCommissionType: job.jobCommissionType || 'fixed',
          status: job.status !== undefined ? job.status : 1,
          isPinned: job.isPinned || false,
          isHot: job.isHot || false,
        });
        // Map điểm nổi bật sang danh sách key (nếu có)
        try {
          let keys = [];
          if (job.highlights) {
            if (Array.isArray(job.highlights)) {
              keys = job.highlights;
            } else if (typeof job.highlights === 'string') {
              if (job.highlights.trim().startsWith('[')) {
                const parsed = JSON.parse(job.highlights);
                if (Array.isArray(parsed)) keys = parsed;
              } else {
                const text = job.highlights;
                keys = JOB_HIGHLIGHT_OPTIONS.filter((opt) =>
                  text.includes(opt.vi) || text.includes(opt.en) || text.includes(opt.jp)
                ).map((opt) => opt.key);
              }
            }
          }
          setHighlightKeys(keys);
          // Đồng bộ lại formData.highlights sang dạng JSON keys để preview đa ngôn ngữ
          if (keys.length) {
            setFormData((prevForm) => ({
              ...prevForm,
              highlights: JSON.stringify(keys),
            }));
          }
        } catch {
          setHighlightKeys([]);
        }
        
        // Load related data
        if (job.workingLocations) {
          setWorkingLocations(job.workingLocations.map((wl) => ({
            location: normalizeWorkingLocationField(wl.location) || '',
            locationJp: wl.locationJp || '',
            country: wl.country || '',
            numberOfHires: normalizeNumberOfHiresStored(wl.numberOfHires ?? ''),
            jpId: wl.jpId,
          })));
        }
        if (job.workingLocationDetails) {
          setWorkingLocationDetails(job.workingLocationDetails.map(wld => ({
            content: wld.content || '',
            contentEn: wld.contentEn || wld.content_en || '',
            contentJp: wld.contentJp || wld.content_jp || ''
          })));
        }
        if (job.salaryRanges) {
          setSalaryRanges(job.salaryRanges.map(sr => ({
            salaryRange: sr.salaryRange || '',
            salaryRangeEn: sr.salaryRangeEn || sr.salary_range_en || '',
            salaryRangeJp: sr.salaryRangeJp || sr.salary_range_jp || '',
            type: sr.type || ''
          })));
        }
        if (job.salaryRangeDetails) {
          setSalaryRangeDetails(job.salaryRangeDetails.map(srd => ({
            content: srd.content || '',
            contentEn: srd.contentEn || srd.content_en || '',
            contentJp: srd.contentJp || srd.content_jp || ''
          })));
        }
        if (job.overtimeAllowances) {
          setOvertimeAllowances(
            job.overtimeAllowances.map((oa) => ({
              overtimeAllowanceRange: oa.overtimeAllowanceRange || '',
              overtimeAllowanceRangeEn: oa.overtimeAllowanceRangeEn || oa.overtime_allowance_range_en || '',
              overtimeAllowanceRangeJp: oa.overtimeAllowanceRangeJp || oa.overtime_allowance_range_jp || '',
            }))
          );
        }
        if (job.overtimeAllowanceDetails) {
          setOvertimeAllowanceDetails(job.overtimeAllowanceDetails.map(oad => ({
            content: oad.content || '',
            contentEn: oad.contentEn || oad.content_en || '',
            contentJp: oad.contentJp || oad.content_jp || ''
          })));
        }
        if (job.requirements) {
          const reqs = job.requirements.map(req => ({
            content: req.content || '',
            contentEn: req.contentEn || req.content_en || '',
            contentJp: req.contentJp || req.content_jp || '',
            type: req.type || '',
            status: req.status || ''
          }));
          setRequirements(reqs);
          const jpOpt = JAPANESE_LEVEL_OPTIONS.find((o) => reqs.some((r) => r.type === 'language' && (r.content === o.vi || r.contentEn === o.en || r.contentJp === o.jp)));
          if (jpOpt) setPresetJapanese(jpOpt.value);
          const expOpt = EXPERIENCE_YEARS_OPTIONS.find((o) => reqs.some((r) => r.type === 'experience' && (r.content === o.vi || r.contentEn === o.en || r.contentJp === o.jp)));
          if (expOpt) setPresetExperience(expOpt.value);
          const drOpt = DRIVER_LICENSE_OPTIONS.find((o) => reqs.some((r) => r.type === 'certification' && (r.content === o.vi || r.contentEn === o.en || r.contentJp === o.jp)));
          if (drOpt) setPresetDriver(drOpt.value);
        }
        if (job.smokingPolicies) {
          setSmokingPolicies(job.smokingPolicies.map(sp => ({
            allow: sp.allow || false
          })));
        }
        if (job.smokingPolicyDetails) {
          setSmokingPolicyDetails(job.smokingPolicyDetails.map(spd => ({
            content: spd.content || '',
            contentEn: spd.contentEn || spd.content_en || '',
            contentJp: spd.contentJp || spd.content_jp || ''
          })));
        }
        if (job.workingHours) {
          setWorkingHours(
            job.workingHours.map((wh) => ({
              workingHours: wh.workingHours || '',
              workingHoursEn: wh.workingHoursEn || wh.working_hours_en || '',
              workingHoursJp: wh.workingHoursJp || wh.working_hours_jp || '',
            }))
          );
        }
        if (job.workingHourDetails) {
          setWorkingHourDetails(job.workingHourDetails.map(whd => ({
            content: whd.content || '',
            contentEn: whd.contentEn || whd.content_en || '',
            contentJp: whd.contentJp || whd.content_jp || ''
          })));
        }
        if (Array.isArray(job.benefits)) {
          setJobBenefitRows(
            job.benefits.map((b, index) => ({
              id: b.id ?? index,
              content: b.content || String(b) || '',
              contentEn: b.contentEn || b.content_en || '',
              contentJp: b.contentJp || b.content_jp || '',
            }))
          );
        } else {
          setJobBenefitRows([]);
        }
        
        // Load job values
        if (job.jobValues && job.jobValues.length > 0) {
          setJobValues(job.jobValues.map(jv => ({
            typeId: jv.typeId || jv.id_typename,
            valueId: jv.valueId || jv.id_value,
            value: jv.value || '',
            isRequired: jv.isRequired || jv.is_required || false,
            viewOnCollaborator: jv.viewOnCollaborator || jv.view_on_collaborator || ''
          })));
          // Load values for each type
          job.jobValues.forEach(jv => {
            const typeId = jv.typeId || jv.id_typename;
            if (typeId) {
              loadValuesForType(typeId);
            }
          });
        }
        
        // Load campaigns
        if (job.jobCampaigns && job.jobCampaigns.length > 0) {
          setSelectedCampaignIds(job.jobCampaigns.map(jc => jc.campaignId || jc.campaign?.id).filter(Boolean));
        }
        
        // Load recruiting company
        if (job.recruitingCompany) {
          const rc = job.recruitingCompany;
          setRecruitingCompany({
            companyName: rc.companyName || '',
            companyNameEn: rc.companyNameEn || rc.company_name_en || '',
            companyNameJp: rc.companyNameJp || rc.company_name_jp || '',
            revenue: rc.revenue || '',
            revenueEn: rc.revenueEn || rc.revenue_en || '',
            revenueJp: rc.revenueJp || rc.revenue_jp || '',
            numberOfEmployees: rc.numberOfEmployees || '',
            numberOfEmployeesEn: rc.numberOfEmployeesEn || rc.number_of_employees_en || '',
            numberOfEmployeesJp: rc.numberOfEmployeesJp || rc.number_of_employees_jp || '',
            headquarters: rc.headquarters || '',
            headquartersEn: rc.headquartersEn || rc.headquarters_en || '',
            headquartersJp: rc.headquartersJp || rc.headquarters_jp || '',
            companyIntroduction: rc.companyIntroduction || '',
            companyIntroductionEn: rc.companyIntroductionEn || rc.company_introduction_en || '',
            companyIntroductionJp: rc.companyIntroductionJp || rc.company_introduction_jp || '',
            stockExchangeInfo: rc.stockExchangeInfo || '',
            stockExchangeInfoEn: rc.stockExchangeInfoEn || rc.stock_exchange_info_en || '',
            stockExchangeInfoJp: rc.stockExchangeInfoJp || rc.stock_exchange_info_jp || '',
            investmentCapital: rc.investmentCapital || '',
            investmentCapitalEn: rc.investmentCapitalEn || rc.investment_capital_en || '',
            investmentCapitalJp: rc.investmentCapitalJp || rc.investment_capital_jp || '',
            establishedDate: rc.establishedDate || '',
            establishedDateEn: rc.establishedDateEn || rc.established_date_en || '',
            establishedDateJp: rc.establishedDateJp || rc.established_date_jp || '',
            services: (rc.services || []).map(s => ({
              serviceName: s.serviceName || s.service_name || '',
              serviceNameEn: s.serviceNameEn || s.service_name_en || '',
              serviceNameJp: s.serviceNameJp || s.service_name_jp || '',
              order: s.order || 0
            })),
            businessSectors: (rc.businessSectors || []).map((bs) => ({
              sectorName: bs.sectorName || '',
              sectorNameEn: bs.sectorNameEn || bs.sector_name_en || '',
              sectorNameJp: bs.sectorNameJp || bs.sector_name_jp || '',
              order: bs.order || 0,
            }))
          });
        }
      }
    } catch (error) {
      console.error('Error loading job data:', error);
      setExistingJdOriginalFilename(null);
      setJdFileJp(null);
      alert(uiText('Lỗi khi tải thông tin công việc', 'Failed to load job information', '求人情報の読み込みに失敗しました'));
    } finally {
      setLoading(false);
    }
  };

  const loadTypes = async () => {
    try {
      const response = await apiService.getAllTypes(true); // includeValues = true
      if (response.success && response.data) {
        setTypes(response.data.types || []);
        // Pre-load values for each type
        const valuesMap = {};
        const types = response.data.types || [];
        
        // Load values for all types to ensure we have all values
        for (const type of types) {
          if (type.values && type.values.length > 0) {
            valuesMap[type.id] = type.values;
          } else {
            // If no values in response, load them separately
            try {
              const valuesResponse = await apiService.getValuesByType(type.id);
              if (valuesResponse.success && valuesResponse.data) {
                valuesMap[type.id] = valuesResponse.data.values || [];
              }
            } catch (err) {
              console.error(`Error loading values for type ${type.id}:`, err);
            }
          }
        }
        setValuesByType(valuesMap);
      }
    } catch (error) {
      console.error('Error loading types:', error);
    }
  };

  const loadValuesForType = async (typeId, forceReload = false) => {
    // Nếu đã load và không force reload thì skip
    if (!forceReload && valuesByType[typeId]) {
      return; // Already loaded
    }
    try {
      const response = await apiService.getValuesByType(typeId);
      if (response.success && response.data) {
        setValuesByType(prev => ({
          ...prev,
          [typeId]: response.data.values || []
        }));
      }
    } catch (error) {
      console.error('Error loading values for type:', error);
    }
  };

  const handleComparisonOperatorChange = (operator) => {
    setComparisonOperator(operator);
    // Clear comparisonValueEnd if not 'between'
    if (operator !== 'between') {
      setComparisonValueEnd('');
    }
  };

  const [cvField, setCvField] = useState('');

  const handleCreateType = async () => {
    if (!newTypeName || !newTypeName.trim()) {
      alert(t.pleaseEnterTypeName);
      return;
    }
    try {
      const typeData = {
        typename: newTypeName.trim(),
        cvField: cvField || null,
        typenameEn: newTypeNameEn?.trim() || null,
        typenameJp: newTypeNameJp?.trim() || null
      };
      const response = await apiService.createType(typeData);
      if (response.success) {
        alert(t.typeCreateSuccess);
        setNewTypeName('');
        setNewTypeNameEn('');
        setNewTypeNameJp('');
        setCvField('');
        setShowAddTypeModal(false);
        await loadTypes();
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi tạo Type', 'An error occurred while creating the Type', 'Typeの作成中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error creating type:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi tạo Type', 'An error occurred while creating the Type', 'Typeの作成中にエラーが発生しました'));
    }
  };

  const handleEditType = async () => {
    if (!editingType || !newTypeName || !newTypeName.trim()) {
      alert(t.pleaseEnterTypeName);
      return;
    }
    try {
      const typeData = {
        typename: newTypeName.trim(),
        cvField: cvField || null,
        typenameEn: newTypeNameEn?.trim() || null,
        typenameJp: newTypeNameJp?.trim() || null
      };
      const response = await apiService.updateType(editingType.id, typeData);
      if (response.success) {
        alert(t.typeUpdateSuccess);
        setNewTypeName('');
        setNewTypeNameEn('');
        setNewTypeNameJp('');
        setCvField('');
        setEditingType(null);
        setShowEditTypeModal(false);
        await loadTypes();
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi cập nhật Type', 'An error occurred while updating the Type', 'Typeの更新中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error updating type:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi cập nhật Type', 'An error occurred while updating the Type', 'Typeの更新中にエラーが発生しました'));
    }
  };

  const handleDeleteType = async (typeId) => {
    if (!window.confirm(t.confirmDeleteType)) {
      return;
    }
    try {
      const response = await apiService.deleteType(typeId);
      if (response.success) {
        alert(t.typeDeleteSuccess);
        const tid = parseInt(typeId, 10);
        setJobValues((prev) => prev.filter((jv) => Number(jv.typeId) !== tid));
        setValuesByType((prev) => {
          const next = { ...prev };
          delete next[tid];
          delete next[String(tid)];
          return next;
        });
        await loadTypes();
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi xóa Type', 'An error occurred while deleting the Type', 'Typeの削除中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error deleting type:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi xóa Type', 'An error occurred while deleting the Type', 'Typeの削除中にエラーが発生しました'));
    }
  };

  const openEditTypeFromCommissionRow = (typeId) => {
    if (!typeId) return;
    const type = types.find((tp) => Number(tp.id) === Number(typeId));
    if (!type) {
      alert(uiText('Không tìm thấy Type.', 'Type not found.', 'Typeが見つかりません。'));
      return;
    }
    setEditingType(type);
    setNewTypeName(type.typename || '');
    setNewTypeNameEn(type.typenameEn || type.typename_en || '');
    setNewTypeNameJp(type.typenameJp || type.typename_jp || '');
    setCvField(type.cvField || type.cv_field || '');
    setShowEditTypeModal(true);
  };

  const openEditValueFromCommissionRow = (jv) => {
    if (!jv.typeId || !jv.valueId) {
      alert(uiText('Vui lòng chọn Type và Value trước khi sửa.', 'Please select a Type and Value before editing.', '編集する前にTypeとValueを選択してください。'));
      return;
    }
    const val = (valuesByType[jv.typeId] || []).find((v) => Number(v.id) === Number(jv.valueId));
    if (!val) {
      alert(uiText('Không tìm thấy Value. Chọn lại Type để tải danh sách.', 'Value not found. Select the Type again to reload the list.', 'Valueが見つかりません。Typeを選択し直してリストを再読み込みしてください。'));
      return;
    }
    setEditingValue({ ...val, id: val.id, typeId: jv.typeId });
    setSelectedTypeForValue(String(jv.typeId));
    setNewValueNames(val.valuename || '');
    setNewValueNameEn(val.valuenameEn || val.valuename_en || '');
    setNewValueNameJp(val.valuenameJp || val.valuename_jp || '');
    setUseComparisonOperator(!!val.comparisonOperator);
    setComparisonOperator(val.comparisonOperator || '');
    setComparisonValue(val.comparisonValue != null && val.comparisonValue !== '' ? String(val.comparisonValue) : '');
    setComparisonValueEnd(val.comparisonValueEnd != null && val.comparisonValueEnd !== '' ? String(val.comparisonValueEnd) : '');
    setShowEditValueModal(true);
  };

  const handleEditValue = async () => {
    if (!editingValue || !newValueNames || !newValueNames.trim()) {
      alert(t.pleaseEnterValueName);
      return;
    }
    
    // Validate comparison operator if enabled
    if (useComparisonOperator) {
      if (!comparisonOperator) {
        alert(uiText('Vui lòng chọn toán tử so sánh', 'Please select a comparison operator', '比較演算子を選択してください'));
        return;
      }
      if (!comparisonValue || !comparisonValue.trim()) {
        alert(uiText('Vui lòng nhập giá trị so sánh', 'Please enter the comparison value', '比較値を入力してください'));
        return;
      }
      if (comparisonOperator === 'between' && (!comparisonValueEnd || !comparisonValueEnd.trim())) {
        alert(uiText('Vui lòng nhập giá trị kết thúc cho "between"', 'Please enter the end value for "between"', '「between」の終了値を入力してください'));
        return;
      }
    }
    
    try {
      const valueData = {
        valuename: newValueNames.trim(),
        comparisonOperator: useComparisonOperator ? comparisonOperator : null,
        comparisonValue: useComparisonOperator ? comparisonValue.trim() : null,
        comparisonValueEnd: (useComparisonOperator && comparisonOperator === 'between') ? comparisonValueEnd.trim() : null,
        valuenameEn: newValueNameEn?.trim() || null,
        valuenameJp: newValueNameJp?.trim() || null
      };
      
      const response = await apiService.updateValue(editingValue.id, valueData);
      if (response.success) {
        alert(t.valueUpdateSuccess);
        await loadValuesForType(editingValue.typeId, true);
        setNewValueNames('');
        setNewValueNameEn('');
        setNewValueNameJp('');
        setEditingValue(null);
        setUseComparisonOperator(false);
        setComparisonOperator('');
        setComparisonValue('');
        setComparisonValueEnd('');
        setShowEditValueModal(false);
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi cập nhật Value', 'An error occurred while updating the Value', 'Valueの更新中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error updating value:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi cập nhật Value', 'An error occurred while updating the Value', 'Valueの更新中にエラーが発生しました'));
    }
  };

  const handleDeleteValue = async (valueId, typeId) => {
    if (!window.confirm(t.confirmDeleteValue)) {
      return;
    }
    try {
      const response = await apiService.deleteValue(valueId);
      if (response.success) {
        alert(t.valueDeleteSuccess);
        const vid = parseInt(valueId, 10);
        const tid = parseInt(typeId, 10);
        setJobValues((prev) => prev.filter((jv) => Number(jv.valueId) !== vid));
        setValuesByType((prev) => {
          const current = prev[tid] ?? prev[typeId] ?? [];
          return {
            ...prev,
            [tid]: current.filter((v) => Number(v.id) !== vid),
          };
        });
        await loadValuesForType(tid, true);
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi xóa Value', 'An error occurred while deleting the Value', 'Valueの削除中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error deleting value:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi xóa Value', 'An error occurred while deleting the Value', 'Valueの削除中にエラーが発生しました'));
    }
  };

  const handleCreateValue = async () => {
    if (!newValueNames || !newValueNames.trim()) {
      alert(t.pleaseEnterValueName);
      return;
    }
    if (!selectedTypeForValue) {
      alert(t.pleaseSelectType);
      return;
    }
    
    if (useComparisonOperator) {
      if (!comparisonOperator) {
        alert(t.selectOperator || 'Vui lòng chọn toán tử so sánh');
        return;
      }
      if (!comparisonValue || !comparisonValue.trim()) {
        alert(t.comparisonValueLabel + ' ' + (t.pleaseEnterValueName || ''));
        return;
      }
      if (comparisonOperator === 'between' && (!comparisonValueEnd || !comparisonValueEnd.trim())) {
        alert(t.comparisonValueEndLabel + ' ' + (t.pleaseEnterValueName || ''));
        return;
      }
      if (newValueNames.split('\n').filter(v => v.trim().length > 0).length > 1) {
        alert(t.valueNameSingleHint);
        return;
      }
    }
    
    try {
      const typeId = parseInt(selectedTypeForValue);
      const linesEn = (newValueNamesEn || '').split('\n').map(v => v.trim());
      const linesJp = (newValueNamesJp || '').split('\n').map(v => v.trim());
      
      if (useComparisonOperator) {
        const valuename = newValueNames.trim();
        try {
          const valueData = {
            typeId,
            valuename,
            comparisonOperator,
            comparisonValue: comparisonValue.trim(),
            comparisonValueEnd: comparisonOperator === 'between' ? comparisonValueEnd.trim() : null,
            valuenameEn: (newValueNamesEn || '').trim() || null,
            valuenameJp: (newValueNamesJp || '').trim() || null
          };
          const response = await apiService.createValue(valueData);
          if (response.success) {
            alert(t.valueCreateSuccess);
            await loadValuesForType(typeId, true);
            setNewValueNames('');
            setNewValueNamesEn('');
            setNewValueNamesJp('');
            setSelectedTypeForValue('');
            setUseComparisonOperator(false);
            setComparisonOperator('');
            setComparisonValue('');
            setComparisonValueEnd('');
            setShowAddValueModal(false);
          } else {
            alert(response.message || uiText('Có lỗi xảy ra khi tạo Value', 'An error occurred while creating the Value', 'Valueの作成中にエラーが発生しました'));
          }
        } catch (error) {
          console.error('Error creating value:', error);
          alert(error.message || uiText('Có lỗi xảy ra khi tạo Value', 'An error occurred while creating the Value', 'Valueの作成中にエラーが発生しました'));
        }
      } else {
        const valueNames = newValueNames
          .split('\n')
          .map(v => v.trim())
          .filter(v => v.length > 0);
        
        if (valueNames.length === 0) {
          alert(t.enterAtLeastOneValue);
          return;
        }

        const createdValues = [];
        const errors = [];
        
        for (let i = 0; i < valueNames.length; i++) {
          const valuename = valueNames[i];
          const valuenameEn = linesEn[i] || null;
          const valuenameJp = linesJp[i] || null;
          try {
            const response = await apiService.createValue({ 
              typeId,
              valuename,
              valuenameEn: valuenameEn || null,
              valuenameJp: valuenameJp || null
            });
            if (response.success) {
              createdValues.push(response.data.value);
            } else {
              errors.push(`${valuename}: ${response.message || uiText('Lỗi không xác định', 'Unknown error', '不明なエラー')}`);
            }
          } catch (error) {
            errors.push(`${valuename}: ${error.message || uiText('Lỗi không xác định', 'Unknown error', '不明なエラー')}`);
          }
        }

        if (createdValues.length > 0) {
          alert((t.createdValuesCount || 'Đã tạo thành công {count}/{total} Value!').replace('{count}', createdValues.length).replace('{total}', valueNames.length));
          // Reload values for the selected type
          await loadValuesForType(typeId, true);
          // Update valuesByType state immediately
          setValuesByType(prev => ({
            ...prev,
            [typeId]: [...(prev[typeId] || []), ...createdValues]
          }));
        }
        
        if (errors.length > 0) {
          alert(uiText(`Có lỗi khi tạo một số Value:\n${errors.join('\n')}`, `An error occurred while creating some Values:\n${errors.join('\n')}`, `一部のValueの作成中にエラーが発生しました:\n${errors.join('\n')}`));
        }

        if (createdValues.length > 0) {
          setNewValueNames('');
          setNewValueNamesEn('');
          setNewValueNamesJp('');
          setSelectedTypeForValue('');
          setShowAddValueModal(false);
        }
      }
    } catch (error) {
      console.error('Error creating values:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi tạo Value', 'An error occurred while creating the Value', 'Valueの作成中にエラーが発生しました'));
    }
  };

  const loadCategories = async () => {
    try {
      const treeResponse = isBusinessPortal
        ? await apiService.getCTVJobCategoryTree()
        : await apiService.getJobCategoryTree({ status: 1 });
      if (treeResponse?.success && treeResponse?.data?.tree?.length > 0) {
        const tree = treeResponse.data.tree;
        const flattenCategories = (cats) => {
          const result = [];
          const seenIds = new Set();
          const visit = (list) => {
            (list || []).forEach(cat => {
              if (cat && !seenIds.has(cat.id)) {
                seenIds.add(cat.id);
                result.push(cat);
              }
              if (cat?.children?.length) visit(cat.children);
            });
          };
          visit(cats);
          return result;
        };
        setCategoryTree(tree);
        setCategories(flattenCategories(tree));
        return;
      }
    } catch (treeError) {
      console.log('Tree API not available, falling back to flat list:', treeError?.message);
    }
    // Fallback: danh sách phẳng + build lại cây (giống AgentJobsPageSession1)
    try {
      const response = isBusinessPortal
        ? await apiService.getCTVJobCategories({ status: 1, limit: 500 })
        : await apiService.getJobCategories({ status: 1, limit: 500 });
      if (response.success && response.data?.categories?.length > 0) {
        const allCategories = (response.data.categories || []).map(cat => ({
          ...cat,
          id: String(cat.id),
          parentId: cat.parentId ? String(cat.parentId) : null
        }));
        const buildTree = (list) => {
          const map = {};
          list.forEach(cat => { map[cat.id] = { ...cat, children: [] }; });
          const roots = [];
          list.forEach(cat => {
            const node = map[cat.id];
            if (cat.parentId && map[cat.parentId]) {
              map[cat.parentId].children.push(node);
            } else {
              roots.push(node);
            }
          });
          roots.forEach(r => r.children.sort((a, b) => (a.order || 0) - (b.order || 0)));
          return roots;
        };
        const tree = buildTree(allCategories);
        setCategoryTree(tree);
        setCategories(allCategories);
      }
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const loadCompanies = async () => {
    try {
      const response = await apiService.getCompanies({ limit: 100 });
      if (response.success && response.data) {
        setCompanies(response.data.companies || []);
      }
    } catch (error) {
      console.error('Error loading companies:', error);
    }
  };

  const loadCampaigns = async () => {
    try {
      const response = await apiService.getAdminCampaigns({ limit: 1000, status: 1 });
      if (response.success && response.data) {
        setCampaigns(response.data.campaigns || []);
      }
    } catch (error) {
      console.error('Error loading campaigns:', error);
    }
  };

  // Generate slug from title
  const generateSlug = (title) => {
    return title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const newData = {
        ...prev,
        [name]: type === 'checkbox' ? checked : (type === 'number' ? (value === '' ? '' : Number(value)) : value)
      };
      
      // Auto-generate slug from title
      if (name === 'title' && value) {
        newData.slug = generateSlug(value);
      }
      return newData;
    });

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const parseJdFileAndApplyForm = async (file) => {
    if (!file || (file.size !== undefined && file.size <= 0)) return;
    parseJdAbortRef.current?.abort();
    const ac = new AbortController();
    parseJdAbortRef.current = ac;
    setParseJdLoading(true);
    setParseJdError('');
    try {
      const j = await parseJdFile(file, ac.signal);
      const patch = applyParsedJdToFormState(j, {
        prevFormData: formDataRef.current,
        prevRecruitingCompany: recruitingCompanyRef.current,
        prevWorkingLocations: workingLocations,
        prevHighlightKeys: highlightKeys,
      });
      applyJdFormStatePatch(
        {
          setLanguageTab,
          setFormData,
          setRecruitingCompany,
          setWorkingLocations,
          setWorkingLocationDetails,
          setSalaryRanges,
          setSalaryRangeDetails,
          setRequirements,
          setWorkingHours,
          setWorkingHourDetails,
          setOvertimeAllowances,
          setOvertimeAllowanceDetails,
          setJobBenefitRows,
          setHighlightKeys,
          setJdTemplateSyncKey,
        },
        patch,
      );
      const rawLang = String(j.content_language || '').toLowerCase();
      const sourceTab = rawLang === 'ja' || rawLang === 'jp' ? 'jp' : rawLang === 'en' ? 'en' : 'vi';
      setTranslatingInputs(true);
      try {
        const translated = await translateJdViaApi(j);
        applyTranslatedJd(translated, sourceTab);
        setLanguageTab('vi');
      } catch (translateErr) {
        setParseJdError(translateErr?.message || uiText('Parse xong nhưng dịch JD thất bại', 'Parsed, but JD translation failed', '解析後の翻訳に失敗しました'));
      } finally {
        setTranslatingInputs(false);
      }
    } catch (err) {
      const aborted =
        err?.name === 'AbortError' ||
        ac.signal.aborted ||
        (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError');
      if (!aborted) {
        setParseJdError(err?.message || uiText('Parse JD thất bại', 'Failed to parse JD', 'JDの解析に失敗しました'));
      } else {
        setParseJdError('');
      }
    } finally {
      if (parseJdAbortRef.current === ac) {
        parseJdAbortRef.current = null;
        setParseJdLoading(false);
      }
    }
  };

  useEffect(() => {
    const wasEnabled = prevParseJdEnabledRef.current;
    prevParseJdEnabledRef.current = parseJdEnabled;
    if (parseJdEnabled && jdFileJp && !wasEnabled) {
      void parseJdFileAndApplyForm(jdFileJp);
    }
    // Chỉ parse khi vừa bật toggle (tránh gọi trùng khi upload lúc đã bật Parse).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parseJdEnabled, jdFileJp]);

  /** File JD gốc (lưu DB jd_original_file khi Lưu/Cập nhật). Nếu Parse JD bật → gọi API parse khi chọn file trong ô Import JD. */
  const handleJdFileJpChange = async (e) => {
    const input = e.target;
    const file = input?.files?.[0];
    if (!file || (file.size !== undefined && file.size <= 0)) {
      if (input) input.value = '';
      return;
    }
    setJdFileJp(file);
    if (parseJdEnabled) {
      await parseJdFileAndApplyForm(file);
    }
    if (input) input.value = '';
  };
  const handleJdFileJpDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverJdUpload(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file || (file.size !== undefined && file.size <= 0)) return;
    setJdFileJp(file);
    if (parseJdEnabled) {
      await parseJdFileAndApplyForm(file);
    }
  };

  const handleCompanyChange = (e) => {
    const companyId = e.target.value;

    setFormData((prev) => ({
      ...prev,
      companyId: companyId || ''
    }));
  };


  const validateForm = () => {
    const newErrors = {};

    if (jobId && (!formData.jobCode || !String(formData.jobCode).trim())) {
      newErrors.jobCode = t.jobCodeRequired || uiText('Mã việc làm là bắt buộc', 'Job code is required', '求人コードは必須です');
    }

    if (!formData.title || !String(formData.title).trim()) {
      newErrors.title = t.jobTitleRequired || uiText('Tiêu đề công việc là bắt buộc', 'Job title is required', '求人タイトルは必須です');
    }
    if (!formData.titleEn || !String(formData.titleEn).trim()) {
      newErrors.titleEn = t.jobTitleRequiredEn || uiText('Tiêu đề việc làm (EN) là bắt buộc', 'Job title (EN) is required', '求人タイトル（EN）は必須です');
    }
    if (!formData.titleJp || !String(formData.titleJp).trim()) {
      newErrors.titleJp = t.jobTitleRequiredJp || uiText('Tiêu đề việc làm (JP) là bắt buộc', 'Job title (JP) is required', '求人タイトル（JP）は必須です');
    }

    if (!formData.slug || !String(formData.slug).trim()) {
      newErrors.slug = t.slugRequired || uiText('Slug là bắt buộc', 'Slug is required', 'スラッグは必須です');
    }

    if (!formData.categoryId) {
      newErrors.categoryId = t.jobCategoryRequired || uiText('Danh mục là bắt buộc', 'Category is required', 'カテゴリは必須です');
    }

    // Job Values: nếu typeId = 2 thì phải chọn valueId
    const invalidJobValues = jobValues.filter(jv => jv.typeId === 2 && !jv.valueId);
    if (invalidJobValues.length > 0) {
      newErrors.jobValues = uiText('Vui lòng chọn Value cho các Type có ID = 2', 'Please select a Value for Types with ID = 2', 'ID = 2のTypeにはValueを選択してください');
    }
    for (const jv of jobValues) {
      if (jv.value && !(Number(jv.typeId) === 7 && Number(jv.valueId) === 34)) {
        const valueNum = parseFloat(jv.value);
        if (isNaN(valueNum) || valueNum < 0) {
          newErrors.jobValues = uiText('Giá trị trong Job Values phải là số dương', 'Values in Job Values must be positive numbers', 'Job Valuesの値は正の数である必要があります');
          break;
        }
        if (formData.jobCommissionType === 'percent' && valueNum > 100) {
          newErrors.jobValues = uiText('Phần trăm không được vượt quá 100%', 'Percentage must not exceed 100%', 'パーセントは100%を超えられません');
          break;
        }
      }
    }

    setErrors(newErrors);
    const firstErrorMessage = Object.values(newErrors).find(Boolean) || '';
    if (firstErrorMessage) setValidationPopup(firstErrorMessage);
    return Object.keys(newErrors).length === 0;
  };

  const buildPreviewJdPayload = () => {
    const previewJobCode =
      String(formData.jobCode || '').trim() || (!jobId ? generateNewJobCode() : '');
    const recruitingCompanySnapshot = recruitingCompanyRef.current;
    return {
      lang: languageTab,
      jobCode: previewJobCode,
      jobCategoryId: parseInt(formData.categoryId),
      businessSectorKey: formData.businessSectorKey || null,
      title: formData.title,
      titleEn: formData.titleEn || null,
      titleJp: formData.titleJp || null,
      slug: formData.slug || generateSlug(formData.title),
      description: formData.description || null,
      descriptionEn: formData.descriptionEn || null,
      descriptionJp: formData.descriptionJp || null,
      instruction: null,
      instructionEn: null,
      instructionJp: null,
      bonus: formData.bonus || null,
      bonusEn: formData.bonusEn || null,
      bonusJp: formData.bonusJp || null,
      salaryCurrency: normalizeJobSalaryCurrency(formData.salaryCurrency),
      salaryReview: formData.salaryReview || null,
      salaryReviewEn: formData.salaryReviewEn || null,
      salaryReviewJp: formData.salaryReviewJp || null,
      holidays: formData.holidays || null,
      holidaysEn: formData.holidaysEn || null,
      holidaysJp: formData.holidaysJp || null,
      holidayDetails: formData.holidayDetails || null,
      holidayDetailsEn: formData.holidayDetailsEn || null,
      holidayDetailsJp: formData.holidayDetailsJp || null,
      socialInsurance: formData.socialInsurance || null,
      socialInsuranceEn: formData.socialInsuranceEn || null,
      socialInsuranceJp: formData.socialInsuranceJp || null,
      transportation: formData.transportation || null,
      transportationEn: formData.transportationEn || null,
      transportationJp: formData.transportationJp || null,
      breakTime: formData.breakTime || null,
      breakTimeEn: formData.breakTimeEn || null,
      breakTimeJp: formData.breakTimeJp || null,
      overtime: formData.overtime || null,
      overtimeEn: formData.overtimeEn || null,
      overtimeJp: formData.overtimeJp || null,
      recruitmentType: formData.recruitmentType ? parseInt(formData.recruitmentType) : null,
      residenceStatuses: Array.isArray(formData.residenceStatuses) ? formData.residenceStatuses : [],
      residenceStatus: Array.isArray(formData.residenceStatuses) && formData.residenceStatuses.length
        ? JSON.stringify(formData.residenceStatuses)
        : (formData.residenceStatus || null),
      numberOfHires: formData.numberOfHires || null,
      numberOfHiresEn: formData.numberOfHiresEn || null,
      numberOfHiresJp: formData.numberOfHiresJp || null,
      contractPeriod: formData.contractPeriod || null,
      contractPeriodEn: formData.contractPeriodEn || null,
      contractPeriodJp: formData.contractPeriodJp || null,
      probationPeriod: formData.probationPeriod || null,
      probationPeriodEn: formData.probationPeriodEn || null,
      probationPeriodJp: formData.probationPeriodJp || null,
      probationDetail: formData.probationDetail || null,
      probationDetailEn: formData.probationDetailEn || null,
      probationDetailJp: formData.probationDetailJp || null,
      recruitmentProcess: formData.recruitmentProcess || null,
      recruitmentProcessEn: formData.recruitmentProcessEn || null,
      recruitmentProcessJp: formData.recruitmentProcessJp || null,
      transferAbility: formData.transferAbility || null,
      transferAbilityEn: formData.transferAbilityEn || null,
      transferAbilityJp: formData.transferAbilityJp || null,
      highlights: formData.highlights || null,

      workingLocations: sanitizeWorkingLocationsForApi(workingLocations, languageTab, japanPrefTreeCache),
      workingLocationDetails: workingLocationDetails
        .filter((wld) => (wld.content && wld.content.trim()) || (wld.contentEn && wld.contentEn.trim()) || (wld.contentJp && wld.contentJp.trim()))
        .map((wld) => ({ content: wld.content || null, contentEn: wld.contentEn || null, contentJp: wld.contentJp || null })),

      salaryRanges: salaryRanges
        .filter((sr) =>
          (sr.salaryRange && String(sr.salaryRange).trim()) ||
          (sr.salaryRangeEn && String(sr.salaryRangeEn).trim()) ||
          (sr.salaryRangeJp && String(sr.salaryRangeJp).trim())
        )
        .map((sr) => ({
          salaryRange: sr.salaryRange || null,
          salaryRangeEn: sr.salaryRangeEn || null,
          salaryRangeJp: sr.salaryRangeJp || null,
          type: sr.type || null,
        })),
      salaryRangeDetails: salaryRangeDetails
        .filter((srd) => (srd.content && srd.content.trim()) || (srd.contentEn && srd.contentEn.trim()) || (srd.contentJp && srd.contentJp.trim()))
        .map((srd) => ({ content: srd.content || null, contentEn: srd.contentEn || null, contentJp: srd.contentJp || null })),

      overtimeAllowances: overtimeAllowances
        .filter(
          (oa) =>
            (oa.overtimeAllowanceRange && oa.overtimeAllowanceRange.trim()) ||
            (oa.overtimeAllowanceRangeEn && String(oa.overtimeAllowanceRangeEn).trim()) ||
            (oa.overtimeAllowanceRangeJp && String(oa.overtimeAllowanceRangeJp).trim())
        )
        .map((oa) => ({
          overtimeAllowanceRange: oa.overtimeAllowanceRange || null,
          overtimeAllowanceRangeEn: oa.overtimeAllowanceRangeEn || null,
          overtimeAllowanceRangeJp: oa.overtimeAllowanceRangeJp || null,
        })),
      overtimeAllowanceDetails: overtimeAllowanceDetails
        .filter((oad) => (oad.content && oad.content.trim()) || (oad.contentEn && oad.contentEn.trim()) || (oad.contentJp && oad.contentJp.trim()))
        .map((oad) => ({ content: oad.content || null, contentEn: oad.contentEn || null, contentJp: oad.contentJp || null })),

      benefits: jobBenefitRows
        .filter(
          (b) =>
            (b.content && b.content.trim()) ||
            (b.contentEn && b.contentEn.trim()) ||
            (b.contentJp && b.contentJp.trim())
        )
        .map((b) => ({
          content: b.content || null,
          contentEn: b.contentEn || null,
          contentJp: b.contentJp || null
        })),

      requirements: requirements
        .filter((req) => (req.content && req.content.trim()) || (req.contentEn && req.contentEn.trim()) || (req.contentJp && req.contentJp.trim()))
        .map((req) => ({ content: req.content || null, contentEn: req.contentEn || null, contentJp: req.contentJp || null, type: req.type || null, status: req.status || null })),

      workingHours: workingHours
        .filter(
          (wh) =>
            (wh.workingHours && String(wh.workingHours).trim()) ||
            (wh.workingHoursEn && String(wh.workingHoursEn).trim()) ||
            (wh.workingHoursJp && String(wh.workingHoursJp).trim())
        )
        .map((wh) => ({
          workingHours: wh.workingHours || null,
          workingHoursEn: wh.workingHoursEn || null,
          workingHoursJp: wh.workingHoursJp || null,
        })),
      workingHourDetails: workingHourDetails
        .filter((whd) => (whd.content && whd.content.trim()) || (whd.contentEn && whd.contentEn.trim()) || (whd.contentJp && whd.contentJp.trim()))
        .map((whd) => ({ content: whd.content || null, contentEn: whd.contentEn || null, contentJp: whd.contentJp || null })),

      jobValues: jobValues.filter(isPersistableJobValue).map((jv) => ({
        typeId: jv.typeId != null && String(jv.typeId).trim() ? parseInt(jv.typeId, 10) : null,
        valueId: jv.valueId != null && String(jv.valueId).trim() ? parseInt(jv.valueId, 10) : null,
        value: jv.value || null,
        isRequired: jv.isRequired || false,
        viewOnCollaborator: jv.viewOnCollaborator || null
      })),

      recruitingCompany: [
        recruitingCompany.companyName,
        recruitingCompany.companyNameEn,
        recruitingCompany.companyNameJp,
        recruitingCompany.companyIntroduction,
        recruitingCompany.companyIntroductionEn,
        recruitingCompany.companyIntroductionJp,
        recruitingCompany.headquarters,
        recruitingCompany.headquartersEn,
        recruitingCompany.headquartersJp,
      ].some((v) => String(v || '').trim())
        ? {
          companyName: recruitingCompany.companyName || null,
          companyNameEn: recruitingCompany.companyNameEn || null,
          companyNameJp: recruitingCompany.companyNameJp || null,
          revenue: recruitingCompany.revenue || null,
          revenueEn: recruitingCompany.revenueEn || null,
          revenueJp: recruitingCompany.revenueJp || null,
          numberOfEmployees: recruitingCompany.numberOfEmployees || null,
          numberOfEmployeesEn: recruitingCompany.numberOfEmployeesEn || null,
          numberOfEmployeesJp: recruitingCompany.numberOfEmployeesJp || null,
          headquarters: recruitingCompany.headquarters || null,
          headquartersEn: recruitingCompany.headquartersEn || null,
          headquartersJp: recruitingCompany.headquartersJp || null,
          companyIntroduction: recruitingCompany.companyIntroduction || null,
          companyIntroductionEn: recruitingCompany.companyIntroductionEn || null,
          companyIntroductionJp: recruitingCompany.companyIntroductionJp || null,
          stockExchangeInfo: recruitingCompany.stockExchangeInfo || null,
          stockExchangeInfoEn: recruitingCompany.stockExchangeInfoEn || null,
          stockExchangeInfoJp: recruitingCompany.stockExchangeInfoJp || null,
          investmentCapital: recruitingCompany.investmentCapital || null,
          investmentCapitalEn: recruitingCompany.investmentCapitalEn || null,
          investmentCapitalJp: recruitingCompany.investmentCapitalJp || null,
          establishedDate: recruitingCompany.establishedDate || null,
          establishedDateEn: recruitingCompany.establishedDateEn || null,
          establishedDateJp: recruitingCompany.establishedDateJp || null,
          services: (recruitingCompany.services || [])
            .filter((s) => s.serviceName && s.serviceName.trim())
            .map((s) => ({
              serviceName: s.serviceName.trim(),
              serviceNameEn: s.serviceNameEn ? s.serviceNameEn.trim() : null,
              serviceNameJp: s.serviceNameJp ? s.serviceNameJp.trim() : null,
              order: s.order || 0
            })),
          businessSectors: (recruitingCompany.businessSectors || [])
            .filter((bs) => bs.sectorName && bs.sectorName.trim())
            .map((bs) => ({
              sectorName: bs.sectorName.trim(),
              sectorNameEn: bs.sectorNameEn ? bs.sectorNameEn.trim() : null,
              sectorNameJp: bs.sectorNameJp ? bs.sectorNameJp.trim() : null,
              order: bs.order || 0,
            }))
        }
        : null
    };
  };

  const runJdPdfPreview = useCallback(async () => {
    setJdPdfPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    jdPdfBlobRef.current = null;

    const payload = buildPreviewJdPayload();
    const pdfRes = await apiService.previewAdminJobJdPdf(payload);
    if (!pdfRes.ok || !pdfRes.blob) {
      alert(pdfRes.message || uiText('Không tạo được JD PDF.', 'Could not create the JD PDF.', 'JDのPDFを作成できませんでした。'));
      return false;
    }

    jdPdfBlobRef.current = pdfRes.blob;
    setJdPdfPreviewUrl(URL.createObjectURL(pdfRes.blob));
    return true;
  }, [buildPreviewJdPayload]);

  const handlePreviewJdPdf = useCallback(async () => {
    try {
      setJdPdfLoading(true);
      setJdPreviewLoading(true);
      setShowJdPreviewModal(true);

      const ok = await runJdPdfPreview();
      if (!ok) setShowJdPreviewModal(false);
      return ok;
    } catch (e) {
      console.error('Preview JD PDF error:', e);
      alert(e?.message || uiText('Không tạo được JD PDF.', 'Could not create the JD PDF.', 'JDのPDFを作成できませんでした。'));
      setShowJdPreviewModal(false);
      return false;
    } finally {
      setJdPdfLoading(false);
      setJdPreviewLoading(false);
    }
  }, [runJdPdfPreview]);

  const closeJdPreviewModal = useCallback(() => {
    setShowJdPreviewModal(false);
  }, []);

  const handleDownloadJdPdf = useCallback(async () => {
    let blob = jdPdfBlobRef.current;
    if (!blob || !blob.size) {
      try {
        setJdPdfLoading(true);
        const ok = await runJdPdfPreview();
        blob = jdPdfBlobRef.current;
        if (!ok || !blob) return;
      } catch (e) {
        console.error('Download JD PDF error:', e);
        alert(e?.message || uiText('Không tạo được JD PDF.', 'Could not create the JD PDF.', 'JDのPDFを作成できませんでした。'));
        return;
      } finally {
        setJdPdfLoading(false);
      }
    }

    downloadBlobAsFile(blob, buildJdPdfFilename(languageTab));
  }, [runJdPdfPreview, languageTab]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const jobCodeForSave =
      String(formData.jobCode || '').trim() || (!jobId ? generateNewJobCode() : '');
    if (!validateForm()) {
      return;
    }
    setValidationPopup('');

    try {
      setLoading(true);
      
      // Prepare JSON body data
      const recruitingCompanySnapshot = recruitingCompanyRef.current;
      const requestData = {
        // Required fields
        jobCode: jobCodeForSave,
        jobCategoryId: parseInt(formData.categoryId),
        businessSectorKey: formData.businessSectorKey || null,
        title: formData.title,
        titleEn: formData.titleEn || null,
        titleJp: formData.titleJp || null,
        slug: formData.slug || generateSlug(formData.title),
        // Optional basic fields
        description: formData.description || null,
        descriptionEn: formData.descriptionEn || null,
        descriptionJp: formData.descriptionJp || null,
        instruction: null,
        instructionEn: null,
        instructionJp: null,
        interviewLocation: formData.interviewLocation ? parseInt(formData.interviewLocation) : null,
        bonus: formData.bonus || null,
        bonusEn: formData.bonusEn || null,
        bonusJp: formData.bonusJp || null,
        salaryCurrency: normalizeJobSalaryCurrency(formData.salaryCurrency),
        salaryReview: formData.salaryReview || null,
        salaryReviewEn: formData.salaryReviewEn || null,
        salaryReviewJp: formData.salaryReviewJp || null,
        holidays: formData.holidays || null,
        holidaysEn: formData.holidaysEn || null,
        holidaysJp: formData.holidaysJp || null,
        holidayDetails: formData.holidayDetails || null,
        holidayDetailsEn: formData.holidayDetailsEn || null,
        holidayDetailsJp: formData.holidayDetailsJp || null,
        socialInsurance: formData.socialInsurance || null,
        socialInsuranceEn: formData.socialInsuranceEn || null,
        socialInsuranceJp: formData.socialInsuranceJp || null,
        transportation: formData.transportation || null,
        transportationEn: formData.transportationEn || null,
        transportationJp: formData.transportationJp || null,
        breakTime: formData.breakTime || null,
        breakTimeEn: formData.breakTimeEn || null,
        breakTimeJp: formData.breakTimeJp || null,
        overtime: formData.overtime || null,
        overtimeEn: formData.overtimeEn || null,
        overtimeJp: formData.overtimeJp || null,
        recruitmentType: formData.recruitmentType ? parseInt(formData.recruitmentType) : null,
        residenceStatuses: Array.isArray(formData.residenceStatuses) ? JSON.stringify(formData.residenceStatuses) : null,
        residenceStatus: formData.residenceStatus || null,
        residenceStatusEn: formData.residenceStatusEn || null,
        residenceStatusJp: formData.residenceStatusJp || null,
        numberOfHires: formData.numberOfHires || null,
        numberOfHiresEn: formData.numberOfHiresEn || null,
        numberOfHiresJp: formData.numberOfHiresJp || null,
        contractPeriod: formData.contractPeriod || null,
        contractPeriodEn: formData.contractPeriodEn || null,
        contractPeriodJp: formData.contractPeriodJp || null,
        probationPeriod: formData.probationPeriod || null,
        probationPeriodEn: formData.probationPeriodEn || null,
        probationPeriodJp: formData.probationPeriodJp || null,
        probationDetail: formData.probationDetail || null,
        probationDetailEn: formData.probationDetailEn || null,
        probationDetailJp: formData.probationDetailJp || null,
        companyId: formData.companyId ? parseInt(formData.companyId) : null,
        recruitmentProcess: formData.recruitmentProcess || null,
        recruitmentProcessEn: formData.recruitmentProcessEn || null,
        recruitmentProcessJp: formData.recruitmentProcessJp || null,
        transferAbility: formData.transferAbility || null,
        transferAbilityEn: formData.transferAbilityEn || null,
        transferAbilityJp: formData.transferAbilityJp || null,
        highlights: formData.highlights || null,
        deadline: formData.deadline || null,
        status: parseInt(formData.status),
        isPinned: formData.isPinned || false,
        isHot: formData.isHot || false,
        jobCommissionType: formData.jobCommissionType || 'fixed',
        // Related data arrays
        workingLocations: sanitizeWorkingLocationsForApi(workingLocations, languageTab, japanPrefTreeCache),
        workingLocationDetails: workingLocationDetails
          .filter(wld =>
            (wld.content && wld.content.trim()) ||
            (wld.contentEn && wld.contentEn.trim()) ||
            (wld.contentJp && wld.contentJp.trim())
          )
          .map(wld => ({
            content: wld.content || null,
            contentEn: wld.contentEn || null,
            contentJp: wld.contentJp || null
          })),
        salaryRanges: salaryRanges
          .filter(sr =>
            (sr.salaryRange && sr.salaryRange.trim()) ||
            (sr.salaryRangeEn && sr.salaryRangeEn.trim()) ||
            (sr.salaryRangeJp && sr.salaryRangeJp.trim())
          )
          .map(sr => ({
            salaryRange: sr.salaryRange || null,
            salaryRangeEn: sr.salaryRangeEn || null,
            salaryRangeJp: sr.salaryRangeJp || null,
            type: sr.type || null
          })),
        salaryRangeDetails: salaryRangeDetails
          .filter(srd =>
            (srd.content && srd.content.trim()) ||
            (srd.contentEn && srd.contentEn.trim()) ||
            (srd.contentJp && srd.contentJp.trim())
          )
          .map(srd => ({
            content: srd.content || null,
            contentEn: srd.contentEn || null,
            contentJp: srd.contentJp || null
          })),
        overtimeAllowances: overtimeAllowances
          .filter(
            (oa) =>
              (oa.overtimeAllowanceRange && oa.overtimeAllowanceRange.trim()) ||
              (oa.overtimeAllowanceRangeEn && String(oa.overtimeAllowanceRangeEn).trim()) ||
              (oa.overtimeAllowanceRangeJp && String(oa.overtimeAllowanceRangeJp).trim())
          )
          .map((oa) => ({
            overtimeAllowanceRange: oa.overtimeAllowanceRange || null,
            overtimeAllowanceRangeEn: oa.overtimeAllowanceRangeEn || null,
            overtimeAllowanceRangeJp: oa.overtimeAllowanceRangeJp || null,
          })),
        overtimeAllowanceDetails: overtimeAllowanceDetails
          .filter(oad =>
            (oad.content && oad.content.trim()) ||
            (oad.contentEn && oad.contentEn.trim()) ||
            (oad.contentJp && oad.contentJp.trim())
          )
          .map(oad => ({
            content: oad.content || null,
            contentEn: oad.contentEn || null,
            contentJp: oad.contentJp || null
          })),
        requirements: requirements
          .filter(req =>
            (req.content && req.content.trim()) ||
            (req.contentEn && req.contentEn.trim()) ||
            (req.contentJp && req.contentJp.trim())
          )
          .map(req => ({
            content: req.content || null,
            contentEn: req.contentEn || null,
            contentJp: req.contentJp || null,
            type: req.type || null,
            status: req.status || null
          })),
        smokingPolicies: smokingPolicies,
        smokingPolicyDetails: smokingPolicyDetails
          .filter(spd =>
            (spd.content && spd.content.trim()) ||
            (spd.contentEn && spd.contentEn.trim()) ||
            (spd.contentJp && spd.contentJp.trim())
          )
          .map(spd => ({
            content: spd.content || null,
            contentEn: spd.contentEn || null,
            contentJp: spd.contentJp || null
          })),
        workingHours: workingHours
          .filter(
            (wh) =>
              (wh.workingHours && String(wh.workingHours).trim()) ||
              (wh.workingHoursEn && String(wh.workingHoursEn).trim()) ||
              (wh.workingHoursJp && String(wh.workingHoursJp).trim())
          )
          .map((wh) => ({
            workingHours: wh.workingHours || null,
            workingHoursEn: wh.workingHoursEn || null,
            workingHoursJp: wh.workingHoursJp || null,
          })),
        workingHourDetails: workingHourDetails
          .filter(whd =>
            (whd.content && whd.content.trim()) ||
            (whd.contentEn && whd.contentEn.trim()) ||
            (whd.contentJp && whd.contentJp.trim())
          )
          .map(whd => ({
            content: whd.content || null,
            contentEn: whd.contentEn || null,
            contentJp: whd.contentJp || null
          })),
        benefits: jobBenefitRows
          .filter(
            (b) =>
              (b.content && b.content.trim()) ||
              (b.contentEn && b.contentEn.trim()) ||
              (b.contentJp && b.contentJp.trim())
          )
          .map((b) => ({
            content: b.content || null,
            contentEn: b.contentEn || null,
            contentJp: b.contentJp || null
          })),
        jobValues: jobValues.filter(isPersistableJobValue).map(jv => ({
          typeId: parseInt(jv.typeId),
          valueId: parseInt(jv.valueId),
          value: jv.value || null,
          isRequired: jv.isRequired || false,
          viewOnCollaborator: jv.viewOnCollaborator || null
        })),
        jobPickupIds: [], // TODO: Add job pickup selection if needed
        campaignIds: selectedCampaignIds
          .filter(id => campaigns.some(c => String(c.id) === String(id)))
          .map(id => parseInt(id)),
        // Recruiting Company data
        recruitingCompany: [
          recruitingCompanySnapshot.companyName,
          recruitingCompanySnapshot.companyNameEn,
          recruitingCompanySnapshot.companyNameJp,
          recruitingCompanySnapshot.companyIntroduction,
          recruitingCompanySnapshot.companyIntroductionEn,
          recruitingCompanySnapshot.companyIntroductionJp,
          recruitingCompanySnapshot.headquarters,
          recruitingCompanySnapshot.headquartersEn,
          recruitingCompanySnapshot.headquartersJp,
        ].some((v) => String(v || '').trim()) ? {
          companyName: recruitingCompanySnapshot.companyName || null,
          companyNameEn: recruitingCompanySnapshot.companyNameEn || null,
          companyNameJp: recruitingCompanySnapshot.companyNameJp || null,
          revenue: recruitingCompanySnapshot.revenue || null,
          revenueEn: recruitingCompanySnapshot.revenueEn || null,
          revenueJp: recruitingCompanySnapshot.revenueJp || null,
          numberOfEmployees: recruitingCompanySnapshot.numberOfEmployees || null,
          numberOfEmployeesEn: recruitingCompanySnapshot.numberOfEmployeesEn || null,
          numberOfEmployeesJp: recruitingCompanySnapshot.numberOfEmployeesJp || null,
          headquarters: recruitingCompanySnapshot.headquarters || null,
          headquartersEn: recruitingCompanySnapshot.headquartersEn || null,
          headquartersJp: recruitingCompanySnapshot.headquartersJp || null,
          companyIntroduction: recruitingCompanySnapshot.companyIntroduction || null,
          companyIntroductionEn: recruitingCompanySnapshot.companyIntroductionEn || null,
          companyIntroductionJp: recruitingCompanySnapshot.companyIntroductionJp || null,
          stockExchangeInfo: recruitingCompanySnapshot.stockExchangeInfo || null,
          stockExchangeInfoEn: recruitingCompanySnapshot.stockExchangeInfoEn || null,
          stockExchangeInfoJp: recruitingCompanySnapshot.stockExchangeInfoJp || null,
          investmentCapital: recruitingCompanySnapshot.investmentCapital || null,
          investmentCapitalEn: recruitingCompanySnapshot.investmentCapitalEn || null,
          investmentCapitalJp: recruitingCompanySnapshot.investmentCapitalJp || null,
          establishedDate: recruitingCompanySnapshot.establishedDate || null,
          establishedDateEn: recruitingCompanySnapshot.establishedDateEn || null,
          establishedDateJp: recruitingCompanySnapshot.establishedDateJp || null,
          services: recruitingCompanySnapshot.services
            .filter(s => s.serviceName && s.serviceName.trim())
            .map(s => ({
              serviceName: s.serviceName.trim(),
              serviceNameEn: s.serviceNameEn ? s.serviceNameEn.trim() : null,
              serviceNameJp: s.serviceNameJp ? s.serviceNameJp.trim() : null,
              order: s.order || 0
            })),
          businessSectors: recruitingCompanySnapshot.businessSectors.filter(bs => bs.sectorName && bs.sectorName.trim()).map(bs => ({
            sectorName: bs.sectorName.trim(),
            sectorNameEn: bs.sectorNameEn ? bs.sectorNameEn.trim() : null,
            sectorNameJp: bs.sectorNameJp ? bs.sectorNameJp.trim() : null,
            order: bs.order || 0
          }))
        } : null
      };

      const hasJdOriginalUpload = !!(jdFileJp && jdFileJp.size > 0);
      const originalJob = originalJobRef.current || {};
      const mergedRequestData = jobId
        ? {
            ...originalJob,
            ...requestData,
            recruitingCompany: requestData.recruitingCompany ?? originalJob.recruitingCompany ?? null,
            workingLocations: requestData.workingLocations ?? originalJob.workingLocations ?? [],
            workingLocationDetails: requestData.workingLocationDetails ?? originalJob.workingLocationDetails ?? [],
            salaryRanges: requestData.salaryRanges ?? originalJob.salaryRanges ?? [],
            salaryRangeDetails: requestData.salaryRangeDetails ?? originalJob.salaryRangeDetails ?? [],
            overtimeAllowances: requestData.overtimeAllowances ?? originalJob.overtimeAllowances ?? [],
            overtimeAllowanceDetails: requestData.overtimeAllowanceDetails ?? originalJob.overtimeAllowanceDetails ?? [],
            requirements: requestData.requirements ?? originalJob.requirements ?? [],
            smokingPolicies: requestData.smokingPolicies ?? originalJob.smokingPolicies ?? [],
            smokingPolicyDetails: requestData.smokingPolicyDetails ?? originalJob.smokingPolicyDetails ?? [],
            workingHours: requestData.workingHours ?? originalJob.workingHours ?? [],
            workingHourDetails: requestData.workingHourDetails ?? originalJob.workingHourDetails ?? [],
            benefits: requestData.benefits ?? originalJob.benefits ?? [],
          }
        : requestData;

      const payloadForApi = hasJdOriginalUpload
        ? (() => {
            const fd = new FormData();
            fd.append('data', JSON.stringify(mergedRequestData));
            fd.append('jdOriginalFile', jdFileJp, jdFileJp.name);
            return fd;
          })()
        : mergedRequestData;

      if (jobId && originalJobRef.current && !payloadForApi.recruitingCompany && originalJobRef.current.recruitingCompany) {
        payloadForApi.recruitingCompany = originalJobRef.current.recruitingCompany;
      }

      const response = jobId
        ? (isBusinessPortal
            ? await apiService.updateBusinessJob(jobId, payloadForApi)
            : await apiService.updateAdminJob(jobId, payloadForApi))
        : isBusinessPortal
          ? await apiService.createBusinessJob(payloadForApi)
          : await apiService.createAdminJob(payloadForApi);
      if (response.success) {
        const savedJobId = jobId || response.data?.job?.id;
        // Gọi API sync vector ngầm (không chờ, không block UI)
        if (savedJobId) {
          apiService.syncJobVector(savedJobId)
            .then(() => console.log(`[VectorSync] Job ${savedJobId} synced successfully`))
            .catch((err) => console.warn(`[VectorSync] Job ${savedJobId} sync failed:`, err));
        }
        if (hasJdOriginalUpload) setJdFileJp(null);
        alert(jobId ? uiText('Job đã được cập nhật thành công!', 'Job updated successfully!', '求人を更新しました！') : uiText('Job đã được lưu thành công!', 'Job saved successfully!', '求人を保存しました！'));
        navigate(jobId ? jobDetailPath(jobId) : jobsListPath);
      } else {
        alert(response.message || (jobId ? uiText('Có lỗi xảy ra khi cập nhật job', 'An error occurred while updating the job', '求人の更新中にエラーが発生しました') : uiText('Có lỗi xảy ra khi tạo job', 'An error occurred while creating the job', '求人の作成中にエラーが発生しました')));
      }
    } catch (error) {
      console.error(`Error ${jobId ? 'updating' : 'creating'} job:`, error);
      alert(error.message || (jobId ? uiText('Có lỗi xảy ra khi cập nhật job', 'An error occurred while updating the job', '求人の更新中にエラーが発生しました') : uiText('Có lỗi xảy ra khi tạo job', 'An error occurred while creating the job', '求人の作成中にエラーが発生しました')));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (window.confirm(t.jobCancelConfirm || uiText('Bạn có chắc muốn hủy? Dữ liệu chưa lưu sẽ bị mất.', 'Are you sure you want to cancel? Unsaved data will be lost.', 'キャンセルしてもよろしいですか？未保存のデータは失われます。'))) {
      navigate(jobId ? jobDetailPath(jobId) : jobsListPath);
    }
  };

  return (
    <div ref={hostRef} className={hostClass}>
    <div className={pageRootClass} style={fluidStyle}>
      {/* Overlay parse JD: portal ra body để fixed không bị kẹt trong main overflow (tránh hở đáy). */}
      {parseJdLoading &&
        createPortal(
          <div
            className="fixed inset-0 z-[10000] flex min-h-[100dvh] w-full flex-col items-center justify-center gap-4"
            style={{ backgroundColor: 'rgba(255,255,255,0.85)' }}
            aria-busy="true"
            aria-live="polite"
          >
            <div
              className="w-12 h-12 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin"
              role="status"
              aria-label={t.parseJdLoading ?? 'Đang xử lý...'}
            />
            <p className="text-sm font-semibold" style={{ color: '#111827' }}>
              {t.parseJdAnalyzingLabel ?? 'Đang phân tích JD...'}
            </p>
            <p className="text-xs" style={{ color: '#6b7280' }}>
              {t.parseJdAnalyzingHint ?? 'Vui lòng đợi trong giây lát'}
            </p>
            <button
              type="button"
              className="mt-1 px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 bg-white hover:bg-gray-50 shadow-sm"
              style={{ color: '#374151' }}
              onClick={() => parseJdAbortRef.current?.abort()}
            >
              {t.parseJdCancel ?? uiText('Hủy', 'Cancel', 'キャンセル')}
            </button>
          </div>,
          document.body
        )}
      {validationPopup && createPortal(
        <div
          className="fixed inset-0 z-[10001] flex items-center justify-center px-4"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
          onClick={() => setValidationPopup('')}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900">{uiText('Thông báo', 'Notice', 'お知らせ')}</h3>
              <button
                type="button"
                onClick={() => setValidationPopup('')}
                className="rounded-lg p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                aria-label={uiText('Đóng', 'Close', '閉じる')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-4">
              <p className="text-sm text-gray-700 leading-6">{validationPopup}</p>
            </div>
            <div className="px-4 py-3 border-t border-gray-100 flex justify-end">
              <button
                type="button"
                onClick={() => setValidationPopup('')}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700"
              >
                OK
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* Thanh hành động — sticky, bố cục giống AddCandidateForm */}
      <div className={stickyBarClass}>
        <div
          className={`rounded-xl border shadow-sm flex flex-col gap-1.5 min-w-0 ${isBusinessPortal ? 'px-2 py-1.5 rounded-lg' : 'px-3 sm:px-4 py-2.5'}`}
          style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}
        >
        <div className="flex flex-row items-start gap-1.5 w-full min-w-0">
          <div className={`flex items-start min-w-0 flex-1 ${isBusinessPortal ? 'gap-1.5 xl:items-center' : 'gap-2 sm:gap-2.5 xl:items-center'}`}>
            <button
              type="button"
              onClick={() => navigate(jobId ? jobDetailPath(jobId) : jobsListPath)}
              onMouseEnter={() => setHoveredBackButton(true)}
              onMouseLeave={() => setHoveredBackButton(false)}
              className={`inline-flex items-center justify-center rounded-lg font-semibold transition-colors border flex-shrink-0 ${
                isBusinessPortal
                  ? 'w-7 h-7 sm:w-auto sm:h-auto sm:px-2 sm:py-1 text-[10px] mt-0'
                  : 'w-9 h-9 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 text-xs mt-0.5 xl:mt-0'
              }`}
              style={{
                borderColor: '#d1d5db',
                backgroundColor: hoveredBackButton ? '#f3f4f6' : '#ffffff',
                color: '#374151',
              }}
              title={t.back || 'Quay lại'}
              aria-label={t.back || 'Quay lại'}
            >
              <ArrowLeft className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">{t.back || 'Quay lại'}</span>
            </button>
            <div className={`min-w-0 flex-1 border-l ${isBusinessPortal ? 'pl-1.5' : 'pl-2 sm:pl-3'}`} style={{ borderColor: '#e5e7eb' }}>
              <h1 className={`font-bold leading-snug truncate ${isBusinessPortal ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'}`} style={{ color: '#111827' }}>
                {jobId
                  ? (isBusinessPortal ? 'Chỉnh sửa JD' : (t.adminEditJobTitle || 'Chỉnh sửa công việc'))
                  : (isBusinessPortal ? 'Tạo JD mới' : (t.adminAddJobTitle || 'Tạo công việc'))}
              </h1>
              {!isBusinessPortal && (
              <p className="text-[10px] sm:text-xs mt-0.5 truncate hidden sm:block" style={{ color: '#6b7280' }}>
                {jobId
                  ? (t.adminEditJobSubtitle || 'Cập nhật thông tin công việc')
                  : (t.adminAddJobSubtitle || 'Thêm thông tin công việc mới vào hệ thống')}
              </p>
              )}
            </div>
          </div>
          <div className={`flex flex-row items-center shrink-0 ${isBusinessPortal ? 'gap-1 mt-0' : 'gap-1 sm:gap-1.5 mt-0.5 xl:mt-0'}`}>
            <button
              type="button"
              onClick={handleCancel}
              onMouseEnter={() => setHoveredCancelButton(true)}
              onMouseLeave={() => setHoveredCancelButton(false)}
              className="inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors border shrink-0"
              style={{
                backgroundColor: hoveredCancelButton ? '#e5e7eb' : '#f9fafb',
                borderColor: '#d1d5db',
                color: '#374151',
              }}
            >
              <X className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              {t.cancel || 'Hủy'}
            </button>
            <button
              type="submit"
              form={isBusinessPortal ? 'business-add-job-form' : 'admin-add-job-form'}
              onMouseEnter={() => setHoveredSaveButton(true)}
              onMouseLeave={() => setHoveredSaveButton(false)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors shrink-0 whitespace-nowrap disabled:opacity-50"
              style={{
                backgroundColor: hoveredSaveButton ? '#1d4ed8' : '#2563eb',
                color: 'white',
              }}
            >
              <Save className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              {loading
                ? (jobId ? uiText('Đang cập nhật...', 'Updating...', '更新中...') : uiText('Đang lưu...', 'Saving...', '保存中...'))
                : (jobId
                  ? (isBusinessPortal ? 'Cập nhật JD' : (t.adminEditJobSaveButton || 'Cập nhật công việc'))
                  : (isBusinessPortal ? 'Lưu JD' : (t.adminAddJobSaveButton || 'Lưu công việc')))}
            </button>
          </div>
        </div>
        {isNarrow && (
          <div className="flex gap-1 pt-1 border-t border-gray-100" role="tablist" aria-label={uiText('Chế độ xem', 'View mode', '表示モード')}>
            {[
              { id: 'form', label: uiText('Nhập liệu', 'Input', '入力') },
              { id: 'preview', label: uiText('Xem trước JD', 'JD preview', 'JDプレビュー') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewTab === tab.id}
                onClick={() => setViewTab(tab.id)}
                className={`flex-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
                  viewTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
        <div
          className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100"
          role="tablist"
          aria-label={languageTab === 'jp' ? 'フォーム言語' : 'Form language'}
        >
          <div className="flex min-w-0 flex-1 basis-[min(100%,14rem)] gap-1 rounded-lg border bg-gray-50 p-0.5" style={{ borderColor: '#e5e7eb' }}>
            {[
              { id: 'vi', label: 'Tiếng Việt' },
              { id: 'en', label: 'English' },
              { id: 'jp', label: '日本語' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={languageTab === tab.id}
                onClick={() => setLanguageTab(tab.id)}
                className={`min-w-0 flex-1 px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors sm:text-xs ${
                  languageTab === tab.id
                    ? 'bg-white shadow text-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleTranslateCurrentTabInputs}
            disabled={translatingInputs}
            className="shrink-0 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed sm:px-3 sm:text-xs"
            style={{ borderColor: '#93c5fd', color: '#2563eb', backgroundColor: '#eff6ff' }}
            title={languageTab === 'jp' ? '現在のタブから他の2言語へ入力欄を翻訳' : languageTab === 'en' ? 'Translate input fields from current tab to the other two tabs' : 'Dịch các ô nhập từ tab hiện tại sang 2 tab còn lại'}
          >
            <Languages className="w-3.5 h-3.5 shrink-0" />
            <span>{translatingInputs ? (languageTab === 'jp' ? '翻訳中...' : languageTab === 'en' ? 'Translating...' : 'Đang dịch...') : (languageTab === 'jp' ? '翻訳' : languageTab === 'en' ? 'Translate' : 'Dịch')}</span>
          </button>
        </div>
        </div>
      </div>

      {/* Modal chọn Loại công việc — 2 panel: trái = Loại công việc (cha), phải = Chi tiết (con) */}
      {showJobTypeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ backgroundColor: 'rgba(0,0,0,0.15)' }}
          onClick={() => setShowJobTypeModal(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[80vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: '#e5e7eb' }}>
              <h3 className="text-sm font-semibold" style={{ color: '#111827' }}>
                {t.agentJobsSelectJobType || 'Chọn Loại công việc'}
              </h3>
              <button
                type="button"
                onClick={() => setShowJobTypeModal(false)}
                className="p-1 rounded hover:bg-gray-100"
              >
                <X className="w-4 h-4" style={{ color: '#6b7280' }} />
              </button>
            </div>
            <div className="flex-1 flex overflow-hidden min-h-0">
              {/* Panel trái: Loại công việc (chỉ cha) */}
              <div className="w-1/2 flex flex-col border-r overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-3 py-2 border-b text-xs font-semibold" style={{ borderColor: '#e5e7eb', color: '#111827' }}>
                  {t.agentJobsSelectJobType || 'Chọn Loại công việc'}
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {categoryTree && categoryTree.length > 0 ? (
                    <div className="space-y-0.5">
                      {(categoryTree.filter(cat => !cat.parentId) || []).map((cat) => {
                        const isSelected = String(selectedJobTypeParentId) === String(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedJobTypeParentId(cat.id)}
                            className="w-full text-left px-2 py-1.5 rounded text-xs"
                            style={{
                              backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                              color: isSelected ? '#1d4ed8' : '#111827'
                            }}
                          >
                            {getCategoryDisplayName(cat)}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500">{t.loading || 'Đang tải...'}</div>
                  )}
                </div>
              </div>
              {/* Panel phải: Chi tiết (con của cha đã chọn) */}
              <div className="w-1/2 flex flex-col overflow-hidden">
                <div className="px-3 py-2 border-b text-xs font-semibold" style={{ borderColor: '#e5e7eb', color: '#111827' }}>
                  {t.agentJobsDetails || 'Chi tiết'}
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {!selectedJobTypeParentId ? (
                    <p className="text-xs text-gray-500">{t.agentJobsSelectJobTypeFirst || 'Vui lòng chọn Loại công việc trước'}</p>
                  ) : (() => {
                    const parentNode = findCategoryInTree(categoryTree || [], selectedJobTypeParentId);
                    const children = parentNode?.children || [];
                    const renderChild = (node, level = 0) => {
                      const isSelected = String(formData.categoryId) === String(node.id);
                      return (
                        <div key={node.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setFormData(prev => ({ ...prev, categoryId: String(node.id) }));
                              setErrors(prev => ({ ...prev, categoryId: '' }));
                              setShowJobTypeModal(false);
                            }}
                            className="w-full text-left px-2 py-1.5 rounded text-xs flex items-center"
                            style={{
                              paddingLeft: 8 + level * 16,
                              backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                              color: isSelected ? '#1d4ed8' : '#111827'
                            }}
                          >
                            {level > 0 && <span className="text-gray-400 mr-1">└─</span>}
                            {getCategoryDisplayName(node)}
                          </button>
                          {node.children?.length > 0 && node.children.map(child => renderChild(child, level + 1))}
                        </div>
                      );
                    };
                    return children.length > 0 ? (
                      <div className="space-y-0.5">{children.map(c => renderChild(c, 0))}</div>
                    ) : (
                      <p className="text-xs text-gray-500">{t.noData || 'Không có chi tiết'}</p>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Giao diện 2 cột: cột trái form nhập, cột phải preview JD (có thể sửa trực tiếp trên JD) */}
      <div className={formLayoutGridClass}>
        <div className={`${formColumnClass} ${isNarrow && viewTab === 'preview' ? 'hidden' : ''}`}>
      <form id={isBusinessPortal ? 'business-add-job-form' : 'admin-add-job-form'} onSubmit={handleSubmit} className={formGapClass}>
        {/* Block Import JD - full width, trên cùng */}
        <div className="w-full">
          <div className={sectionCardClass} style={{ borderColor: '#e5e7eb' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-2.5 mb-2 border-b border-gray-100">
              <h2 className={sectionTitleInlineClass} style={{ color: '#111827' }}>
                <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="truncate">{t.jobImportJdSectionTitle || 'Import JD'}</span>
              </h2>
              <label
                className="flex items-center gap-2 cursor-pointer select-none shrink-0"
                title={parseJdEnabled ? (t.parseJdToggleOff ?? 'Tắt tính năng Parse JD') : (t.parseJdToggleOn ?? 'Bật tính năng Parse JD')}
              >
                <span className="text-xs font-medium leading-none text-gray-600 whitespace-nowrap">
                  {t.parseJdFeatureLabel ?? 'Parse JD'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={parseJdEnabled}
                  onClick={() => setParseJdEnabled((v) => !v)}
                  className="relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
                  style={{
                    backgroundColor: parseJdEnabled ? '#2563eb' : '#d1d5db'
                  }}
                >
                  <span
                    className="pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow ring-0 transition-transform"
                    style={{
                      transform: parseJdEnabled ? 'translateX(18px)' : 'translateX(2px)',
                    }}
                  />
                </button>
              </label>
            </div>
            {parseJdError ? (
              <p className="text-[11px] mb-2 leading-snug" style={{ color: '#dc2626' }}>{parseJdError}</p>
            ) : null}
            <div>
              <label className="block text-[11px] font-semibold text-gray-900 mb-1">
                {t.jobImportJdLabelJp || 'JD File (Tiếng Nhật)'}
              </label>
              <div
                className="border border-dashed border-gray-300 rounded-md py-2 px-2 text-center hover:border-blue-600 transition-colors"
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverJdUpload(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverJdUpload(false);
                }}
                onDrop={handleJdFileJpDrop}
                style={{
                  borderColor: dragOverJdUpload ? '#2563eb' : undefined,
                  backgroundColor: dragOverJdUpload ? '#eff6ff' : undefined
                }}
              >
                <label htmlFor="jd-upload-jp" className="cursor-pointer block">
                  <div className="flex flex-col items-center gap-0.5">
                    <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center">
                      <Upload className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                    <p className="text-[11px] font-medium text-gray-800 leading-tight">
                      {t.jobImportJdDragDropText || 'Kéo thả file JD (JP) vào đây'}
                    </p>
                    <p className="text-[10px] text-gray-500 leading-tight">
                      {t.jobImportJdOrText || 'hoặc'}{' '}
                      <span className="text-blue-600 font-medium">
                        {t.jobImportJdChooseFileText || 'Chọn file từ máy tính'}
                      </span>
                    </p>
                    <p className="text-[9px] text-gray-400 leading-tight">
                      {t.jobImportJdSupportedTypes || 'Hỗ trợ PDF, DOC, DOCX'}
                    </p>
                  </div>
                  <input
                    id="jd-upload-jp"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleJdFileJpChange}
                    className="hidden"
                  />
                </label>
              </div>
              {(jdFileJp || (jobId && existingJdOriginalFilename)) && (
                <div className="mt-1.5 text-[11px] text-gray-600 flex items-center justify-between gap-2 bg-gray-50 px-2 py-1 rounded">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0 flex-1">
                    {jdFileJp ? (
                      <span className="truncate" title={jdFileJp.name}>
                        {(t.jobImportJdSelectedFileLabel || 'File đã chọn: {name}')
                          .replace('{name}', jdFileJp.name)}
                      </span>
                    ) : (
                      <>
                        <span className="truncate" title={existingJdOriginalFilename}>
                          {(t.jobImportJdExistingFileLabel || uiText('File JD gốc đang lưu: {name}', 'Original JD file on record: {name}', '保存済みの元JDファイル: {name}'))
                            .replace('{name}', existingJdOriginalFilename)}
                        </span>
                        <button
                          type="button"
                          className="text-blue-600 hover:text-blue-800 shrink-0 text-xs font-medium"
                          onClick={async () => {
                            try {
                              await apiService.downloadJobFile(jobId, 'jdOriginalFile', 'admin');
                            } catch (e) {
                              alert(e?.message || uiText('Lỗi khi tải file', 'Error loading file', 'ファイルの読み込みエラー'));
                            }
                          }}
                        >
                          {t.jobImportJdDownloadExisting || uiText('Tải xuống', 'Download', 'ダウンロード')}
                        </button>
                      </>
                    )}
                  </div>
                  {jdFileJp && (
                    <button
                      type="button"
                      onClick={() => setJdFileJp(null)}
                      className="text-red-500 hover:text-red-700 shrink-0"
                      title={t.jobImportJdClearSelected || uiText('Bỏ file vừa chọn', 'Remove the selected file', '選択したファイルを解除')}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tab ngôn ngữ đã chuyển lên thanh sticky phía trên — luôn bấm được khi cuộn */}

        {/* Left Column */}
        <div className="space-y-3">
          {/* Block 1: Thông tin cơ bản — theo spec: Tiêu đề, Mã + Trạng thái, Lĩnh vực, Loại công việc, Hình thức, Số lượng tuyển dụng, Điểm nổi bật */}
          <div className={sectionCardClass} style={{ borderColor: '#e5e7eb' }}>
            <h2 className={sectionTitleClass} style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <Briefcase className="w-4 h-4" style={{ color: '#2563eb' }} />
              {t.jobBasicInfoSectionTitle || 'Thông tin cơ bản'}
            </h2>
            <div className="space-y-3">
              {/* 1. Tiêu đề việc làm */}
              {languageTab === 'vi' && (
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {t.jobTitleLabel || 'Tiêu đề việc làm'} <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="VD: Software Engineer - React/Node.js Developer"
                    required
                    className={fieldInputClass}
                    style={{
                      borderColor: errors.title ? '#ef4444' : '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = errors.title ? '#ef4444' : '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  {errors.title && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.title}</p>}
                </div>
              )}
              {languageTab === 'en' && (
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {(t.jobTitleLabel || 'Tiêu đề việc làm') + ' (EN)'}
                  </label>
                  <input
                    type="text"
                    name="titleEn"
                    value={formData.titleEn}
                    onChange={handleInputChange}
                    placeholder="Job title in English"
                    className={fieldInputClass}
                    style={{ borderColor: '#d1d5db', outline: 'none' }}
                    onFocus={(e) => { e.target.style.borderColor = '#2563eb'; e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)'; }}
                    onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>
              )}
              {languageTab === 'jp' && (
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {(t.jobTitleLabel || 'Tiêu đề việc làm') + ' (JP)'}
                  </label>
                  <input
                    type="text"
                    name="titleJp"
                    value={formData.titleJp}
                    onChange={handleInputChange}
                    placeholder="求人票のタイトル（日本語）"
                    className={fieldInputClass}
                    style={{ borderColor: '#d1d5db', outline: 'none' }}
                    onFocus={(e) => { e.target.style.borderColor = '#2563eb'; e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)'; }}
                    onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>
              )}

              {/* 2. Mã công việc + 3. Trạng thái (cùng hàng) */}
              <div className={twoColGridClass}>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {(t.jobCode || 'Mã công việc')}
                    {jobId ? <span style={{ color: '#ef4444' }}> *</span> : (
                      <span className="text-[10px] font-normal text-gray-500 ml-1">({t.jobCodeAutoHint ?? uiText('tự tạo khi thêm mới', 'auto-generated on creation', '新規追加時に自動生成')})</span>
                    )}
                  </label>
                  <input
                    type="text"
                    name="jobCode"
                    value={formData.jobCode}
                    onChange={handleInputChange}
                    placeholder={jobId ? 'VD: JOB-001' : (t.jobCodeAutoPlaceholder ?? uiText('Mã được tạo tự động', 'Code is generated automatically', 'コードは自動生成されます'))}
                    required={!!jobId}
                    className={fieldInputClass}
                    style={{
                      borderColor: errors.jobCode ? '#ef4444' : '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = errors.jobCode ? '#ef4444' : '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  {errors.jobCode && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.jobCode}</p>}
                </div>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {(t.status || 'Trạng thái')} <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    required
                    className={fieldInputClass}
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  >
                    <option value="0">{t.jobStatusDraft || 'Draft'}</option>
                    <option value="1">{t.jobStatusPublished || 'Published'}</option>
                    <option value="2">{t.jobStatusClosed || 'Closed'}</option>
                    <option value="3">{t.jobStatusExpired || 'Expired'}</option>
                  </select>
                </div>
              </div>

              {/* 4. Lĩnh vực (Chọn 1 option) - danh sách giống block Lĩnh vực kinh doanh */}
              <div>
                <label className={fieldLabelClass} style={{ color: '#111827' }}>
                  {uiText('Lĩnh vực', 'Field', '分野')} <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <select
                  name="businessSectorKey"
                  value={formData.businessSectorKey}
                  onChange={handleInputChange}
                  className={fieldInputClass}
                  style={{
                    borderColor: '#d1d5db',
                    outline: 'none'
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#2563eb';
                    e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = errors.categoryId ? '#ef4444' : '#d1d5db';
                    e.target.style.boxShadow = 'none';
                  }}
                >
                  <option value="">
                    {t.jobCategorySelectPlaceholder || t.pleaseSelect || 'Chọn lĩnh vực'}
                  </option>
                  {BUSINESS_SECTOR_OPTIONS.map((option) => {
                    const label =
                      language === 'en'
                        ? option.en || option.vi
                        : language === 'ja'
                        ? option.ja || option.vi
                        : option.vi;
                    const value = option.key || option.vi;
                    return (
                      <option key={`sector-${value}`} value={value}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* 5. Loại công việc – chọn bằng popup, hỗ trợ chọn loại cha/con */}
              <div>
                <label className={fieldLabelClass} style={{ color: '#111827' }}>
                  {t.jobTypeLabel || uiText('Loại công việc', 'Job type', '職種')} <span style={{ color: '#ef4444' }}>*</span>
                  <span className="text-gray-500 font-normal ml-1">({t.pleaseSelect || 'Chọn 1 option'})</span>
                </label>
                <button
                  type="button"
                  onClick={() => { setSelectedJobTypeParentId(null); setShowJobTypeModal(true); }}
                  className="w-full px-3 py-2 border rounded-lg text-xs flex items-center justify-between"
                  style={{
                    borderColor: errors.categoryId ? '#ef4444' : '#d1d5db',
                    outline: 'none',
                    backgroundColor: 'white'
                  }}
                >
                  <span className="truncate text-left" style={{ color: formData.categoryId ? '#111827' : '#9ca3af' }}>
                    {(() => {
                      const selected = categories.find(c => String(c.id) === String(formData.categoryId));
                      if (selected) return pickByLanguage(selected, 'name');
                      return t.jobCategorySelectPlaceholder || t.pleaseSelect || 'Chọn loại công việc';
                    })()}
                  </span>
                  <span className="ml-2 text-gray-400 text-xs">
                    ▼
                  </span>
                </button>
                {errors.categoryId && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.categoryId}</p>}
              </div>

              {/* 6. Hình thức tuyển dụng + Tư cách lưu trú */}
              <div className={twoColGridClass}>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {t.jobRecruitmentTypeLabel || 'Hình thức tuyển dụng'} <span className="text-gray-500 font-normal">({t.jobRecruitmentTypePlaceholder || 'Chọn option nhân viên chính thức/hợp đồng...'})</span>
                  </label>
                  <select
                    name="recruitmentType"
                    value={formData.recruitmentType}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">{t.jobRecruitmentTypePlaceholder || 'Chọn'}</option>
                    <option value="1">{t.jobRecruitmentTypeOption1 || 'Nhân viên chính thức'}</option>
                    <option value="2">{t.jobRecruitmentTypeOption2 || 'Nhân viên hợp đồng có thời hạn'}</option>
                    <option value="3">{t.jobRecruitmentTypeOption3 || 'Nhân viên phái cử'}</option>
                    <option value="4">{t.jobRecruitmentTypeOption4 || 'Nhân viên bán thời gian'}</option>
                    <option value="5">{t.jobRecruitmentTypeOption5 || 'Hợp đồng uỷ thác'}</option>
                  </select>
                </div>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {languageTab === 'jp' ? '在留資格' : languageTab === 'en' ? 'Residence status' : 'Tư cách lưu trú'}
                  </label>
                  <input type="hidden" name="numberOfHires" value={formData.numberOfHires || ''} />
                  <input type="hidden" name="numberOfHiresEn" value={formData.numberOfHiresEn || ''} />
                  <input type="hidden" name="numberOfHiresJp" value={formData.numberOfHiresJp || ''} />
                  <div className="relative" ref={residenceStatusDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setIsResidenceStatusOpen((prev) => !prev)}
                      className="flex w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 py-2 text-left text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <span className="truncate" style={{ color: '#111827' }}>
                        {Array.isArray(formData.residenceStatuses) && formData.residenceStatuses.length > 0
                          ? formData.residenceStatuses.length === 1
                            ? ((() => {
                                const map = {
                                  engineer: languageTab === 'jp' ? '技術・人文知識・国際業務' : languageTab === 'en' ? 'Engineer / Specialist in Humanities / International Services' : 'Visa kỹ sư / tri thức nhân văn / nghiệp vụ quốc tế',
                                  ssw: languageTab === 'jp' ? '特定技能' : languageTab === 'en' ? 'Specified Skilled Worker' : 'Visa kỹ năng đặc định',
                                  student: languageTab === 'jp' ? '留学' : languageTab === 'en' ? 'Student Visa' : 'Visa du học',
                                  pr: languageTab === 'jp' ? '永住者' : languageTab === 'en' ? 'Permanent Resident' : 'Visa vĩnh trú',
                                  spouse: languageTab === 'jp' ? '日本人の配偶者等' : languageTab === 'en' ? 'Spouse or Child of Japanese National' : 'Visa vợ/chồng người Nhật',
                                  ltr: languageTab === 'jp' ? '定住者' : languageTab === 'en' ? 'Long-term Resident' : 'Visa cư trú dài hạn',
                                  other: languageTab === 'jp' ? 'その他' : languageTab === 'en' ? 'Other' : 'Khác',
                                  hsp: languageTab === 'jp' ? '高度専門職' : languageTab === 'en' ? 'Highly Skilled Professional' : 'Visa lao động trình độ cao',
                                  labor_skill: languageTab === 'jp' ? '技能実習' : languageTab === 'en' ? 'Technical Intern Training' : 'Visa thực tập sinh kỹ năng',
                                  titp: languageTab === 'jp' ? '技能実習' : languageTab === 'en' ? 'Technical Intern Training' : 'Visa thực tập sinh kỹ năng',
                                  dependent: languageTab === 'jp' ? '家族滞在' : languageTab === 'en' ? 'Dependent Visa' : 'Visa gia đình (phụ thuộc)',
                                  short: languageTab === 'jp' ? '短期滞在' : languageTab === 'en' ? 'Short-term Stay' : 'Visa ngắn hạn',
                                  ict: languageTab === 'jp' ? '企業内転勤' : languageTab === 'en' ? 'Intra-company Transferee' : 'Visa chuyển công tác nội bộ',
                                  entertainer: languageTab === 'jp' ? '興行' : languageTab === 'en' ? 'Entertainer / Entertainment' : 'Visa biểu diễn / giải trí',
                                  prspouse: languageTab === 'jp' ? '永住者の配偶者等' : languageTab === 'en' ? 'Spouse or Child of Permanent Resident' : 'Visa vợ/chồng của người vĩnh trú',
                                  no_requirement: languageTab === 'jp' ? '不要' : languageTab === 'en' ? 'No requirement' : 'Không yêu cầu',
                                };
                                return map[formData.residenceStatuses[0]] || formData.residenceStatuses[0];
                              })())
                            : uiText(`${formData.residenceStatuses.length} mục đã chọn`, `${formData.residenceStatuses.length} selected`, `${formData.residenceStatuses.length}件選択済み`)
                          : (t.selectLabel || uiText('Chọn', 'Select', '選択'))}
                      </span>
                      <span className="ml-2 text-gray-400">▾</span>
                    </button>
                    {isResidenceStatusOpen && (
                      <div className="absolute left-0 top-full z-20 mt-1 w-full rounded-lg border border-gray-300 bg-white shadow-lg">
                        <div className="max-h-64 overflow-y-auto py-1 text-xs">
                          {[
                            { value: 'student', vi: 'Visa du học', en: 'Student Visa', jp: '留学' },
                            { value: 'engineer', vi: 'Visa kỹ sư / tri thức nhân văn / nghiệp vụ quốc tế', en: 'Engineer / Specialist in Humanities / International Services', jp: '技術・人文知識・国際業務' },
                            { value: 'ssw', vi: 'Visa kỹ năng đặc định', en: 'Specified Skilled Worker', jp: '特定技能' },
                            { value: 'labor_skill', vi: 'Visa kỹ năng (lao động tay nghề)', en: 'Skilled Worker', jp: '技能' },
                            { value: 'hsp', vi: 'Visa lao động trình độ cao', en: 'Highly Skilled Professional', jp: '高度専門職' },
                            { value: 'ict', vi: 'Visa chuyển công tác nội bộ', en: 'Intra-company Transferee', jp: '企業内転勤' },
                            { value: 'entertainer', vi: 'Visa biểu diễn / giải trí', en: 'Entertainer', jp: '興行' },
                            { value: 'titp', vi: 'Visa thực tập sinh kỹ năng', en: 'Technical Intern Training', jp: '技能実習' },
                            { value: 'dependent', vi: 'Visa gia đình (phụ thuộc)', en: 'Dependent Visa', jp: '家族滞在' },
                            { value: 'spouse', vi: 'Visa vợ/chồng người Nhật', en: 'Spouse or Child of Japanese National', jp: '日本人の配偶者等' },
                            { value: 'prspouse', vi: 'Visa vợ/chồng của người vĩnh trú', en: 'Spouse or Child of Permanent Resident', jp: '永住者の配偶者等' },
                            { value: 'ltr', vi: 'Visa cư trú dài hạn', en: 'Long-term Resident', jp: '定住者' },
                            { value: 'pr', vi: 'Visa vĩnh trú', en: 'Permanent Resident', jp: '永住者' },
                            { value: 'short', vi: 'Visa ngắn hạn', en: 'Temporary Visitor', jp: '短期滞在' },
                            { value: 'no_requirement', vi: 'Không yêu cầu', en: 'No requirement', jp: '不要' }
                          ].map((opt, index) => {
                            const selected = Array.isArray(formData.residenceStatuses) && formData.residenceStatuses.includes(opt.value);
                            const label = languageTab === 'jp' ? opt.jp : languageTab === 'en' ? opt.en : opt.vi;
                            const displayIndex = index + 1;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setFormData((prev) => {
                                    const current = Array.isArray(prev.residenceStatuses) ? prev.residenceStatuses : [];
                                    const next = current.includes(opt.value)
                                      ? current.filter((v) => v !== opt.value)
                                      : [...current, opt.value];
                                    return {
                                      ...prev,
                                      residenceStatuses: next,
                                      residenceStatus: JSON.stringify(next),
                                      residenceStatusEn: JSON.stringify(next),
                                      residenceStatusJp: JSON.stringify(next),
                                    };
                                  });
                                  setIsResidenceStatusOpen(false);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-gray-50"
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  readOnly
                                  className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                                />
                                <span>{`${displayIndex}. ${label}`}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  {Array.isArray(formData.residenceStatuses) && formData.residenceStatuses.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {formData.residenceStatuses.map((value) => {
                        const labelMap = {
                          engineer: languageTab === 'jp' ? '技術・人文知識・国際業務' : languageTab === 'en' ? 'Engineer/Specialist in Humanities/International Services' : 'Visa kỹ sư / tri thức nhân văn / nghiệp vụ quốc tế',
                          ssw: languageTab === 'jp' ? '特定技能' : languageTab === 'en' ? 'Specified Skilled Worker' : 'Visa kỹ năng đặc định',
                          student: languageTab === 'jp' ? '留学' : languageTab === 'en' ? 'Student' : 'Visa du học',
                          pr: languageTab === 'jp' ? '永住者' : languageTab === 'en' ? 'Permanent resident' : 'Vĩnh trú',
                          spouse: languageTab === 'jp' ? '日本人の配偶者等' : languageTab === 'en' ? 'Spouse of Japanese national' : 'Vợ/chồng người Nhật',
                          ltr: languageTab === 'jp' ? '定住者' : languageTab === 'en' ? 'Long-term Resident' : 'Visa định trú',
                          other: languageTab === 'jp' ? 'その他' : languageTab === 'en' ? 'Other' : 'Khác',
                          hsp: languageTab === 'jp' ? '高度専門職' : languageTab === 'en' ? 'Highly Skilled Professional' : 'Visa chuyên gia trình độ cao',
                          labor_skill: languageTab === 'jp' ? '技能実習' : languageTab === 'en' ? 'Technical Intern Training' : 'Visa lao động kỹ năng',
                          titp: languageTab === 'jp' ? '技能実習' : languageTab === 'en' ? 'Technical Intern Training' : 'Thực tập sinh kỹ năng',
                          dependent: languageTab === 'jp' ? '家族滞在' : languageTab === 'en' ? 'Dependent' : 'Visa phụ thuộc gia đình',
                          short: languageTab === 'jp' ? '短期滞在' : languageTab === 'en' ? 'Short-term stay' : 'Visa ngắn hạn',
                          ict: languageTab === 'jp' ? '企業内転勤' : languageTab === 'en' ? 'Intra-company Transferee' : 'Chuyển công tác nội bộ',
                          entertainer: languageTab === 'jp' ? '興行' : languageTab === 'en' ? 'Entertainer / Entertainment' : 'Biểu diễn / giải trí',
                          prspouse: languageTab === 'jp' ? '永住者の配偶者等' : languageTab === 'en' ? 'Spouse of Permanent Resident' : 'Vợ/chồng thường trú nhân',
                          no_requirement: languageTab === 'jp' ? '不要' : languageTab === 'en' ? 'No requirement' : 'Không yêu cầu',
                        };
                        return (
                          <span key={value} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-1 text-blue-700">
                            <span>{labelMap[value] || value}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setFormData((prev) => {
                                  const current = Array.isArray(prev.residenceStatuses) ? prev.residenceStatuses : [];
                                  const next = current.filter((v) => v !== value);
                                  return {
                                    ...prev,
                                    residenceStatuses: next,
                                    residenceStatus: JSON.stringify(next),
                                    residenceStatusEn: JSON.stringify(next),
                                    residenceStatusJp: JSON.stringify(next),
                                  };
                                });
                                setIsResidenceStatusOpen(false);
                              }}
                              className="font-bold text-blue-500"
                            >
                              ×
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* 7. Số lượng tuyển dụng — dropdown, lưu vào workingLocations[0].numberOfHires */}
              <div>
                <label className={fieldLabelClass} style={{ color: '#111827' }}>
                  {t.numberOfRecruitsLabel || uiText('Số lượng tuyển dụng', 'Number of hires', '採用人数')}
                </label>
                <select
                  value={formData.numberOfHires || getWorkingLocationsNumberOfHires(workingLocations)}
                  onChange={(e) => {
                    const v = normalizeNumberOfHiresStored(e.target.value);
                    setFormData((prev) => ({
                      ...prev,
                      numberOfHires: v,
                      numberOfHiresEn: v,
                      numberOfHiresJp: v,
                    }));
                    setWorkingLocations((prev) => {
                      const next = Array.isArray(prev) && prev.length > 0 ? prev.map((wl) => ({ ...wl, numberOfHires: v })) : [{ location: '', country: '', numberOfHires: v }];
                      return next;
                    });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t.addJobSelect || uiText('Chọn', 'Select', '選択')}</option>
                  {(() => {
                    const cur = getWorkingLocationsNumberOfHires(workingLocations);
                    const extra =
                      cur && !NUMBER_OF_HIRES_OPTION_VALUES.includes(cur)
                        ? [{ value: cur, label: cur }]
                        : [];
                    const standard = NUMBER_OF_HIRES_OPTION_VALUES.map((v) => ({
                      value: v,
                      label: getNumberOfHiresDisplayLabel(v, languageTab),
                    }));
                    return [...standard, ...extra].map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ));
                  })()}
                </select>
              </div>

              {/* 8. Điểm nổi bật (Chọn option như file JD template) */}
              <div>
                <label className={fieldLabelClass} style={{ color: '#111827' }}>
                  {t.jobHighlightsLabel || uiText('Điểm nổi bật của công việc', 'Job highlights', '求人のハイライト')} <span className="text-gray-500 font-normal">({t.jobHighlightsHint || uiText('Chọn option...', 'Select options...', 'オプションを選択...')})</span>
                </label>
                <div className="flex flex-wrap gap-1">
                  {JOB_HIGHLIGHT_OPTIONS.map((opt) => {
                    const label = getHighlightLabel(opt.key);
                    const selected = highlightKeys.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          syncHighlightsToForm((prev) =>
                            prev.includes(opt.key)
                              ? prev.filter((k) => k !== opt.key)
                              : [...prev, opt.key]
                          )
                        }
                        className="px-2 py-1 rounded-full text-[11px] border transition-colors"
                        style={{
                          backgroundColor: selected ? '#2563eb' : '#f3f4f6',
                          color: selected ? '#ffffff' : '#374151',
                          borderColor: selected ? '#2563eb' : '#e5e7eb',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slug (kỹ thuật, ẩn gọn) */}
              <div>
                <label className={fieldLabelClass} style={{ color: '#111827' }}>
                  {t.slugLabel || 'Slug'} <span style={{ color: '#ef4444' }}>*</span>
                  <span className="text-[10px] ml-2" style={{ color: '#6b7280' }}>
                    {t.slugAutoFromTitleHint || uiText('(Tự động tạo từ tiêu đề)', '(Auto-generated from title)', '（タイトルから自動生成）')}
                  </span>
                </label>
                <input
                  type="text"
                  name="slug"
                  value={formData.slug}
                  onChange={handleInputChange}
                  placeholder="VD: software-engineer-react-nodejs-developer"
                  required
                  className={fieldInputClass}
                  style={{
                    borderColor: errors.slug ? '#ef4444' : '#d1d5db',
                    outline: 'none'
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#2563eb';
                    e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = errors.slug ? '#ef4444' : '#d1d5db';
                    e.target.style.boxShadow = 'none';
                  }}
                />
                {errors.slug && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.slug}</p>}
              </div>
            </div>
          </div>

          {/* Chi tiết tuyển dụng — gộp chung mục 9–28 */}
          <div className={sectionCardClass} style={{ borderColor: '#e5e7eb' }}>
            <h2 className={sectionTitleClass} style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <Users className="w-4 h-4 text-blue-600" />
              {uiText('Chi tiết tuyển dụng', 'Recruitment details', '採用詳細')}
            </h2>
            <div className="space-y-4">
          {/* 9. Mô tả công việc */}
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-1">
              {t.jobDescriptionLabel || 'Mô tả công việc'} <span className="text-gray-500 font-normal">(Điền text)</span>
            </label>
            {languageTab === 'vi' && (
              <textarea name="description" value={formData.description} onChange={handleInputChange} placeholder={uiText('Mô tả chi tiết về công việc...', 'Detailed job description...', '仕事内容の詳細...')} rows="14" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y" />
            )}
            {languageTab === 'en' && (
              <textarea name="descriptionEn" value={formData.descriptionEn} onChange={handleInputChange} placeholder="Job description in English" rows="14" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y" />
            )}
            {languageTab === 'jp' && (
              <textarea name="descriptionJp" value={formData.descriptionJp} onChange={handleInputChange} placeholder="求人票の仕事内容（日本語）" rows="14" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y" />
            )}
          </div>
          {/* 11. Điều kiện bắt buộc + 12. Điều kiện ưu tiên — cùng state requirements */}
          {/* 11. Điều kiện bắt buộc + 12. Điều kiện ưu tiên — cùng state requirements */}
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-2">
              {t.jobRequiredConditionsLabel || uiText('Điều kiện ứng tuyển bắt buộc', 'Required application conditions', '必須応募条件')}
            </label>
            {/* Chọn nhanh điều kiện (bố cục dọc, đồng bộ nhãn với form JD) — chọn option là tự thêm vào danh sách */}
            <div className="mb-3 p-3 rounded-lg border border-gray-200 bg-gray-50/50 space-y-3">
              <span className="text-[10px] font-medium text-gray-700 block mb-2">{uiText('Điều kiện có sẵn (chọn để thêm):', 'Available conditions (select to add):', '利用可能な条件（選択して追加）:')}</span>
              <div className="space-y-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-700">{uiText('Trình độ tiếng Nhật', 'Japanese level', '日本語レベル')}</label>
                  <select
                    value={presetJapanese}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPresetJapanese(val);
                      const isFromPreset = (r) => r.type === 'language' && JAPANESE_LEVEL_OPTIONS.some((o) => r.content === o.vi || r.contentEn === o.en || r.contentJp === o.jp);
                      if (val) {
                        const opt = JAPANESE_LEVEL_OPTIONS.find((o) => o.value === val);
                        if (opt) setRequirements((prev) => [...prev.filter((r) => !isFromPreset(r)), { content: opt.vi, contentEn: opt.en, contentJp: opt.jp, type: 'language', status: 'required' }]);
                      } else setRequirements((prev) => prev.filter((r) => !isFromPreset(r)));
                    }}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">{uiText('— Chọn —', '— Select —', '— 選択 —')}</option>
                    {JAPANESE_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{languageTab === 'vi' ? opt.vi : languageTab === 'en' ? opt.en : opt.jp}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-700">{uiText('Số năm kinh nghiệm theo vị trí', 'Years of experience by position', '職種別の経験年数')}</label>
                  <select
                    value={presetExperience}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPresetExperience(val);
                      const isFromPreset = (r) => r.type === 'experience' && EXPERIENCE_YEARS_OPTIONS.some((o) => r.content === o.vi || r.contentEn === o.en || r.contentJp === o.jp);
                      if (val) {
                        const opt = EXPERIENCE_YEARS_OPTIONS.find((o) => o.value === val);
                        if (opt) setRequirements((prev) => [...prev.filter((r) => !isFromPreset(r)), { content: opt.vi, contentEn: opt.en, contentJp: opt.jp, type: 'experience', status: 'required' }]);
                      } else setRequirements((prev) => prev.filter((r) => !isFromPreset(r)));
                    }}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">{uiText('— Chọn —', '— Select —', '— 選択 —')}</option>
                    {EXPERIENCE_YEARS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{languageTab === 'vi' ? opt.vi : languageTab === 'en' ? opt.en : opt.jp}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-700">{uiText('Bằng lái xe', 'Driver\'s license', '運転免許')}</label>
                  <select
                    value={presetDriver}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPresetDriver(val);
                      const isFromPreset = (r) => r.type === 'certification' && DRIVER_LICENSE_OPTIONS.some((o) => r.content === o.vi || r.contentEn === o.en || r.contentJp === o.jp);
                      if (val) {
                        const opt = DRIVER_LICENSE_OPTIONS.find((o) => o.value === val);
                        if (opt) setRequirements((prev) => [...prev.filter((r) => !isFromPreset(r)), { content: opt.vi, contentEn: opt.en, contentJp: opt.jp, type: 'certification', status: 'required' }]);
                      } else setRequirements((prev) => prev.filter((r) => !isFromPreset(r)));
                    }}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">{uiText('— Chọn —', '— Select —', '— 選択 —')}</option>
                    {DRIVER_LICENSE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{languageTab === 'vi' ? opt.vi : languageTab === 'en' ? opt.en : opt.jp}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-gray-500">{uiText('Loại: technique, experience, language, certification', 'Type: technique, experience, language, certification', '種別: technique, experience, language, certification')}</span>
              <button
                type="button"
                onClick={() => setRequirements([
                  ...requirements,
                  { content: '', contentEn: '', contentJp: '', type: 'technique', status: 'required' }
                ])}
                className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> {t.jobRequirementAdd || 'Thêm yêu cầu'}
              </button>
            </div>
            <div className="space-y-2 mb-3">
              {requirements.filter(r => r.type === 'technique' || r.type === 'experience' || r.type === 'language' || r.type === 'certification' || !r.type).map((req) => {
                const index = requirements.indexOf(req);
                return (
                  <div key={index} className="p-2 border border-gray-200 rounded-lg space-y-2">
                    <div className="space-y-1">
                      {languageTab === 'vi' && <textarea placeholder={t.jobRequirementContentPlaceholder || 'Nội dung yêu cầu...'} value={req.content} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].content = e.target.value; setRequirements(newReqs); }} rows="2" className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />}
                      {languageTab === 'en' && <textarea placeholder="Requirement in English" value={req.contentEn || ''} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].contentEn = e.target.value; setRequirements(newReqs); }} rows="2" className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />}
                      {languageTab === 'jp' && <textarea placeholder="応募条件（日本語）" value={req.contentJp || ''} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].contentJp = e.target.value; setRequirements(newReqs); }} rows="2" className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />}
                    </div>
                    <div className="flex gap-2 items-center flex-wrap">
                      <select value={req.type || ''} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].type = e.target.value; setRequirements(newReqs); }} className="px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option value="">{t.jobRequirementTypePlaceholder || 'Chọn loại'}</option>
                        <option value="technique">{t.jobRequirementTypeTechnique || 'Kỹ thuật'}</option>
                        <option value="experience">{t.jobRequirementTypeExperience || 'Kinh nghiệm'}</option>
                        <option value="language">{t.jobRequirementTypeLanguage || 'Ngôn ngữ'}</option>
                        <option value="certification">{t.jobRequirementTypeCertification || 'Chứng chỉ'}</option>
                      </select>
                      <select value={req.status || ''} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].status = e.target.value; setRequirements(newReqs); }} className="px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option value="">{t.jobRequirementStatusPlaceholder || 'Trạng thái'}</option>
                        <option value="required">{t.jobRequirementStatusRequired || 'Bắt buộc'}</option>
                        <option value="optional">{t.jobRequirementStatusOptional || 'Tùy chọn'}</option>
                      </select>
                      <button type="button" onClick={() => setRequirements(requirements.filter((_, i) => i !== index))} className="p-1.5 text-red-500 hover:text-red-700"><X className="w-3 h-3" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
            <label className="block text-xs font-semibold text-gray-900 mb-2 mt-3">
              {t.jobPreferredConditionsLabel || uiText('Điều kiện ưu tiên', 'Preferred conditions', '歓迎条件')}
            </label>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-gray-500">{uiText('Loại: education / skill / other', 'Type: education / skill / other', '種別: education / skill / other')}</span>
              <button type="button" onClick={() => setRequirements([...requirements, { content: '', contentEn: '', contentJp: '', type: 'education', status: 'preferred' }])} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1">
                <Plus className="w-3 h-3" /> {t.jobRequirementAdd || 'Thêm điều kiện ưu tiên'}
              </button>
            </div>
            {requirements.filter(r => r.type === 'education' || r.type === 'skill' || r.type === 'other').map((req) => {
              const index = requirements.indexOf(req);
              return (
                <div key={`pref-${index}`} className="mb-2 p-2 border border-gray-200 rounded-lg space-y-2">
                  <div className="space-y-1">
                    {languageTab === 'vi' && <textarea placeholder={t.jobRequirementContentPlaceholder || 'Nội dung...'} value={req.content} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].content = e.target.value; setRequirements(newReqs); }} rows="2" className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />}
                    {languageTab === 'en' && <textarea placeholder="Preferred in English" value={req.contentEn || ''} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].contentEn = e.target.value; setRequirements(newReqs); }} rows="2" className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />}
                    {languageTab === 'jp' && <textarea placeholder="歓迎条件（日本語）" value={req.contentJp || ''} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].contentJp = e.target.value; setRequirements(newReqs); }} rows="2" className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />}
                  </div>
                  <div className="flex gap-2 items-center">
                    <select value={req.type || ''} onChange={(e) => { const newReqs = [...requirements]; newReqs[index].type = e.target.value; setRequirements(newReqs); }} className="px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600">
                      <option value="education">{t.jobRequirementTypeEducation || 'Học vấn'}</option>
                      <option value="skill">{t.jobRequirementTypeSkill || 'Kỹ năng'}</option>
                      <option value="other">{t.jobRequirementTypeOther || 'Khác'}</option>
                    </select>
                    <button type="button" onClick={() => setRequirements(requirements.filter((_, i) => i !== index))} className="p-1.5 text-red-500 hover:text-red-700"><X className="w-3 h-3" /></button>
                  </div>
                </div>
              );
            })}
          </div>
          {/* Salary & Commission (13–17) */}
          <div className="rounded-lg p-3 border border-gray-200 bg-gray-50/50">
            <h3 className="text-xs font-bold mb-3 flex items-center gap-2 pb-2 border-b border-gray-200">
              <DollarSign className="w-3.5 h-3.5 text-blue-600" />
              {t.jobSectionSalaryCommission || 'Lương'}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-1">
                  {t.jobSalaryCurrencyLabel || 'Đơn vị tiền tệ'}
                </label>
                <select
                  value={formData.salaryCurrency || 'JPY'}
                  onChange={(e) => setFormData({ ...formData, salaryCurrency: e.target.value })}
                  className="w-full max-w-xs px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {JOB_SALARY_CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              {/* Salary Ranges */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobSalaryLabel || 'Mức lương'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setSalaryRanges([...salaryRanges, { salaryRange: '', salaryRangeEn: '', salaryRangeJp: '', type: '' }])}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobSalaryAdd || 'Thêm mức lương'}
                  </button>
                </div>
                {salaryRanges.map((sr, index) => (
                  <div key={index} className="mb-2 p-2 border border-gray-200 rounded-lg">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder={t.jobSalaryPlaceholder || 'Mức lương (VD: 500-700万円)'}
                        value={languageTab === 'vi' ? (sr.salaryRange || '') : languageTab === 'en' ? (sr.salaryRangeEn || '') : (sr.salaryRangeJp || '')}
                        onChange={(e) => {
                          const newRanges = [...salaryRanges];
                          if (languageTab === 'vi') newRanges[index].salaryRange = e.target.value;
                          else if (languageTab === 'en') newRanges[index].salaryRangeEn = e.target.value;
                          else newRanges[index].salaryRangeJp = e.target.value;
                          setSalaryRanges(newRanges);
                        }}
                        className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <div className="flex gap-1">
                        <select
                          value={sr.type || ''}
                          onChange={(e) => {
                            const newRanges = [...salaryRanges];
                            newRanges[index].type = e.target.value;
                            setSalaryRanges(newRanges);
                          }}
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                        >
                          <option value="">{t.jobSalaryTypePlaceholder || 'Chọn loại'}</option>
                          <option value="yearly">{t.salaryTypeYearly || 'Thu nhập năm'}</option>
                          <option value="monthly">{t.salaryTypeMonthly || 'Lương tháng'}</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => setSalaryRanges(salaryRanges.filter((_, i) => i !== index))}
                          className="p-1.5 text-red-500 hover:text-red-700"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Salary Range Details */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobSalaryDetailLabel || 'Chi tiết mức lương'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSalaryRangeDetails([
                        ...salaryRangeDetails,
                        { content: '', contentEn: '', contentJp: '' }
                      ])
                    }
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobSalaryDetailAdd || 'Thêm chi tiết'}
                  </button>
                </div>
                {salaryRangeDetails.map((srd, index) => (
                  <div key={index} className="mb-3 space-y-1">
                    <div className="flex gap-2">
                      {languageTab === 'vi' && (
                        <textarea
                          placeholder={t.jobSalaryDetailPlaceholder || uiText('Chi tiết mức lương...', 'Salary details...', '給与の詳細...')}
                          value={srd.content}
                          onChange={(e) => {
                            const newDetails = [...salaryRangeDetails];
                            newDetails[index].content = e.target.value;
                            setSalaryRangeDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'en' && (
                        <textarea
                          placeholder="Salary details in English"
                          value={srd.contentEn || ''}
                          onChange={(e) => {
                            const newDetails = [...salaryRangeDetails];
                            newDetails[index].contentEn = e.target.value;
                            setSalaryRangeDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'jp' && (
                        <textarea
                          placeholder="給与詳細（日本語）"
                          value={srd.contentJp || ''}
                          onChange={(e) => {
                            const newDetails = [...salaryRangeDetails];
                            newDetails[index].contentJp = e.target.value;
                            setSalaryRangeDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setSalaryRangeDetails(
                            salaryRangeDetails.filter((_, i) => i !== index)
                          )
                        }
                        className="p-1.5 text-red-500 hover:text-red-700 self-start"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className={twoColGridClass}>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                    {t.jobBonusLabel || 'Thưởng'}
                  </label>
                  {languageTab === 'vi' && (
                    <input
                      type="text"
                      name="bonus"
                      value={formData.bonus}
                      onChange={handleInputChange}
                      placeholder={uiText('VD: 2 lần/năm, tối đa 198万円', 'E.g.: twice a year, up to 198万円', '例: 年2回、最大198万円')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                  {languageTab === 'en' && (
                    <input
                      type="text"
                      name="bonusEn"
                      value={formData.bonusEn}
                      onChange={handleInputChange}
                      placeholder="Bonus details in English"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                  {languageTab === 'jp' && (
                    <input
                      type="text"
                      name="bonusJp"
                      value={formData.bonusJp}
                      onChange={handleInputChange}
                      placeholder="賞与の詳細（日本語）"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                    {t.jobSalaryReviewLabel || 'Đánh giá lương'}
                  </label>
                  {languageTab === 'vi' && (
                    <input
                      type="text"
                      name="salaryReview"
                      value={formData.salaryReview}
                      onChange={handleInputChange}
                      placeholder={uiText('VD: Hàng năm', 'E.g.: Annually', '例: 年1回')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                  {languageTab === 'en' && (
                    <input
                      type="text"
                      name="salaryReviewEn"
                      value={formData.salaryReviewEn}
                      onChange={handleInputChange}
                      placeholder="Salary review details in English"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                  {languageTab === 'jp' && (
                    <input
                      type="text"
                      name="salaryReviewJp"
                      value={formData.salaryReviewJp}
                      onChange={handleInputChange}
                      placeholder="昇給に関する詳細（日本語）"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                </div>
              </div>

              {/* Commission Type */}

            </div>
          </div>

          {/* Location (19–20) */}
          <div className="rounded-lg p-3 border border-gray-200 bg-gray-50/50">
            <h3 className="text-xs font-bold mb-3 flex items-center gap-2 pb-2 border-b border-gray-200">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              {t.jobSectionLocation || t.workLocation || 'Địa điểm làm việc'}
            </h3>
             <div className="space-y-3">
              {/* Quick Select: Country and Provinces */}
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.quickSelectWorkLocation || 'Chọn nhanh địa điểm làm việc'}
                </label>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      {t.selectCountryLabel || 'Chọn quốc gia'}
                    </label>
                    <select
                      value={selectedCountry}
                      onChange={(e) => {
                        setSelectedCountry(e.target.value);
                        setShowLocationModal(false);
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">{t.selectCountryPlaceholder || '-- Chọn quốc gia --'}</option>
                      <option value="Vietnam">{language === 'ja' ? 'ベトナム' : language === 'en' ? 'Vietnam' : 'Việt Nam'}</option>
                      <option value="Japan">{language === 'ja' ? '日本' : language === 'en' ? 'Japan' : 'Nhật Bản'}</option>
                      <option value="Other">{t.countryOtherOption || 'Khác (Nhập tùy chỉnh)'}</option>
                    </select>
                  </div>

                  {(selectedCountry === 'Vietnam' || selectedCountry === 'Japan') && (
                    <button
                      type="button"
                      onClick={() => setShowLocationModal(true)}
                      className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 border border-blue-600 text-blue-600 hover:bg-blue-50"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      {selectedCountry === 'Vietnam'
                        ? (t.selectProvincesLabel || 'Chọn tỉnh/thành phố')
                        : (languageTab === 'jp' ? '地域・都道府県・市区町村を選択' : languageTab === 'en' ? 'Select region, prefecture, city/ward' : 'Chọn vùng, tỉnh/thành, quận/huyện')}
                    </button>
                  )}
                  
                  {selectedCountry === 'Other' && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        {t.customLocationLabel || 'Nhập địa điểm tùy chỉnh'}
                      </label>
                      <button
                        type="button"
                        onClick={() => setWorkingLocations([...workingLocations, { location: '', country: '' }])}
                        className="w-full px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:border-blue-600 hover:text-blue-600 transition-colors flex items-center justify-center gap-2"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.customLocationAddButton || 'Thêm địa điểm tùy chỉnh'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Popup chọn địa điểm (Việt Nam / Nhật Bản) */}
              {showLocationModal && (selectedCountry === 'Vietnam' || selectedCountry === 'Japan') && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowLocationModal(false)}>
                  <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-between p-3 border-b border-gray-200">
                      <h3 className="text-sm font-semibold text-gray-900">
                        {selectedCountry === 'Vietnam'
                          ? (t.selectProvincesLabel || 'Chọn tỉnh/thành phố (có thể chọn nhiều)')
                          : (languageTab === 'jp' ? '地域・都道府県・市区町村を選択' : languageTab === 'en' ? 'Select region, prefecture, city/ward' : 'Chọn vùng, tỉnh/thành, quận/huyện')}
                      </h3>
                      <button type="button" onClick={() => setShowLocationModal(false)} className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-3 overflow-y-auto flex-1">
                      {selectedCountry === 'Vietnam' && (
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-gray-600">{t.selectProvincesLabel || 'Chọn tỉnh/thành phố (có thể chọn nhiều)'}</span>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => { const existing = new Set(workingLocations.map((wl) => `${wl.location}_${wl.country}`)); const toAdd = countryProvincesData.Vietnam.filter((p) => !existing.has(`${p}_Vietnam`)).map((province) => ({ location: province, country: 'Vietnam' })); setWorkingLocations((prev) => [...prev, ...toAdd]); }} className="text-[10px] text-blue-600 hover:text-blue-700 font-medium">{t.selectAll || 'Chọn tất cả'}</button>
                              <button type="button" onClick={() => setWorkingLocations((prev) => prev.filter((wl) => wl.country !== 'Vietnam'))} className="text-[10px] text-gray-600 hover:text-gray-700 font-medium">{t.clearAll || 'Bỏ chọn tất cả'}</button>
                            </div>
                          </div>
                          <div className="max-h-[60vh] overflow-y-auto border border-gray-200 rounded-lg p-2 bg-white">
                            <div className="grid grid-cols-2 gap-2">
                              {countryProvincesData.Vietnam.map((province) => {
                                const isSelected = workingLocations.some((wl) => wl.country === 'Vietnam' && wl.location === province);
                                return (
                                  <label key={province} className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={!!isSelected}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          if (!workingLocations.some((wl) => wl.location === province && wl.country === 'Vietnam'))
                                            setWorkingLocations((prev) => [...prev, { location: province, country: 'Vietnam' }]);
                                        } else {
                                          setWorkingLocations((prev) => prev.filter((wl) => !(wl.location === province && wl.country === 'Vietnam')));
                                        }
                                      }}
                                      className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                                    />
                                    <span className="text-xs text-gray-700">{province}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedCountry === 'Japan' && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="block text-xs font-medium text-gray-700">{languageTab === 'jp' ? '地域を選択' : languageTab === 'en' ? 'Select region' : 'Chọn vùng'}</label>
                                <button
                                  type="button"
                                  disabled={bulkJapanAdding}
                                  onClick={() =>
                                    upsertManyJapanWorkingLocations(
                                      JAPAN_REGIONS.map((reg) => createAddJobJapanRegionEntry(reg, languageTab)),
                                      true
                                    )
                                  }
                                  className="text-[10px] text-blue-600 hover:text-blue-700 font-medium disabled:text-gray-400"
                                >
                                  {languageTab === 'jp' ? 'すべて' : languageTab === 'en' ? 'Select all' : 'Chọn tất cả'}
                                </button>
                              </div>
                              <div className="max-h-[50vh] overflow-y-auto border border-gray-200 rounded-lg p-1.5 bg-white">
                                {JAPAN_REGIONS.map((reg) => {
                                  const regionEntry = createAddJobJapanRegionEntry(reg, languageTab);
                                  const selectedJapanIds = new Set(
                                    workingLocations
                                      .filter((wl) => wl.country === 'Japan')
                                      .map((wl) => wl.jpId || `${wl.location}_${wl.country}`)
                                  );
                                  const checked = isRegionFullySelected(reg, selectedJapanIds, japanPrefTreeCache);
                                  return (
                                    <label key={reg.id} className="flex items-center gap-2 px-2 py-1.5 rounded text-xs cursor-pointer hover:bg-gray-50">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          setSelectedJapanRegion(reg.id);
                                          setSelectedJapanPrefecture(null);
                                          upsertJapanWorkingLocation(regionEntry, e.target.checked);
                                        }}
                                        className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                                      />
                                      <span
                                        onClick={() => {
                                          setSelectedJapanRegion(reg.id);
                                          setSelectedJapanPrefecture(null);
                                          upsertJapanWorkingLocation(regionEntry, !checked);
                                        }}
                                        className={`flex-1 ${selectedJapanRegion === reg.id ? 'text-blue-800 font-medium' : ''}`}
                                      >
                                        {languageTab === 'jp' ? reg.ja : reg.en}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="block text-xs font-medium text-gray-700">{languageTab === 'jp' ? '都道府県を選択' : languageTab === 'en' ? 'Select prefecture' : 'Chọn tỉnh/thành'}</label>
                                <button
                                  type="button"
                                  disabled={!selectedJapanRegion || bulkJapanAdding}
                                  onClick={() => {
                                    const codes = JAPAN_REGIONS.find((r) => r.id === selectedJapanRegion)?.prefectureCodes || [];
                                    upsertManyJapanWorkingLocations(
                                      codes.map((code) => createAddJobJapanPrefectureEntry(code, languageTab)).filter(Boolean),
                                      true
                                    );
                                  }}
                                  className="text-[10px] text-blue-600 hover:text-blue-700 font-medium disabled:text-gray-400"
                                >
                                  {languageTab === 'jp' ? 'すべて' : languageTab === 'en' ? 'Select all' : 'Chọn tất cả'}
                                </button>
                              </div>
                              <div className="max-h-[50vh] overflow-y-auto border border-gray-200 rounded-lg p-1.5 bg-white">
                                {selectedJapanRegion && JAPAN_REGIONS.find((r) => r.id === selectedJapanRegion)?.prefectureCodes.map((code) => {
                                  const pref = JAPAN_PREFECTURES[code];
                                  if (!pref) return null;
                                  const label = languageTab === 'jp' ? pref.ja : pref.en;
                                  const prefEntry = createAddJobJapanPrefectureEntry(code, languageTab);
                                  const selectedJapanIds = new Set(
                                    workingLocations
                                      .filter((wl) => wl.country === 'Japan')
                                      .map((wl) => wl.jpId || `${wl.location}_${wl.country}`)
                                  );
                                  const checked =
                                    !!prefEntry && isPrefectureFullySelected(code, selectedJapanIds, japanPrefTreeCache);
                                  return (
                                    <label key={code} className="flex items-center gap-2 px-2 py-1.5 rounded text-xs cursor-pointer hover:bg-gray-50">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          setSelectedJapanPrefecture(code);
                                          if (prefEntry) upsertJapanWorkingLocation(prefEntry, e.target.checked);
                                        }}
                                        className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                                      />
                                      <span
                                        onClick={() => {
                                          setSelectedJapanPrefecture(code);
                                          if (prefEntry) upsertJapanWorkingLocation(prefEntry, !checked);
                                        }}
                                        className={`flex-1 ${selectedJapanPrefecture === code ? 'text-blue-800 font-medium' : ''}`}
                                      >
                                        {label}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="block text-xs font-medium text-gray-700">{languageTab === 'jp' ? '市区郡を選択' : languageTab === 'en' ? 'Select city/ward' : 'Chọn quận/huyện'}</label>
                                <button
                                  type="button"
                                  disabled={!selectedJapanPrefecture || japanCitiesLoading || bulkJapanAdding}
                                  onClick={() => {
                                    const prefEntry = createAddJobJapanPrefectureEntry(selectedJapanPrefecture, languageTab);
                                    if (prefEntry) upsertJapanWorkingLocation(prefEntry, true);
                                  }}
                                  className="text-[10px] text-blue-600 hover:text-blue-700 font-medium disabled:text-gray-400"
                                >
                                  {languageTab === 'jp' ? 'すべて' : languageTab === 'en' ? 'Select all' : 'Chọn tất cả'}
                                </button>
                              </div>
                              <div className="max-h-[50vh] overflow-y-auto border border-gray-200 rounded-lg p-1.5 bg-white">
                                {japanCitiesLoading ? <div className="text-xs text-gray-500 p-2">Loading...</div> : (() => {
                                  const { tree } = japanLocationData;
                                  const selectedJapanIds = new Set(
                                    workingLocations
                                      .filter((wl) => wl.country === 'Japan')
                                      .map((wl) => wl.jpId || `${wl.location}_${wl.country}`)
                                  );
                                  const toRomaji = (kana, fallback) => (kana ? kanaToRomaji(kana) : fallback);

                                  const makeLocObj = (nameJa, nameKana) => createAddJobJapanWardEntry(selectedJapanPrefecture, nameJa, nameKana, languageTab);

                                  const allLocs = tree.flatMap((c) => {
                                    if (c.standalone) return [makeLocObj(c.name, c.nameKana)];
                                    return (c.wards || []).map((w) => makeLocObj(w.fullName, w.fullNameKana));
                                  });

                                  const prefEntry = createAddJobJapanPrefectureEntry(selectedJapanPrefecture, languageTab);
                                  const allSelected =
                                    (prefEntry && selectedJapanIds.has(prefEntry.jpId)) ||
                                    (allLocs.length > 0 && allLocs.every((loc) => selectedJapanIds.has(loc.jpId)));
                                  const toggleAll = (checked) => {
                                    if (!prefEntry) return;
                                    const removeIds = new Set(allLocs.map((l) => l.jpId));
                                    if (checked) {
                                      setWorkingLocations((prev) => {
                                        const filtered = prev.filter(
                                          (wl) => wl.country !== 'Japan' || !removeIds.has(wl.jpId || `${wl.location}_${wl.country}`)
                                        );
                                        const exists = filtered.some(
                                          (wl) => wl.country === 'Japan' && wl.jpId === prefEntry.jpId
                                        );
                                        return exists ? filtered : [...filtered, prefEntry];
                                      });
                                    } else {
                                      setWorkingLocations((prev) =>
                                        prev.filter(
                                          (wl) =>
                                            wl.country !== 'Japan' ||
                                            (wl.jpId !== prefEntry.jpId &&
                                              !removeIds.has(wl.jpId || `${wl.location}_${wl.country}`))
                                        )
                                      );
                                    }
                                  };
                                  const toggleCity = (city, checked) => {
                                    const prefCode = selectedJapanPrefecture;
                                    const cityLocs = city.standalone
                                      ? [makeLocObj(city.name, city.nameKana)]
                                      : (city.wards || []).map((w) => makeLocObj(w.fullName, w.fullNameKana));
                                    const cityEntry = createAddJobJapanCityEntry(prefCode, city, languageTab);
                                    const removeIds = new Set(cityLocs.map((l) => l.jpId));
                                    if (cityEntry) removeIds.add(cityEntry.jpId);
                                    if (checked) {
                                      setWorkingLocations((prev) => {
                                        const hadPref = prefEntry && prev.some((wl) => wl.jpId === prefEntry.jpId);
                                        let filtered = prev.filter(
                                          (wl) => wl.country !== 'Japan' || !removeIds.has(wl.jpId || `${wl.location}_${wl.country}`)
                                        );
                                        if (hadPref) {
                                          filtered = filtered.filter((wl) => wl.jpId !== prefEntry.jpId);
                                          allLocs
                                            .filter((item) => !removeIds.has(item.jpId))
                                            .forEach((item) => {
                                              if (!filtered.some((wl) => wl.jpId === item.jpId)) {
                                                filtered = [...filtered, item];
                                              }
                                            });
                                        }
                                        if (cityEntry && !filtered.some((wl) => wl.jpId === cityEntry.jpId)) {
                                          return [...filtered, cityEntry];
                                        }
                                        if (!cityEntry) {
                                          cityLocs.forEach((loc) => {
                                            if (!filtered.some((wl) => wl.jpId === loc.jpId)) {
                                              filtered = [...filtered, loc];
                                            }
                                          });
                                        }
                                        return filtered;
                                      });
                                    } else {
                                      setWorkingLocations((prev) => {
                                        const hadPref = prefEntry && prev.some((wl) => wl.jpId === prefEntry.jpId);
                                        if (hadPref) {
                                          let next = prev.filter((wl) => wl.jpId !== prefEntry.jpId);
                                          allLocs
                                            .filter((item) => !removeIds.has(item.jpId))
                                            .forEach((item) => {
                                              if (!next.some((wl) => wl.jpId === item.jpId)) {
                                                next = [...next, item];
                                              }
                                            });
                                          return next;
                                        }
                                        return prev.filter(
                                          (wl) => wl.country !== 'Japan' || !removeIds.has(wl.jpId || `${wl.location}_${wl.country}`)
                                        );
                                      });
                                    }
                                  };
                                  const toggleWard = (fullName, fullNameKana, checked) => {
                                    const loc = makeLocObj(fullName, fullNameKana);
                                    const prefEntryForWard = createAddJobJapanPrefectureEntry(
                                      selectedJapanPrefecture,
                                      languageTab
                                    );
                                    const parentCity = tree.find((city) =>
                                      city.standalone
                                        ? city.name === fullName
                                        : (city.wards || []).some((w) => w.fullName === fullName)
                                    );
                                    const cityEntryForWard = parentCity
                                      ? createAddJobJapanCityEntry(selectedJapanPrefecture, parentCity, languageTab)
                                      : null;

                                    setWorkingLocations((prev) => {
                                      let next = prev.filter(
                                        (wl) =>
                                          !(
                                            wl.country === 'Japan' &&
                                            (wl.jpId || `${wl.location}_${wl.country}`) === loc.jpId
                                          )
                                      );

                                      const hadPref =
                                        prefEntryForWard &&
                                        prev.some((wl) => wl.jpId === prefEntryForWard.jpId);
                                      const hadCity =
                                        cityEntryForWard &&
                                        prev.some((wl) => wl.jpId === cityEntryForWard.jpId);

                                      if (hadPref) {
                                        next = next.filter((wl) => wl.jpId !== prefEntryForWard.jpId);
                                        const toAdd = allLocs.filter((item) => item.jpId !== loc.jpId);
                                        toAdd.forEach((item) => {
                                          if (!next.some((wl) => wl.jpId === item.jpId)) next = [...next, item];
                                        });
                                      } else if (hadCity && parentCity) {
                                        next = next.filter((wl) => wl.jpId !== cityEntryForWard.jpId);
                                        const cityLocs = parentCity.standalone
                                          ? [makeLocObj(parentCity.name, parentCity.nameKana)]
                                          : (parentCity.wards || []).map((w) =>
                                              makeLocObj(w.fullName, w.fullNameKana)
                                            );
                                        cityLocs
                                          .filter((item) => item.jpId !== loc.jpId)
                                          .forEach((item) => {
                                            if (!next.some((wl) => wl.jpId === item.jpId)) next = [...next, item];
                                          });
                                      }

                                      if (checked && !next.some((wl) => wl.jpId === loc.jpId)) {
                                        next = [...next, loc];
                                      }
                                      return next;
                                    });
                                  };
                                  const isCitySelected = (city) => {
                                    if (prefEntry && selectedJapanIds.has(prefEntry.jpId)) return true;
                                    const cityEntry = createAddJobJapanCityEntry(selectedJapanPrefecture, city, languageTab);
                                    if (cityEntry && selectedJapanIds.has(cityEntry.jpId)) return true;
                                    const locs = city.standalone
                                      ? [makeLocObj(city.name, city.nameKana)]
                                      : (city.wards || []).map((w) => makeLocObj(w.fullName, w.fullNameKana));
                                    return locs.length > 0 && locs.every((l) => selectedJapanIds.has(l.jpId));
                                  };
                                  const getWardDisplayLabel = (ward, language) => {
                                    if (language === 'jp') return ward.wardName || ward.fullName;
                                    if (ward.wardName) return toRomaji(ward.fullNameKana, ward.wardName);
                                    return toRomaji(ward.fullNameKana, ward.fullName);
                                  };
                                  return (
                                    <>
                                      {selectedJapanPrefecture && allLocs.length > 0 && (
                                        <label className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                                          <input type="checkbox" checked={allSelected} onChange={(e) => toggleAll(e.target.checked)} className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600" />
                                          <span className="text-xs font-medium">{languageTab === 'jp' ? 'すべて' : languageTab === 'en' ? 'All' : 'Tất cả'}</span>
                                        </label>
                                      )}
                                      {tree.map((city) => (
                                        <div key={city.name}>
                                          <label className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                                            <input type="checkbox" checked={isCitySelected(city)} onChange={(e) => toggleCity(city, e.target.checked)} className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600" />
                                            <span className="text-xs font-medium text-gray-800">
                                              {languageTab === 'jp' ? city.name : toRomaji(city.nameKana, city.name)}
                                            </span>
                                          </label>
                                          {city.wards && city.wards.length > 0 && (
                                            <div className="ml-4 pl-1 border-l border-gray-200">
                                              {city.wards.map((w) => {
                                                const loc = makeLocObj(w.fullName, w.fullNameKana);
                                                const cityEntryForWard = createAddJobJapanCityEntry(
                                                  selectedJapanPrefecture,
                                                  city,
                                                  languageTab
                                                );
                                                const isWardSelected =
                                                  selectedJapanIds.has(loc.jpId) ||
                                                  (prefEntry && selectedJapanIds.has(prefEntry.jpId)) ||
                                                  (cityEntryForWard && selectedJapanIds.has(cityEntryForWard.jpId));
                                                return (
                                                  <label key={w.fullName} className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer">
                                                    <input type="checkbox" checked={!!isWardSelected} onChange={(e) => toggleWard(w.fullName, w.fullNameKana, e.target.checked)} className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600" />
                                                    <span className="text-xs text-gray-700">
                                                      {getWardDisplayLabel(w, languageTab)}
                                                    </span>
                                                  </label>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="p-3 border-t border-gray-200">
                      <button type="button" onClick={() => setShowLocationModal(false)} className="w-full px-3 py-2 rounded-lg text-xs font-semibold bg-gray-200 text-gray-800 hover:bg-gray-300">
                        {languageTab === 'jp' ? '閉じる' : languageTab === 'en' ? 'Close' : 'Đóng'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Working Locations List */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {(t.selectedLocationsLabel || 'Danh sách địa điểm đã chọn ({count})')
                      .replace('{count}', displayWorkingLocations.length)}
                  </label>
                </div>
                {displayWorkingLocations.length > 0 ? (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {displayWorkingLocations.map((wl) => {
                      const isEmpty = !wl.location || !wl.country;
                      const displayKey = getJapanWorkingLocationJpId(wl) || `${wl.location}_${wl.country}`;
                      return (
                        <div key={displayKey} className={`flex items-center gap-2 p-2 border rounded-lg ${isEmpty ? 'border-yellow-300 bg-yellow-50' : 'border-gray-200 bg-gray-50'}`}>
                          {isEmpty ? (
                            // Show input fields for empty locations (custom locations)
                            <div className="flex gap-1 flex-1">
                        <input
                                type="text"
                          placeholder={t.locationPlaceholder || uiText('Địa điểm', 'Location', '場所')}
                                value={wl.location || ''}
                                onChange={(e) => {
                                  setWorkingLocations((prev) =>
                                    prev.map((item) =>
                                      getJapanWorkingLocationJpId(item) === displayKey
                                        ? { ...item, location: e.target.value }
                                        : item
                                    )
                                  );
                                }}
                                className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                              />
                        <input
                                type="text"
                          placeholder={t.countryPlaceholder || uiText('Quốc gia', 'Country', '国')}
                                value={wl.country || ''}
                                onChange={(e) => {
                                  setWorkingLocations((prev) =>
                                    prev.map((item) =>
                                      getJapanWorkingLocationJpId(item) === displayKey
                                        ? { ...item, country: e.target.value }
                                        : item
                                    )
                                  );
                                }}
                                className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                              />
                            </div>
                          ) : (
                            // Show read-only display for completed locations
                            <div className="flex-1">
                              <div className="text-xs font-medium text-gray-900">
                                {languageTab === 'jp' ? (wl.locationJp || wl.location) : languageTab === 'en' ? (wl.locationEn || wl.location) : wl.location}
                              </div>
                              <div className="text-[10px] text-gray-500">{wl.country}</div>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const members = wl._collapseMemberJpIds;
                              if (members?.length) {
                                setWorkingLocations(removeJapanWorkingLocationsByMemberJpIds(workingLocations, members));
                              } else {
                                setWorkingLocations(
                                  workingLocations.filter((item) => getJapanWorkingLocationJpId(item) !== displayKey)
                                );
                              }
                            }}
                            className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                            title={uiText('Xóa', 'Delete', '削除')}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[10px] text-gray-500 text-center py-4 border border-dashed border-gray-300 rounded-lg">
                    {t.noLocationsSelectedMessage ||
                      'Chưa có địa điểm nào. Chọn quốc gia và tỉnh/thành phố ở trên hoặc thêm địa điểm tùy chỉnh.'}
                  </p>
                )}
              </div>
              
              {/* Working Location Details */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobLocationDetailsLabel || 'Chi tiết địa điểm làm việc'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkingLocationDetails([
                        ...workingLocationDetails,
                        { content: '', contentEn: '', contentJp: '' }
                      ])
                    }
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobLocationDetailsAdd || 'Thêm chi tiết'}
                  </button>
                </div>
                {workingLocationDetails.map((wld, index) => (
                  <div key={index} className="mb-3 space-y-1">
                    <div className="flex gap-2">
                      {languageTab === 'vi' && (
                        <textarea
                          placeholder={t.jobLocationDetailsPlaceholder || 'Chi tiết địa điểm làm việc...'}
                          value={wld.content}
                          onChange={(e) => {
                            const newDetails = [...workingLocationDetails];
                            newDetails[index].content = e.target.value;
                            setWorkingLocationDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'en' && (
                        <textarea
                          placeholder="Work location details in English"
                          value={wld.contentEn || ''}
                          onChange={(e) => {
                            const newDetails = [...workingLocationDetails];
                            newDetails[index].contentEn = e.target.value;
                            setWorkingLocationDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'jp' && (
                        <textarea
                          placeholder="勤務地の詳細（日本語）"
                          value={wld.contentJp || ''}
                          onChange={(e) => {
                            const newDetails = [...workingLocationDetails];
                            newDetails[index].contentJp = e.target.value;
                            setWorkingLocationDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setWorkingLocationDetails(
                            workingLocationDetails.filter((_, i) => i !== index)
                          )
                        }
                        className="p-1.5 text-red-500 hover:text-red-700 self-start"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.interviewLocationLabel || 'Địa điểm tuyển dụng'}
                </label>
                <select
                  name="interviewLocation"
                  value={formData.interviewLocation}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t.selectLabel || uiText('Chọn', 'Select', '選択')}</option>
                  {[1, 2, 3, 4].map((v) => (
                    <option key={v} value={String(v)}>
                      {getRecruitmentLocationLabel(v, recruitmentLocationLangFromFormTab(languageTab))}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 18. Khả năng chuyển vùng */}
          <div className="rounded-lg p-3 border border-gray-200 bg-gray-50/50">
            <label className="block text-xs font-bold mb-2">
              {t.transferAbilityLabel || 'Khả năng chuyển vùng'}
            </label>
            <select
              value={(() => {
                const v = String(formData.transferAbility ?? '').trim().toLowerCase();
                const e = String(formData.transferAbilityEn ?? '').trim().toLowerCase();
                const j = String(formData.transferAbilityJp ?? '').trim();
                if (v === 'có thể' || v === 'có' || e === 'yes' || j === '可') return 'yes';
                if (v === 'không thể' || v === 'không' || e === 'no' || j === '不可') return 'no';
                return '';
              })()}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'yes') {
                  setFormData(prev => ({ ...prev, transferAbility: 'Có thể', transferAbilityEn: 'Yes', transferAbilityJp: '可' }));
                } else if (val === 'no') {
                  setFormData(prev => ({ ...prev, transferAbility: 'Không thể', transferAbilityEn: 'No', transferAbilityJp: '不可' }));
                } else {
                  setFormData(prev => ({ ...prev, transferAbility: '', transferAbilityEn: '', transferAbilityJp: '' }));
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">{t.transferAbilityPlaceholder || 'Chọn'}</option>
              <option value="yes">{t.transferAbilityYes || 'Có thể'}</option>
              <option value="no">{t.transferAbilityNo || 'Không thể'}</option>
            </select>
          </div>

          {/* Benefits (24) */}
          <div className="rounded-lg p-3 border border-gray-200 bg-gray-50/50">
            <h3 className="text-xs font-bold mb-3 flex items-center gap-2 pb-2 border-b border-gray-200">
              <Award className="w-3.5 h-3.5 text-blue-600" />
              {t.jobSectionBenefits || 'Phúc lợi'}
            </h3>
            <div className="space-y-3">
              <div className={twoColGridClass}>
                {/* Social Insurance */}
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                    {t.jobBenefitsSocialInsuranceLabel || 'Bảo hiểm xã hội'}
                  </label>
                  {languageTab === 'vi' && (
                    <textarea
                      name="socialInsurance"
                      value={formData.socialInsurance}
                      onChange={handleInputChange}
                      placeholder={uiText('VD: Có', 'E.g.: Yes', '例: あり')}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[60px]"
                    />
                  )}
                  {languageTab === 'en' && (
                    <textarea
                      name="socialInsuranceEn"
                      value={formData.socialInsuranceEn}
                      onChange={handleInputChange}
                      placeholder="Social insurance details in English"
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[60px]"
                    />
                  )}
                  {languageTab === 'jp' && (
                    <textarea
                      name="socialInsuranceJp"
                      value={formData.socialInsuranceJp}
                      onChange={handleInputChange}
                      placeholder="社会保険に関する詳細（日本語）"
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[60px]"
                    />
                  )}
                </div>
                {/* Transportation */}
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                    {t.jobBenefitsTransportationLabel || 'Phụ cấp đi lại'}
                  </label>
                  {languageTab === 'vi' && (
                    <textarea
                      name="transportation"
                      value={formData.transportation}
                      onChange={handleInputChange}
                      placeholder={uiText('VD: Có, tối đa 15,000円/tháng', 'E.g.: Yes, up to 15,000円/month', '例: あり、月額最大15,000円')}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[60px]"
                    />
                  )}
                  {languageTab === 'en' && (
                    <textarea
                      name="transportationEn"
                      value={formData.transportationEn}
                      onChange={handleInputChange}
                      placeholder="Transportation allowance details in English"
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[60px]"
                    />
                  )}
                  {languageTab === 'jp' && (
                    <textarea
                      name="transportationJp"
                      value={formData.transportationJp}
                      onChange={handleInputChange}
                      placeholder="交通費補助の詳細（日本語）"
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[60px]"
                    />
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobBenefitsTableLabel || 'Phúc lợi (danh sách)'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setJobBenefitRows((prev) => [
                        ...prev,
                        { content: '', contentEn: '', contentJp: '' },
                      ])
                    }
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobBenefitsTableAdd || 'Thêm dòng phúc lợi'}
                  </button>
                </div>
                <p className="text-[11px] text-gray-500 mb-2">
                  {t.jobBenefitsTableHint ||
                    'Mỗi dòng tương ứng một bản ghi trong bảng phúc lợi (đa ngôn ngữ).'}
                </p>
                {jobBenefitRows.map((row, index) => (
                  <div key={index} className="mb-2 flex gap-2 items-start">
                    <div className="flex-1">
                      {languageTab === 'vi' && (
                        <textarea
                          placeholder={t.jobBenefitsTablePlaceholderVi || 'Nội dung phúc lợi (VI)...'}
                          value={row.content || ''}
                          onChange={(e) => {
                            const next = [...jobBenefitRows];
                            next[index] = { ...next[index], content: e.target.value };
                            setJobBenefitRows(next);
                          }}
                          rows={2}
                          className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[48px]"
                        />
                      )}
                      {languageTab === 'en' && (
                        <textarea
                          placeholder={t.jobBenefitsTablePlaceholderEn || 'Benefit line (English)...'}
                          value={row.contentEn || ''}
                          onChange={(e) => {
                            const next = [...jobBenefitRows];
                            next[index] = { ...next[index], contentEn: e.target.value };
                            setJobBenefitRows(next);
                          }}
                          rows={2}
                          className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[48px]"
                        />
                      )}
                      {languageTab === 'jp' && (
                        <textarea
                          placeholder={t.jobBenefitsTablePlaceholderJp || '福利（日本語）...'}
                          value={row.contentJp || ''}
                          onChange={(e) => {
                            const next = [...jobBenefitRows];
                            next[index] = { ...next[index], contentJp: e.target.value };
                            setJobBenefitRows(next);
                          }}
                          rows={2}
                          className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y min-h-[48px]"
                        />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setJobBenefitRows(jobBenefitRows.filter((_, i) => i !== index))}
                      className="p-1.5 text-red-500 hover:text-red-700 shrink-0"
                      aria-label={uiText('Xóa dòng phúc lợi', 'Delete benefit row', '福利厚生の行を削除')}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Working Time (21–23, 25–26) */}
          <div className="rounded-lg p-3 border border-gray-200 bg-gray-50/50">
            <h3 className="text-xs font-bold mb-3 flex items-center gap-2 pb-2 border-b border-gray-200">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              {t.jobSectionWorkingTime || 'Thời gian làm việc'}
            </h3>
            <div className="space-y-3">
              {/* Working Hours */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobWorkingHoursLabel || 'Giờ làm việc'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkingHours([
                        ...workingHours,
                        { workingHours: '', workingHoursEn: '', workingHoursJp: '' },
                      ])
                    }
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobWorkingHoursAdd || 'Thêm giờ làm việc'}
                  </button>
                </div>
                {workingHours.map((wh, index) => (
                  <div key={index} className="mb-2 flex gap-2">
                    <input
                      type="text"
                      placeholder={t.jobWorkingHoursPlaceholder || 'Giờ làm việc (VD: 9:00 - 18:00)'}
                      value={
                        languageTab === 'vi'
                          ? wh.workingHours || ''
                          : languageTab === 'en'
                            ? wh.workingHoursEn || ''
                            : wh.workingHoursJp || ''
                      }
                      onChange={(e) => {
                        const newHours = [...workingHours];
                        if (languageTab === 'vi') newHours[index].workingHours = e.target.value;
                        else if (languageTab === 'en') newHours[index].workingHoursEn = e.target.value;
                        else newHours[index].workingHoursJp = e.target.value;
                        setWorkingHours(newHours);
                      }}
                      className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setWorkingHours(workingHours.filter((_, i) => i !== index))}
                      className="p-1.5 text-red-500 hover:text-red-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              
              {/* Working Hour Details */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobWorkingHourDetailsLabel || 'Chi tiết giờ làm việc'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkingHourDetails([
                        ...workingHourDetails,
                        { content: '', contentEn: '', contentJp: '' }
                      ])
                    }
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobWorkingHourDetailsAdd || 'Thêm chi tiết'}
                  </button>
                </div>
                {workingHourDetails.map((whd, index) => (
                  <div key={index} className="mb-3 space-y-1">
                    <div className="flex gap-2">
                      {languageTab === 'vi' && (
                        <textarea
                          placeholder={t.jobWorkingHourDetailsPlaceholder || uiText('Chi tiết giờ làm việc...', 'Working hours details...', '勤務時間の詳細...')}
                          value={whd.content}
                          onChange={(e) => {
                            const newDetails = [...workingHourDetails];
                            newDetails[index].content = e.target.value;
                            setWorkingHourDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'en' && (
                        <textarea
                          placeholder="Working hour details in English"
                          value={whd.contentEn || ''}
                          onChange={(e) => {
                            const newDetails = [...workingHourDetails];
                            newDetails[index].contentEn = e.target.value;
                            setWorkingHourDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'jp' && (
                        <textarea
                          placeholder="勤務時間の詳細（日本語）"
                          value={whd.contentJp || ''}
                          onChange={(e) => {
                            const newDetails = [...workingHourDetails];
                            newDetails[index].contentJp = e.target.value;
                            setWorkingHourDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setWorkingHourDetails(
                            workingHourDetails.filter((_, i) => i !== index)
                          )
                        }
                        className="p-1.5 text-red-500 hover:text-red-700 self-start"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className={twoColGridClass}>
                {/* Break time */}
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                    {t.jobBreakTimeLabel || 'Thời gian nghỉ'}
                  </label>
                  {languageTab === 'vi' && (
                    <input
                      type="text"
                      name="breakTime"
                      value={formData.breakTime}
                      onChange={handleInputChange}
                      placeholder={uiText('VD: 60 phút', 'E.g.: 60 minutes', '例: 60分')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                  {languageTab === 'en' && (
                    <input
                      type="text"
                      name="breakTimeEn"
                      value={formData.breakTimeEn}
                      onChange={handleInputChange}
                      placeholder="Break time details in English"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                  {languageTab === 'jp' && (
                    <input
                      type="text"
                      name="breakTimeJp"
                      value={formData.breakTimeJp}
                      onChange={handleInputChange}
                      placeholder="休憩時間の詳細（日本語）"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                </div>
                {/* Overtime summary */}
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                    {t.jobOvertimeLabel || 'Làm thêm giờ'}
                  </label>
                  <select
                    value={(() => {
                      const v = String(formData.overtime ?? '').trim().toLowerCase();
                      const e = String(formData.overtimeEn ?? '').trim().toLowerCase();
                      const j = String(formData.overtimeJp ?? '').trim();
                      if (
                        v === 'không làm thêm giờ' ||
                        e === 'no overtime' ||
                        e === 'none' ||
                        j === '残業なし'
                      ) return 'none';
                      if (
                        v === 'dưới 10 tiếng/ tháng' ||
                        v === 'dưới 10 tiếng/tháng' ||
                        e === 'under 10 hours/month' ||
                        e === 'below 10 hours/month' ||
                        j === '月10時間未満'
                      ) return 'under10';
                      if (
                        v === 'dưới 20 tiếng/ tháng' ||
                        v === 'dưới 20 tiếng/tháng' ||
                        e === 'under 20 hours/month' ||
                        e === 'below 20 hours/month' ||
                        j === '月20時間未満'
                      ) return 'under20';
                      return '';
                    })()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'none') {
                        setFormData((prev) => ({
                          ...prev,
                          overtime: 'Không làm thêm giờ',
                          overtimeEn: 'No overtime',
                          overtimeJp: '残業なし',
                        }));
                        return;
                      }
                      if (val === 'under10') {
                        setFormData((prev) => ({
                          ...prev,
                          overtime: 'Dưới 10 tiếng/ tháng',
                          overtimeEn: 'Under 10 hours/month',
                          overtimeJp: '月10時間未満',
                        }));
                        return;
                      }
                      if (val === 'under20') {
                        setFormData((prev) => ({
                          ...prev,
                          overtime: 'Dưới 20 tiếng/ tháng',
                          overtimeEn: 'Under 20 hours/month',
                          overtimeJp: '月20時間未満',
                        }));
                        return;
                      }
                      setFormData((prev) => ({ ...prev, overtime: '', overtimeEn: '', overtimeJp: '' }));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">{t.selectLabel || uiText('Chọn', 'Select', '選択')}</option>
                    <option value="none">
                      {language === 'ja' ? '残業なし' : language === 'en' ? 'No overtime' : 'Không làm thêm giờ'}
                    </option>
                    <option value="under10">
                      {language === 'ja' ? '月10時間未満' : language === 'en' ? 'Under 10 hours/month' : 'Dưới 10 tiếng/ tháng'}
                    </option>
                    <option value="under20">
                      {language === 'ja' ? '月20時間未満' : language === 'en' ? 'Under 20 hours/month' : 'Dưới 20 tiếng/ tháng'}
                    </option>
                  </select>
                </div>
              </div>
              
              {/* Chi tiết về làm thêm (gộp Phụ cấp + Chi tiết phụ cấp) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobOvertimeAllowanceDetailLabel || 'Chi tiết về làm thêm'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setOvertimeAllowanceDetails([
                        ...overtimeAllowanceDetails,
                        { content: '', contentEn: '', contentJp: '' }
                      ])
                    }
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobOvertimeAllowanceDetailAdd || 'Thêm chi tiết'}
                  </button>
                </div>
                {overtimeAllowanceDetails.map((oad, index) => (
                  <div key={index} className="mb-3 space-y-1">
                    <div className="flex gap-2">
                      {languageTab === 'vi' && (
                        <textarea
                          placeholder={t.jobOvertimeAllowanceDetailPlaceholder || uiText('Chi tiết về làm thêm...', 'Overtime details...', '残業の詳細...')}
                          value={oad.content}
                          onChange={(e) => {
                            const newDetails = [...overtimeAllowanceDetails];
                            newDetails[index].content = e.target.value;
                            setOvertimeAllowanceDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'en' && (
                        <textarea
                          placeholder="Overtime allowance details in English"
                          value={oad.contentEn || ''}
                          onChange={(e) => {
                            const newDetails = [...overtimeAllowanceDetails];
                            newDetails[index].contentEn = e.target.value;
                            setOvertimeAllowanceDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      {languageTab === 'jp' && (
                        <textarea
                          placeholder="残業手当の詳細（日本語）"
                          value={oad.contentJp || ''}
                          onChange={(e) => {
                            const newDetails = [...overtimeAllowanceDetails];
                            newDetails[index].contentJp = e.target.value;
                            setOvertimeAllowanceDetails(newDetails);
                          }}
                          rows="2"
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setOvertimeAllowanceDetails(
                            overtimeAllowanceDetails.filter((_, i) => i !== index)
                          )
                        }
                        className="p-1.5 text-red-500 hover:text-red-700 self-start"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="grid grid-cols-1 gap-3">
                {/* Holidays */}
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                    {t.jobHolidaysLabel || uiText('Ngày nghỉ', 'Holidays', '休日')}
                  </label>
                  <select
                    value={getHolidaysPresetSelectValue(languageTab, formData)}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'weekend') {
                        setFormData((prev) => ({ ...prev, holidays: 'Nghỉ T7, CN', holidaysEn: 'Sat/Sun off', holidaysJp: '土日休み' }));
                        return;
                      }
                      if (val === 'twoDays') {
                        setFormData((prev) => ({ ...prev, holidays: 'Nghỉ hoàn toàn 2 ngày mỗi tuần', holidaysEn: 'Two full days off per week', holidaysJp: '完全週休2日' }));
                        return;
                      }
                      if (val === 'oneToTwoShift') {
                        setFormData((prev) => ({ ...prev, holidays: 'Nghỉ 1–2 ngày mỗi tuần (theo lịch ca)', holidaysEn: '1–2 days off per week (shift-based)', holidaysJp: 'シフトにより週休1〜2日' }));
                        return;
                      }
                      if (val === 'shiftOff') {
                        setFormData((prev) => ({ ...prev, holidays: 'Nghỉ theo ca', holidaysEn: 'Shift-based days off', holidaysJp: 'シフト休' }));
                        return;
                      }
                      if (val === 'rotating') {
                        setFormData((prev) => ({ ...prev, holidays: 'Làm việc luân phiên / xoay ca', holidaysEn: 'Rotating shifts / shift work', holidaysJp: '交代制／シフト制' }));
                        return;
                      }
                      if (val === 'companyCalendar') {
                        setFormData((prev) => ({ ...prev, holidays: 'Nghỉ theo lịch công ty', holidaysEn: 'According to company calendar', holidaysJp: '会社カレンダーによる休日' }));
                        return;
                      }
                      if (val === 'projectSchedule') {
                        setFormData((prev) => ({ ...prev, holidays: 'Nghỉ theo lịch dự án', holidaysEn: 'According to project schedule', holidaysJp: 'プロジェクトスケジュールによる休日' }));
                        return;
                      }
                      setFormData((prev) => ({ ...prev, holidays: '', holidaysEn: '', holidaysJp: '' }));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">{t.selectLabel || uiText('Chọn', 'Select', '選択')}</option>
                    <option value="weekend">{language === 'ja' ? '土日休み' : language === 'en' ? 'Sat/Sun off' : 'Nghỉ T7, CN'}</option>
                    <option value="twoDays">{language === 'ja' ? '完全週休2日' : language === 'en' ? 'Two full days off per week' : 'Nghỉ hoàn toàn 2 ngày mỗi tuần'}</option>
                    <option value="oneToTwoShift">{language === 'ja' ? 'シフトにより週休1〜2日' : language === 'en' ? '1–2 days off per week (shift-based)' : 'Nghỉ 1–2 ngày mỗi tuần (theo lịch ca)'}</option>
                    <option value="shiftOff">{language === 'ja' ? 'シフト休' : language === 'en' ? 'Shift-based days off' : 'Nghỉ theo ca'}</option>
                    <option value="rotating">{language === 'ja' ? '交代制／シフト制' : language === 'en' ? 'Rotating shifts / shift work' : 'Làm việc luân phiên / xoay ca'}</option>
                    <option value="companyCalendar">{language === 'ja' ? '会社カレンダーによる休日' : language === 'en' ? 'According to company calendar' : 'Nghỉ theo lịch công ty'}</option>
                    <option value="projectSchedule">{language === 'ja' ? 'プロジェクトスケジュールによる休日' : language === 'en' ? 'According to project schedule' : 'Nghỉ theo lịch dự án'}</option>
                  </select>
                  {/* Chi tiết về ngày nghỉ */}
                  <label className="block text-[11px] font-semibold mt-2" style={{ color: '#111827' }}>
                    {t.jobHolidaysDetailLabel || uiText('Chi tiết về ngày nghỉ', 'Holiday details', '休日の詳細')}
                  </label>
                  {languageTab === 'vi' && (
                    <textarea
                      name="holidayDetails"
                      value={formData.holidayDetails || ''}
                      onChange={handleInputChange}
                      placeholder={t.jobHolidaysDetailPlaceholder || uiText('Chi tiết về ngày nghỉ (ví dụ: Nghỉ lễ theo lịch Nhật/Việt, số ngày phép năm, v.v.)', 'Holiday details (e.g. public holidays per Japan/Vietnam calendar, annual leave days, etc.)', '休日の詳細（例：日本/ベトナムの祝日カレンダー、年次有給休暇日数など）')}
                      rows="2"
                      className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                    />
                  )}
                  {languageTab === 'en' && (
                    <textarea
                      name="holidayDetailsEn"
                      value={formData.holidayDetailsEn || ''}
                      onChange={handleInputChange}
                      placeholder="Holiday details in English (e.g. national holidays, annual leave, etc.)"
                      rows="2"
                      className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                    />
                  )}
                  {languageTab === 'jp' && (
                    <textarea
                      name="holidayDetailsJp"
                      value={formData.holidayDetailsJp || ''}
                      onChange={handleInputChange}
                      placeholder="休日の詳細（例：日本の祝日、有給休暇日数など）"
                      rows="2"
                      className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
          {/* 27. Thời hạn hợp đồng */}
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-1">
              {t.jobContractPeriodLabel || 'Thời hạn hợp đồng'}
            </label>
            {languageTab === 'vi' && (
              <input
                type="text"
                name="contractPeriod"
                value={formData.contractPeriod}
                onChange={handleInputChange}
                placeholder={t.jobContractPeriodPlaceholder || 'VD: Không thời hạn, 1 năm, 2 năm'}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
            {languageTab === 'en' && (
              <input
                type="text"
                name="contractPeriodEn"
                value={formData.contractPeriodEn}
                onChange={handleInputChange}
                placeholder="Contract period in English"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
            {languageTab === 'jp' && (
              <input
                type="text"
                name="contractPeriodJp"
                value={formData.contractPeriodJp}
                onChange={handleInputChange}
                placeholder="契約期間（日本語）"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
          </div>
          {/* 28. Thử việc */}
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-1">
              {(t.jobProbationLabel) || 'Thử việc'}
            </label>
            {languageTab === 'vi' && (
              <input
                type="text"
                name="probationPeriod"
                value={formData.probationPeriod}
                onChange={handleInputChange}
                placeholder={t.jobProbationPlaceholder || uiText('VD: 2 tháng, 3 tháng, không thử việc', 'E.g. 2 months, 3 months, no probation', '例：2か月、3か月、試用期間なし')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
            {languageTab === 'en' && (
              <input
                type="text"
                name="probationPeriodEn"
                value={formData.probationPeriodEn}
                onChange={handleInputChange}
                placeholder="Probation period in English"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
            {languageTab === 'jp' && (
              <input
                type="text"
                name="probationPeriodJp"
                value={formData.probationPeriodJp}
                onChange={handleInputChange}
                placeholder="試用期間（日本語）"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
          </div>
          {/* 29. Chi tiết về thử việc */}
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-1">
              {(t.jobProbationDetailLabel) || 'Chi tiết về thử việc'}
            </label>
            {languageTab === 'vi' && (
              <textarea
                name="probationDetail"
                value={formData.probationDetail}
                onChange={handleInputChange}
                placeholder={t.jobProbationDetailPlaceholder || uiText('VD: Lương trong thời gian thử việc, BHXH trong thời gian thử việc...', 'E.g. salary during probation, social insurance during probation...', '例：試用期間中の給与、試用期間中の社会保険...')}
                rows="2"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            )}
            {languageTab === 'en' && (
              <textarea
                name="probationDetailEn"
                value={formData.probationDetailEn}
                onChange={handleInputChange}
                placeholder="Probation details in English"
                rows="2"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            )}
            {languageTab === 'jp' && (
              <textarea
                name="probationDetailJp"
                value={formData.probationDetailJp}
                onChange={handleInputChange}
                placeholder="試用期間の詳細（日本語）"
                rows="2"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            )}
          </div>
          {/* 30. Quy trình tuyển dụng */}
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-1">
              {t.jobRecruitmentProcessLabel || 'Quy trình tuyển dụng'} <span className="text-gray-500 font-normal">(điền text)</span>
            </label>
            {languageTab === 'vi' && (
              <textarea name="recruitmentProcess" value={formData.recruitmentProcess} onChange={handleInputChange} placeholder={t.jobRecruitmentProcessPlaceholder || 'VD: Phỏng vấn 1 vòng, Test kỹ năng...'} rows="2" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />
            )}
            {languageTab === 'en' && (
              <textarea name="recruitmentProcessEn" value={formData.recruitmentProcessEn} onChange={handleInputChange} placeholder="Recruitment process in English" rows="2" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />
            )}
            {languageTab === 'jp' && (
              <textarea name="recruitmentProcessJp" value={formData.recruitmentProcessJp} onChange={handleInputChange} placeholder="選考フロー（日本語）" rows="2" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none" />
            )}
          </div>
          {/* Hạn nộp hồ sơ */}
          <div>
            <label className={fieldLabelClass} style={{ color: '#111827' }}>
              {t.applicationDeadline || 'Hạn nộp hồ sơ'}
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                type="date"
                name="deadline"
                value={formData.deadline}
                onChange={handleInputChange}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
            </div>
          </div>

          {/* Block 3: Thông tin công ty tuyển dụng */}
          <div className={sectionCardClass} style={{ borderColor: '#e5e7eb' }}>
            <h2 className={sectionTitleClass} style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <Building2 className="w-4 h-4" style={{ color: '#2563eb' }} />
              {t.jobRecruitingCompanySectionTitle || 'Thông tin công ty tuyển dụng'}
            </h2>
            <div className="space-y-3">
              <div className={twoColGridClass}>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {languageTab === 'vi'
                      ? (t.jobRecruitingCompanyNameLabel || 'Tên công ty tuyển dụng')
                      : languageTab === 'en'
                        ? `${t.jobRecruitingCompanyNameLabel || 'Tên công ty tuyển dụng'} (EN)`
                        : `${t.jobRecruitingCompanyNameLabel || 'Tên công ty tuyển dụng'} (JP)`}
                  </label>
                  <input
                    type="text"
                    value={languageTab === 'vi' ? recruitingCompany.companyName : languageTab === 'en' ? recruitingCompany.companyNameEn : recruitingCompany.companyNameJp}
                    onChange={(e) => setRecruitingCompany({
                      ...recruitingCompany,
                      ...(languageTab === 'vi'
                        ? { companyName: e.target.value }
                        : languageTab === 'en'
                          ? { companyNameEn: e.target.value }
                          : { companyNameJp: e.target.value })
                    })}
                    placeholder={languageTab === 'vi' ? 'VD: Công ty ABC' : languageTab === 'en' ? 'Company name in English' : '会社名（日本語）'}
                    className={fieldInputClass}
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                {!isBusinessPortal && (
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {t.jobSourceCompanyLabel || 'Công ty nguồn'}
                  </label>
                  <select
                    name="companyId"
                    value={formData.companyId}
                    onChange={handleCompanyChange}
                    className={fieldInputClass}
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  >
                    <option value="">
                      {t.jobSourceCompanySelectPlaceholder || t.jobCompanySelectPlaceholder || 'Chọn công ty (tùy chọn)'}
                    </option>
                    {companies.map((company, compIdx) => (
                      <option key={`company-${company.id}-${compIdx}`} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </div>
                )}
              </div>
              <div className={twoColGridClass}>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {languageTab === 'vi'
                      ? (t.jobRecruitingCompanyRevenueLabel || 'Doanh thu')
                      : languageTab === 'en'
                        ? `${t.jobRecruitingCompanyRevenueLabel || 'Doanh thu'} (EN)`
                        : `${t.jobRecruitingCompanyRevenueLabel || 'Doanh thu'} (JP)`}
                  </label>
                  <input
                    type="text"
                    value={languageTab === 'vi' ? recruitingCompany.revenue : languageTab === 'en' ? recruitingCompany.revenueEn : recruitingCompany.revenueJp}
                    onChange={(e) => setRecruitingCompany({
                      ...recruitingCompany,
                      ...(languageTab === 'vi'
                        ? { revenue: e.target.value }
                        : languageTab === 'en'
                          ? { revenueEn: e.target.value }
                          : { revenueJp: e.target.value })
                    })}
                    placeholder={languageTab === 'vi' ? 'VD: 100 tỷ Y' : languageTab === 'en' ? 'Revenue in English' : '売上高（日本語）'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {languageTab === 'vi'
                      ? (t.jobRecruitingCompanyEmployeesLabel || 'Số nhân viên')
                      : languageTab === 'en'
                        ? `${t.jobRecruitingCompanyEmployeesLabel || 'Số nhân viên'} (EN)`
                        : `${t.jobRecruitingCompanyEmployeesLabel || 'Số nhân viên'} (JP)`}
                  </label>
                  <input
                    type="text"
                    value={languageTab === 'vi' ? recruitingCompany.numberOfEmployees : languageTab === 'en' ? recruitingCompany.numberOfEmployeesEn : recruitingCompany.numberOfEmployeesJp}
                    onChange={(e) => setRecruitingCompany({
                      ...recruitingCompany,
                      ...(languageTab === 'vi'
                        ? { numberOfEmployees: e.target.value }
                        : languageTab === 'en'
                          ? { numberOfEmployeesEn: e.target.value }
                          : { numberOfEmployeesJp: e.target.value })
                    })}
                    placeholder={languageTab === 'vi' ? 'VD: 500-1000' : languageTab === 'en' ? 'Number of employees in English' : '従業員数（日本語）'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              <div className={twoColGridClass}>
                {languageTab === 'vi' && (
                  <div>
                    <label className={fieldLabelClass} style={{ color: '#111827' }}>
                      {t.jobRecruitingCompanyHeadquartersLabel || 'Trụ sở tại'}
                    </label>
                    <input
                      type="text"
                      value={recruitingCompany.headquarters}
                      onChange={(e) => setRecruitingCompany({ ...recruitingCompany, headquarters: e.target.value })}
                      placeholder="VD: Tokyo, Japan"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                )}
                {languageTab === 'en' && (
                  <div>
                    <label className={fieldLabelClass} style={{ color: '#111827' }}>
                      {(t.jobRecruitingCompanyHeadquartersLabel || 'Trụ sở tại') + ' (EN)'}
                    </label>
                    <input
                      type="text"
                      value={recruitingCompany.headquartersEn}
                      onChange={(e) => setRecruitingCompany({ ...recruitingCompany, headquartersEn: e.target.value })}
                      placeholder="Headquarters in English"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                )}
                {languageTab === 'jp' && (
                  <div>
                    <label className={fieldLabelClass} style={{ color: '#111827' }}>
                      {(t.jobRecruitingCompanyHeadquartersLabel || 'Trụ sở tại') + ' (JP)'}
                    </label>
                    <input
                      type="text"
                      value={recruitingCompany.headquartersJp}
                      onChange={(e) => setRecruitingCompany({ ...recruitingCompany, headquartersJp: e.target.value })}
                      placeholder="本社所在地（日本語）"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                )}
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {languageTab === 'vi'
                      ? (t.jobRecruitingCompanyEstablishedDateLabel || 'Thành lập')
                      : languageTab === 'en'
                        ? `${t.jobRecruitingCompanyEstablishedDateLabel || 'Thành lập'} (EN)`
                        : `${t.jobRecruitingCompanyEstablishedDateLabel || 'Thành lập'} (JP)`}
                  </label>
                  <input
                    type="text"
                    value={languageTab === 'vi' ? recruitingCompany.establishedDate : languageTab === 'en' ? recruitingCompany.establishedDateEn : recruitingCompany.establishedDateJp}
                    onChange={(e) => setRecruitingCompany({
                      ...recruitingCompany,
                      ...(languageTab === 'vi'
                        ? { establishedDate: e.target.value }
                        : languageTab === 'en'
                          ? { establishedDateEn: e.target.value }
                          : { establishedDateJp: e.target.value })
                    })}
                    placeholder={languageTab === 'vi' ? 'VD: 2010' : languageTab === 'en' ? 'Established date in English' : '設立年（日本語）'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              <div className={twoColGridClass}>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {languageTab === 'vi'
                      ? (t.jobRecruitingCompanyStockLabel || 'Thông tin sàn chứng khoán')
                      : languageTab === 'en'
                        ? `${t.jobRecruitingCompanyStockLabel || 'Thông tin sàn chứng khoán'} (EN)`
                        : `${t.jobRecruitingCompanyStockLabel || 'Thông tin sàn chứng khoán'} (JP)`}
                  </label>
                  <input
                    type="text"
                    value={languageTab === 'vi' ? recruitingCompany.stockExchangeInfo : languageTab === 'en' ? recruitingCompany.stockExchangeInfoEn : recruitingCompany.stockExchangeInfoJp}
                    onChange={(e) => setRecruitingCompany({
                      ...recruitingCompany,
                      ...(languageTab === 'vi'
                        ? { stockExchangeInfo: e.target.value }
                        : languageTab === 'en'
                          ? { stockExchangeInfoEn: e.target.value }
                          : { stockExchangeInfoJp: e.target.value })
                    })}
                    placeholder={
                      languageTab === 'jp'
                        ? '例: https://example.com'
                        : languageTab === 'en'
                          ? 'e.g. https://example.com'
                          : 'VD: https://example.com'
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className={fieldLabelClass} style={{ color: '#111827' }}>
                    {languageTab === 'vi'
                      ? (t.jobRecruitingCompanyCapitalLabel || 'Vốn đầu tư')
                      : languageTab === 'en'
                        ? `${t.jobRecruitingCompanyCapitalLabel || 'Vốn đầu tư'} (EN)`
                        : `${t.jobRecruitingCompanyCapitalLabel || 'Vốn đầu tư'} (JP)`}
                  </label>
                  <input
                    type="text"
                    value={languageTab === 'vi' ? recruitingCompany.investmentCapital : languageTab === 'en' ? recruitingCompany.investmentCapitalEn : recruitingCompany.investmentCapitalJp}
                    onChange={(e) => setRecruitingCompany({
                      ...recruitingCompany,
                      ...(languageTab === 'vi'
                        ? { investmentCapital: e.target.value }
                        : languageTab === 'en'
                          ? { investmentCapitalEn: e.target.value }
                          : { investmentCapitalJp: e.target.value })
                    })}
                    placeholder={languageTab === 'vi' ? 'VD: 50 tỷ Y' : languageTab === 'en' ? 'Capital in English' : '資本金（日本語）'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              {languageTab === 'vi' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-900 mb-2">
                    {t.jobRecruitingCompanyIntroLabel || 'Giới thiệu chung về công ty'}
                  </label>
                  <textarea
                    value={recruitingCompany.companyIntroduction}
                    onChange={(e) => setRecruitingCompany({ ...recruitingCompany, companyIntroduction: e.target.value })}
                    placeholder={uiText('Giới thiệu về công ty...', 'About the company...', '会社紹介...')}
                    rows="3"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                  />
                </div>
              )}
              {languageTab === 'en' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-900 mb-2">
                    {(t.jobRecruitingCompanyIntroLabel || 'Giới thiệu chung về công ty') + ' (EN)'}
                  </label>
                  <textarea
                    value={recruitingCompany.companyIntroductionEn}
                    onChange={(e) => setRecruitingCompany({ ...recruitingCompany, companyIntroductionEn: e.target.value })}
                    placeholder="Company introduction in English"
                    rows="3"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                  />
                </div>
              )}
              {languageTab === 'jp' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-900 mb-2">
                    {(t.jobRecruitingCompanyIntroLabel || 'Giới thiệu chung về công ty') + ' (JP)'}
                  </label>
                  <textarea
                    value={recruitingCompany.companyIntroductionJp}
                    onChange={(e) => setRecruitingCompany({ ...recruitingCompany, companyIntroductionJp: e.target.value })}
                    placeholder="会社概要（日本語）"
                    rows="3"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                  />
                </div>
              )}
              
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-900">
                    {t.jobRecruitingCompanyServicesLabel || 'Dịch vụ cung cấp'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setRecruitingCompany({
                      ...recruitingCompany,
                      services: [
                        ...recruitingCompany.services,
                        {
                          serviceName: '',
                          serviceNameEn: '',
                          serviceNameJp: '',
                          order: recruitingCompany.services.length
                        }
                      ]
                    })}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {t.jobRecruitingCompanyServicesAdd || 'Thêm dịch vụ'}
                  </button>
                </div>
                {recruitingCompany.services.map((service, index) => (
                  <div key={index} className="mb-3 space-y-1">
                    <div className="flex gap-2">
                      {languageTab === 'vi' && (
                        <input
                          type="text"
                          placeholder={t.jobRecruitingCompanyServiceNamePlaceholder || 'Tên dịch vụ'}
                          value={service.serviceName}
                          onChange={(e) => {
                            const newServices = [...recruitingCompany.services];
                            newServices[index].serviceName = e.target.value;
                            setRecruitingCompany({ ...recruitingCompany, services: newServices });
                          }}
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      )}
                      {languageTab === 'en' && (
                        <input
                          type="text"
                          placeholder="Service name in English"
                          value={service.serviceNameEn || ''}
                          onChange={(e) => {
                            const newServices = [...recruitingCompany.services];
                            newServices[index].serviceNameEn = e.target.value;
                            setRecruitingCompany({ ...recruitingCompany, services: newServices });
                          }}
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      )}
                      {languageTab === 'jp' && (
                        <input
                          type="text"
                          placeholder="サービス名（日本語）"
                          value={service.serviceNameJp || ''}
                          onChange={(e) => {
                            const newServices = [...recruitingCompany.services];
                            newServices[index].serviceNameJp = e.target.value;
                            setRecruitingCompany({ ...recruitingCompany, services: newServices });
                          }}
                          className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setRecruitingCompany({
                          ...recruitingCompany,
                          services: recruitingCompany.services.filter((_, i) => i !== index)
                        })}
                        className="p-1.5 text-red-500 hover:text-red-700 flex-shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.jobRecruitingCompanyBusinessSectorsLabel || 'Lĩnh vực kinh doanh (có thể chọn nhiều)'}
                </label>
                {/* Ô dropdown giống Lĩnh vực ở Thông tin cơ bản, nhưng cho phép thêm nhiều mục */}
                <div className="flex gap-2 mb-2">
                  <select
                    name="recruitingBusinessSectorKey"
                    value={recruitingBusinessSectorKey}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRecruitingBusinessSectorKey(val);
                      if (!val) return;
                      const opt = BUSINESS_SECTOR_OPTIONS.find(o => (o.key || o.vi) === val);
                      if (!opt) return;
                      const sectorName = opt.vi;
                      const sectorKey = opt.key || opt.vi;
                      const exists = (recruitingCompany.businessSectors || []).some(
                        (bs) => (bs.sectorKey || bs.sectorName || '').trim() === sectorKey || (bs.sectorName || '').trim() === sectorName
                      );
                      if (exists) return;
                      setRecruitingCompany(prev => ({
                        ...prev,
                        businessSectors: [
                          ...(prev.businessSectors || []),
                          {
                            sectorKey,
                            sectorName,
                            sectorNameEn: opt.en || '',
                            sectorNameJp: opt.ja || '',
                            order: (prev.businessSectors || []).length
                          }
                        ]
                      }));
                      // Reset dropdown sau khi thêm
                      setRecruitingBusinessSectorKey('');
                    }}
                    className="flex-1 px-3 py-2 border rounded-lg text-xs"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  >
                    <option value="">
                      {t.jobCategorySelectPlaceholder || t.pleaseSelect || 'Chọn lĩnh vực'}
                    </option>
                    {BUSINESS_SECTOR_OPTIONS.map((option) => {
                      const label =
                        language === 'en'
                          ? option.en || option.vi
                          : language === 'ja'
                          ? option.ja || option.vi
                          : option.vi;
                      const value = option.key || option.vi;
                      return (
                        <option key={`recruit-sector-${value}`} value={value}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
                {/* Danh sách các lĩnh vực đã chọn cho doanh nghiệp, có thể xóa từng mục */}
                <div className="flex flex-wrap gap-1">
                  {(recruitingCompany.businessSectors || []).map((bs, idx) => (
                    <span
                      key={`selected-sector-${idx}`}
                      className="inline-flex items-center px-2 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] border border-blue-200"
                    >
                      {String(
                        languageTab === 'vi'
                          ? bs.sectorName || bs.sectorNameEn || bs.sectorNameJp || ''
                          : languageTab === 'en'
                            ? bs.sectorNameEn || bs.sectorName || bs.sectorNameJp || ''
                            : bs.sectorNameJp || bs.sectorNameEn || bs.sectorName || ''
                      ).trim()}
                      <button
                        type="button"
                        onClick={() =>
                          setRecruitingCompany(prev => ({
                            ...prev,
                            businessSectors: (prev.businessSectors || []).filter((_, i) => i !== idx)
                          }))
                        }
                        className="ml-1 text-blue-500 hover:text-blue-700"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        {!isBusinessPortal && (
        <div className="space-y-3">
          {/* Campaigns */}
          <div className={sectionCardClass} style={{ borderColor: '#e5e7eb' }}>
            <h2 className={sectionTitleClass} style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <Tag className="w-4 h-4 text-blue-600" />
              {t.jobCampaignSectionTitle || 'Chiến dịch'}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.jobCampaignSelectLabel || 'Chọn chiến dịch'}
                </label>
                <select
                  multiple
                  value={selectedCampaignIds}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions, option => option.value);
                    setSelectedCampaignIds(selected);
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[100px]"
                  size="5"
                >
                  {campaigns.map((campaign, campIdx) => {
                    const name = pickByLanguage(campaign, 'name');
                    const statusLabel =
                      campaign.status === 1
                        ? (t.campaignStatusActive || '(Đang hoạt động)')
                        : campaign.status === 0
                        ? (t.campaignStatusInactive || '(Chưa bắt đầu)')
                        : (t.campaignStatusEnded || '(Đã kết thúc)');
                    return (
                      <option key={`campaign-${campaign.id}-${campIdx}`} value={campaign.id}>
                        {name} {statusLabel}
                      </option>
                    );
                  })}
                </select>
                <p className="text-[10px] text-gray-500 mt-1">
                  {t.jobCampaignMultiSelectHint || 'Giữ Ctrl (Windows) hoặc Cmd (Mac) để chọn nhiều chiến dịch'}
                </p>
                {selectedCampaignIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedCampaignIds.map((campaignId, tagIdx) => {
                      const campaign = campaigns.find(c => c.id === parseInt(campaignId));
                      if (!campaign) return null;
                      const name = pickByLanguage(campaign, 'name');
                      return (
                        <span
                          key={`campaign-tag-${campaignId}-${tagIdx}`}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium"
                        >
                          {name}
                          <button
                            type="button"
                            onClick={() => setSelectedCampaignIds(selectedCampaignIds.filter(id => id !== campaignId))}
                            className="hover:text-blue-900"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Chi tiết hoa hồng (Job Values) */}
          <div className={sectionCardClass} style={{ borderColor: '#e5e7eb' }}>
            <h2 className={sectionTitleClass} style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <Money className="w-4 h-4 text-blue-600" />
              {t.jobCommissionDetailSectionTitle || 'Cài đặt phí'}
            </h2>
            <div className="space-y-3">
              <div className="mb-4 pb-3 border-b border-gray-200">
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.jobSalaryCurrencyLabel || 'Đơn vị tiền tệ'}
                </label>
                <select
                  name="salaryCurrency"
                  value={formData.salaryCurrency || 'JPY'}
                  onChange={handleInputChange}
                  className="w-full max-w-xs px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {JOB_SALARY_CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <p className="text-[10px] text-gray-500 mt-1">
                  {uiText('Áp dụng cho mức lương và phí cố định (Job Values).', 'Applies to salary and fixed fee (Job Values).', '給与および固定手数料（Job Values）に適用されます。')}
                </p>
              </div>
              {/* Commission Type */}
              <div className="mb-4 pb-3 border-b border-gray-200">
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {uiText('Loại hoa hồng', 'Commission type', '報酬タイプ')} <span className="text-red-500">*</span>
                </label>
                <select
                  name="jobCommissionType"
                  value={formData.jobCommissionType}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="fixed">{uiText('Số tiền cố định', 'Fixed amount', '固定金額')}</option>
                  <option value="percent">{uiText('Phần trăm', 'Percentage', 'パーセント')}</option>
                </select>
                <p className="text-[10px] text-gray-500 mt-1">
                  {formData.jobCommissionType === 'fixed'
                    ? uiText(`Giá trị trong Job Values sẽ được hiểu là số tiền cố định (${getJobCurrencyShortLabel(formData.salaryCurrency)}). Ví dụ: 50000000 = 50 triệu ${getJobCurrencyShortLabel(formData.salaryCurrency)}`, `Values in Job Values are treated as a fixed amount (${getJobCurrencyShortLabel(formData.salaryCurrency)}). Example: 50000000 = 50 million ${getJobCurrencyShortLabel(formData.salaryCurrency)}`, `Job Valuesの値は固定金額（${getJobCurrencyShortLabel(formData.salaryCurrency)}）として扱われます。例: 50000000 = 5,000万${getJobCurrencyShortLabel(formData.salaryCurrency)}`)
                    : uiText('Giá trị trong Job Values sẽ được hiểu là phần trăm (%). Ví dụ: 30 = 30%', 'Values in Job Values are treated as a percentage (%). Example: 30 = 30%', 'Job Valuesの値はパーセント（%）として扱われます。例: 30 = 30%')}
                </p>
              </div>
              {jobValues.map((jv, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700">Job Value #{index + 1}</span>
                    <button
                      type="button"
                      onClick={() => setJobValues(jobValues.filter((_, i) => i !== index))}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label className="text-xs font-semibold text-gray-900">{t.typesLabel || 'Type'}</label>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {jv.typeId ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditTypeFromCommissionRow(jv.typeId)}
                                className="inline-flex items-center justify-center rounded-md border border-gray-200 bg-white p-1 text-gray-700 hover:bg-gray-50"
                                title={t.editTypeModalTitle || 'Sửa Type'}
                                aria-label={t.editTypeModalTitle || 'Sửa Type'}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteType(jv.typeId)}
                                className="inline-flex items-center justify-center rounded-md border border-gray-200 bg-white p-1 text-red-600 hover:bg-red-50"
                                title={t.confirmDeleteType || 'Xóa Type'}
                                aria-label={t.confirmDeleteType || 'Xóa Type'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setShowAddTypeModal(true)}
                            className="inline-flex shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white p-1 text-blue-600 hover:bg-blue-50"
                            title={t.addTypeModalTitle || 'Thêm Type'}
                            aria-label={t.addTypeModalTitle || 'Thêm Type'}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <select
                        value={jv.typeId ?? ''}
                        onChange={async (e) => {
                          const selectedTypeId = e.target.value ? parseInt(e.target.value, 10) : null;
                          const newJobValues = [...jobValues];
                          if (selectedTypeId) {
                            const response = await apiService.getValuesByType(selectedTypeId);
                            if (response.success && response.data) {
                              setValuesByType(prev => ({
                                ...prev,
                                [selectedTypeId]: response.data.values || []
                              }));
                            }
                            newJobValues[index] = {
                              ...newJobValues[index],
                              typeId: selectedTypeId,
                              valueId: '',
                              value: newJobValues[index].value ?? '',
                              isRequired: newJobValues[index].isRequired ?? false
                            };
                          } else {
                            newJobValues[index] = {
                              ...newJobValues[index],
                              typeId: '',
                              valueId: '',
                              value: newJobValues[index].value ?? '',
                              isRequired: newJobValues[index].isRequired ?? false
                            };
                          }
                          setJobValues(newJobValues);
                        }}
                        className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        <option value="">{t.selectType || t.typesLabel || 'Chọn Type'}</option>
                        {(types || []).map((type, typeIdx) => (
                          <option key={`type-${type.id}-${typeIdx}`} value={type.id}>
                            {pickByLanguage(type, 'typename')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label className="text-xs font-semibold text-gray-900">{t.valuesLabel || 'Value'}</label>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {jv.typeId && jv.valueId ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditValueFromCommissionRow(jv)}
                                className="inline-flex items-center justify-center rounded-md border border-gray-200 bg-white p-1 text-gray-700 hover:bg-gray-50"
                                title={t.editValueModalTitle || 'Sửa Value'}
                                aria-label={t.editValueModalTitle || 'Sửa Value'}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteValue(jv.valueId, jv.typeId)}
                                className="inline-flex items-center justify-center rounded-md border border-gray-200 bg-white p-1 text-red-600 hover:bg-red-50"
                                title={t.confirmDeleteValue || 'Xóa Value'}
                                aria-label={t.confirmDeleteValue || 'Xóa Value'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTypeForValue(jv.typeId ? String(jv.typeId) : '');
                              setShowAddValueModal(true);
                            }}
                            className="inline-flex shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white p-1 text-blue-600 hover:bg-blue-50"
                            title={t.addValueModalTitle || 'Thêm Value'}
                            aria-label={t.addValueModalTitle || 'Thêm Value'}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <select
                        value={jv.valueId ?? ''}
                        onChange={(e) => {
                          const newJobValues = [...jobValues];
                          newJobValues[index] = { ...newJobValues[index], valueId: e.target.value ? parseInt(e.target.value, 10) : '', value: newJobValues[index].value ?? '', isRequired: newJobValues[index].isRequired ?? false };
                          setJobValues(newJobValues);
                        }}
                        disabled={!jv.typeId}
                        required={jv.typeId === 2}
                        className={`w-full px-2 py-1.5 border rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-gray-100 disabled:cursor-not-allowed ${jv.typeId === 2 && !jv.valueId ? 'border-red-500' : 'border-gray-300'}`}
                      >
                        <option value="">{uiText('Chọn Value', 'Select Value', 'Valueを選択')}{jv.typeId === 2 ? ' *' : ''}</option>
                        {(valuesByType[jv.typeId] || []).map((value, valIdx) => (
                          <option key={`val-${jv.typeId}-${value.id}-${valIdx}`} value={value.id}>
                            {pickByLanguage(value, 'valuename')}
                            {value.comparisonOperator && (
                              ` (${value.comparisonOperator} ${value.comparisonValue || ''}${value.comparisonOperator === 'between' ? ` - ${value.comparisonValueEnd || ''}` : ''})`
                            )}
                          </option>
                        ))}
                      </select>
                      {jv.typeId === 2 && !jv.valueId && (
                        <p className="text-[10px] text-red-500 mt-1">{uiText('Vui lòng chọn Value (bắt buộc cho Type này)', 'Please select a Value (required for this Type)', 'Valueを選択してください（このTypeでは必須）')}</p>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-900 mb-1">
                      {uiText('Giá trị cụ thể (value)', 'Specific value (value)', '具体的な値（value）')}
                      {!(Number(jv.typeId) === 7 && Number(jv.valueId) === 34) && formData.jobCommissionType === 'fixed' && (
                        <span className="text-gray-500 text-[10px] ml-1">({getJobCurrencyShortLabel(formData.salaryCurrency)})</span>
                      )}
                      {!(Number(jv.typeId) === 7 && Number(jv.valueId) === 34) && formData.jobCommissionType === 'percent' && <span className="text-gray-500 text-[10px] ml-1">(%)</span>}
                    </label>
                    {Number(jv.typeId) === 7 && Number(jv.valueId) === 34 ? (
                      <div>
                        <input
                          type="text"
                          value={jv.value || ''}
                          onChange={(e) => {
                            const newJobValues = [...jobValues];
                            newJobValues[index] = { ...newJobValues[index], value: e.target.value, typeId: newJobValues[index].typeId, valueId: newJobValues[index].valueId, isRequired: newJobValues[index].isRequired ?? false };
                            setJobValues(newJobValues);
                          }}
                          placeholder={uiText('VD: 01 tháng lương nhân viên', 'E.g.: 1 month of employee salary', '例: 社員の月給1か月分')}
                          className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <p className="text-[10px] text-gray-500 mt-1">{uiText('Giá trị text hiển thị cho Admin', 'Text value displayed to Admin', '管理者に表示するテキスト値')}</p>
                      </div>
                    ) : (
                      <div>
                        <div className="relative">
                          <input
                            type="number"
                            step={formData.jobCommissionType === 'percent' ? '0.01' : '1'}
                            min="0"
                            max={formData.jobCommissionType === 'percent' ? '100' : undefined}
                            value={jv.value || ''}
                            onChange={(e) => {
                              const inputValue = e.target.value;
                              if (formData.jobCommissionType === 'percent' && inputValue && parseFloat(inputValue) > 100) {
                                alert(uiText('Phần trăm không được vượt quá 100%', 'The percentage must not exceed 100%', 'パーセンテージは100%を超えてはいけません'));
                                return;
                              }
                              const newJobValues = [...jobValues];
                              newJobValues[index] = { ...newJobValues[index], value: inputValue, typeId: newJobValues[index].typeId, valueId: newJobValues[index].valueId, isRequired: newJobValues[index].isRequired ?? false };
                              setJobValues(newJobValues);
                            }}
                            placeholder={
                              formData.jobCommissionType === 'fixed'
                                ? `VD: 50000000 (${getJobCurrencyShortLabel(formData.salaryCurrency)})`
                                : 'VD: 30 (%)'
                            }
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          {formData.jobCommissionType === 'percent' && jv.value && (
                            <span className="absolute right-2 top-1/2 transform -translate-y-1/2 text-[10px] text-gray-500">%</span>
                          )}
                          {formData.jobCommissionType === 'fixed' && jv.value && (
                            <span className="absolute right-2 top-1/2 transform -translate-y-1/2 text-[10px] text-gray-500">
                              {getJobCurrencyShortLabel(formData.salaryCurrency)}
                            </span>
                          )}
                        </div>
                        {formData.jobCommissionType === 'percent' && jv.value && parseFloat(jv.value) > 100 && (
                          <p className="text-[10px] text-red-500 mt-1">{uiText('Phần trăm không được vượt quá 100%', 'Percentage must not exceed 100%', 'パーセントは100%を超えられません')}</p>
                        )}
                        {jv.value && formData.jobCommissionType === 'fixed' && (
                          <p className="text-[10px] text-gray-500 mt-1">
                            {formatFixedAmountWithCurrency(jv.value, formData.salaryCurrency)}
                          </p>
                        )}
                        {jv.value && formData.jobCommissionType === 'percent' && (
                          <p className="text-[10px] text-gray-500 mt-1">{parseFloat(jv.value)}%</p>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={jv.isRequired || false}
                      onChange={(e) => {
                        const newJobValues = [...jobValues];
                        newJobValues[index] = { ...newJobValues[index], isRequired: e.target.checked, typeId: newJobValues[index].typeId, valueId: newJobValues[index].valueId, value: newJobValues[index].value ?? '' };
                        setJobValues(newJobValues);
                      }}
                      className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                    />
                    <label className="text-xs font-semibold text-gray-900">{uiText('Bắt buộc', 'Required', '必須')}</label>
                  </div>
                  {Number(jv.typeId) === 7 && Number(jv.valueId) === 34 && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-900 mb-1">
                        {uiText('Giá trị hiển thị cho CTV', 'Value displayed to collaborators', '協力者に表示する値')}{' '}
                        <span className="text-gray-500 text-[10px] ml-1">
                          ({getJobCurrencyShortLabel(formData.salaryCurrency)})
                        </span>
                      </label>
                      <input
                        type="text"
                        value={jv.viewOnCollaborator || ''}
                        onChange={(e) => {
                          const newJobValues = [...jobValues];
                          newJobValues[index] = { ...newJobValues[index], viewOnCollaborator: e.target.value };
                          setJobValues(newJobValues);
                        }}
                        placeholder={uiText('VD: 300000 hoặc 300000 - 400000', 'E.g.: 300000 or 300000 - 400000', '例: 300000 または 300000 - 400000')}
                        className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <p className="text-[10px] text-gray-500 mt-1">{uiText('Số tiền sẽ được nhân với % level CTV. Hỗ trợ dạng min - max.', 'The amount will be multiplied by the collaborator level %. Supports min - max format.', '金額は協力者レベルの%と掛け合わされます。min - max形式に対応しています。')}</p>
                    </div>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => setJobValues([...jobValues, { typeId: '', valueId: '', value: '', isRequired: false }])}
                className="w-full px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:border-blue-600 hover:text-blue-600 transition-colors flex items-center justify-center gap-2"
              >
                <Plus className="w-3.5 h-3.5" />
                {uiText('Thêm Job Value', 'Add Job Value', 'Job Valueを追加')}
              </button>
              {errors.jobValues && <p className="text-[10px] text-red-500 mt-2">{errors.jobValues}</p>}
            </div>
          </div>

          {/* Status & Options */}
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-gray-900 mb-3 pb-2.5 border-b border-gray-100">
              {t.jobOptionsSectionTitle || 'Tùy chọn'}
            </h2>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="isPinned"
                  checked={formData.isPinned}
                  onChange={handleInputChange}
                  className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                />
                <label className="text-xs font-semibold text-gray-900">
                  {uiText('Ghim lên đầu', 'Pin to top', '先頭に固定')}
                </label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="isHot"
                  checked={formData.isHot}
                  onChange={handleInputChange}
                  className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                />
                <label className="text-xs font-semibold text-gray-900">
                  {uiText('Việc làm hot', 'Hot job', '注目求人')}
                </label>
              </div>
            </div>
          </div>
        </div>
        )}
      </form>
        </div>

        {/* Cột phải: Preview JD — không bar tiêu đề; đồng bộ AddCandidateForm */}
        <div className={`${previewStickyClass} ${isNarrow && viewTab === 'form' ? 'hidden' : ''}`}>
          <div
            className={`${previewPanelClass} business-jd-preview-wrap`}
            style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}
          >
              <div className="flex-1 overflow-y-auto min-h-0 min-w-0 bg-white">
                {/* JD theo ngôn ngữ: Vi / EN / JP — đồng bộ với tab form */}
                <JdTemplate
                  key={jdTemplateSyncKey}
                  lang={languageTab}
                  formData={formData}
                  setFormData={setFormData}
                  recruitingCompany={recruitingCompany}
                  setRecruitingCompany={setRecruitingCompany}
                  categories={categories}
                  jobValues={jobValues}
                  workingLocations={workingLocations}
                  setWorkingLocations={setWorkingLocations}
                  japanPrefectureTrees={japanPrefTreeCache}
                  salaryRanges={salaryRanges}
                  setSalaryRanges={setSalaryRanges}
                  salaryRangeDetails={salaryRangeDetails}
                  setSalaryRangeDetails={setSalaryRangeDetails}
                  workingLocationDetails={workingLocationDetails}
                  setWorkingLocationDetails={setWorkingLocationDetails}
                  overtimeAllowances={overtimeAllowances}
                  overtimeAllowanceDetails={overtimeAllowanceDetails}
                  setOvertimeAllowanceDetails={setOvertimeAllowanceDetails}
                  requirements={requirements}
                  setRequirements={setRequirements}
                  workingHours={workingHours}
                  workingHourDetails={workingHourDetails}
                  setWorkingHourDetails={setWorkingHourDetails}
                  jobBenefitRows={jobBenefitRows}
                  setJobBenefitRows={setJobBenefitRows}
                />
              </div>

            <div className="flex items-center gap-2 px-3 py-2 border-t flex-shrink-0" style={{ borderColor: '#e5e7eb' }}>
              <button
                type="button"
                onClick={handlePreviewJdPdf}
                disabled={jdPdfLoading}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                style={{
                  backgroundColor: jdPdfLoading ? '#93c5fd' : '#2563eb',
                  color: 'white',
                  opacity: jdPdfLoading ? 0.6 : 1,
                  cursor: jdPdfLoading ? 'not-allowed' : 'pointer'
                }}
              >
                <Eye className="w-3.5 h-3.5" />
                {jdPdfLoading ? uiText('Đang tạo...', 'Creating...', '作成中...') : 'Xem PDF'}
              </button>
              <button
                type="button"
                onClick={handleDownloadJdPdf}
                disabled={jdPdfLoading}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                style={{
                  backgroundColor: '#f3f4f6',
                  color: '#111827',
                  border: '1px solid #e5e7eb'
                }}
              >
                <Download className="w-3.5 h-3.5" />
                {uiText('Tải JD', 'Download JD', 'JDをダウンロード')}
              </button>
              <div className="flex-1" />
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Add Type */}
      {showAddTypeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowAddTypeModal(false)}>
          <div className="bg-white rounded-lg p-4 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-gray-900">{t.addTypeModalTitle}</h3>
              <button
                onClick={() => {
                  setShowAddTypeModal(false);
                  setNewTypeName('');
                  setNewTypeNameEn('');
                  setNewTypeNameJp('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.typeNameLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder={t.typeNamePlaceholder}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">{t.typeNameEnLabel}</label>
                <input
                  type="text"
                  value={newTypeNameEn}
                  onChange={(e) => setNewTypeNameEn(e.target.value)}
                  placeholder={t.typeNamePlaceholder}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">{t.typeNameJpLabel}</label>
                <input
                  type="text"
                  value={newTypeNameJp}
                  onChange={(e) => setNewTypeNameJp(e.target.value)}
                  placeholder={t.typeNamePlaceholder}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddTypeModal(false);
                    setNewTypeName('');
                    setNewTypeNameEn('');
                    setNewTypeNameJp('');
                    setCvField('');
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold hover:bg-gray-200 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleCreateType}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  {t.createType}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Type */}
      {showEditTypeModal && editingType && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowEditTypeModal(false)}>
          <div className="bg-white rounded-lg p-4 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-gray-900">{t.editTypeModalTitle}</h3>
              <button
                onClick={() => {
                  setShowEditTypeModal(false);
                  setEditingType(null);
                  setNewTypeName('');
                  setNewTypeNameEn('');
                  setNewTypeNameJp('');
                  setCvField('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.typeNameLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder={t.typeNamePlaceholderEdit}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">{t.typeNameEnLabel}</label>
                <input
                  type="text"
                  value={newTypeNameEn}
                  onChange={(e) => setNewTypeNameEn(e.target.value)}
                  placeholder={t.typeNamePlaceholderEdit}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">{t.typeNameJpLabel}</label>
                <input
                  type="text"
                  value={newTypeNameJp}
                  onChange={(e) => setNewTypeNameJp(e.target.value)}
                  placeholder={t.typeNamePlaceholderEdit}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">{t.cvFieldLabel}</label>
                <select
                  value={cvField}
                  onChange={(e) => setCvField(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t.cvFieldNoCompare}</option>
                  <option value="jlptLevel">jlptLevel (JLPT Level)</option>
                  <option value="experienceYears">{uiText('experienceYears (Số năm kinh nghiệm)', 'experienceYears (Years of experience)', 'experienceYears（経験年数）')}</option>
                  <option value="specialization">{uiText('specialization (Chuyên ngành)', 'specialization (Specialty)', 'specialization（専門分野）')}</option>
                  <option value="qualification">{uiText('qualification (Bằng cấp)', 'qualification (Qualification)', 'qualification（資格）')}</option>
                </select>
                <p className="text-[10px] text-gray-500 mt-1">{t.cvFieldHint}</p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditTypeModal(false);
                    setEditingType(null);
                    setNewTypeName('');
                    setNewTypeNameEn('');
                    setNewTypeNameJp('');
                    setCvField('');
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold hover:bg-gray-200 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleEditType}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  {t.updateType}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Value */}
      {showAddValueModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowAddValueModal(false)}>
          <div className="bg-white rounded-lg p-4 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-gray-900">{t.addValueModalTitle}</h3>
              <button
                onClick={() => {
                  setShowAddValueModal(false);
                  setNewValueNames('');
                  setNewValueNamesEn('');
                  setNewValueNamesJp('');
                  setSelectedTypeForValue('');
                  setUseComparisonOperator(false);
                  setComparisonOperator('');
                  setComparisonValue('');
                  setComparisonValueEnd('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.typeLabel} <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedTypeForValue}
                  onChange={(e) => setSelectedTypeForValue(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t.selectType}</option>
                  {types.map((type, typeIdx) => (
                    <option key={`type-modal-${type.id}-${typeIdx}`} value={type.id}>
                      {pickByLanguage(type, 'typename')}
                    </option>
                  ))}
                </select>
              </div>
              
              {/* Comparison Operator Toggle */}
              <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={useComparisonOperator}
                  onChange={(e) => {
                    setUseComparisonOperator(e.target.checked);
                    if (!e.target.checked) {
                      setComparisonOperator('');
                      setComparisonValue('');
                      setComparisonValueEnd('');
                    }
                  }}
                  className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                />
                <label className="text-xs font-semibold text-gray-900">{t.useComparisonOperator}</label>
              </div>
              
              {useComparisonOperator && (
                <div className="space-y-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div>
                    <label className={fieldLabelClass} style={{ color: '#111827' }}>
                      {t.comparisonOperatorLabel} <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={comparisonOperator}
                      onChange={(e) => handleComparisonOperatorChange(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">{t.selectOperator}</option>
                      <option value=">=">{uiText('Lớn hơn hoặc bằng (>=)', 'Greater than or equal (>=)', '以上 (>=)')}</option>
                      <option value="<=">{uiText('Nhỏ hơn hoặc bằng (<=)', 'Less than or equal (<=)', '以下 (<=)')}</option>
                      <option value=">">{uiText('Lớn hơn (>)', 'Greater than (>)', 'より大きい (>)')}</option>
                      <option value="<">{uiText('Nhỏ hơn (<)', 'Less than (<)', 'より小さい (<)')}</option>
                      <option value="=">{uiText('Bằng (=)', 'Equal (=)', '等しい (=)')}</option>
                      <option value="between">{uiText('Trong khoảng (between)', 'Between (between)', '範囲内（between）')}</option>
                    </select>
                    <p className="text-[10px] text-gray-500 mt-1">
                      <strong>{t.comparisonNote}</strong>
                      <br />
                      <strong>{t.comparisonExample}</strong>
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={fieldLabelClass} style={{ color: '#111827' }}>
                        {t.comparisonValueLabel} <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={comparisonValue}
                        onChange={(e) => setComparisonValue(e.target.value)}
                        placeholder={uiText('VD: 3 (cho N3 hoặc 3 năm)', 'E.g.: 3 (for N3 or 3 years)', '例: 3（N3または3年）')}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    {comparisonOperator === 'between' && (
                      <div>
                        <label className={fieldLabelClass} style={{ color: '#111827' }}>
                          {t.comparisonValueEndLabel} <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={comparisonValueEnd}
                          onChange={(e) => setComparisonValueEnd(e.target.value)}
                          placeholder={uiText('VD: 5 (cho N5 hoặc 5 năm)', 'E.g.: 5 (for N5 or 5 years)', '例: 5（N5または5年）')}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.valueNameLabel} <span className="text-red-500">*</span>
                  {!useComparisonOperator && (
                    <span className="text-gray-500 text-[10px] ml-2">{t.valueNameMultiHint}</span>
                  )}
                  {useComparisonOperator && (
                    <span className="text-gray-500 text-[10px] ml-2">{t.valueNameSingleHint}</span>
                  )}
                </label>
                {useComparisonOperator ? (
                  <input
                    type="text"
                    value={newValueNames}
                    onChange={(e) => setNewValueNames(e.target.value)}
                    placeholder={uiText('VD: Từ N3 trở lên, Trên 3 năm kinh nghiệm...', 'E.g.: N3 or above, over 3 years of experience...', '例: N3以上、3年以上の経験...')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    autoFocus
                  />
                ) : (
                  <textarea
                    value={newValueNames}
                    onChange={(e) => setNewValueNames(e.target.value)}
                    placeholder="VD:&#10;Junior&#10;Senior&#10;Expert"
                    rows="4"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                    autoFocus
                  />
                )}
                {!useComparisonOperator && (
                  <>
                    <div className="mt-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">{t.valueNameEnLabel}</label>
                      <textarea
                        value={newValueNamesEn}
                        onChange={(e) => setNewValueNamesEn(e.target.value)}
                        placeholder="English, one per line"
                        rows="3"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                      />
                    </div>
                    <div className="mt-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">{t.valueNameJpLabel}</label>
                      <textarea
                        value={newValueNamesJp}
                        onChange={(e) => setNewValueNamesJp(e.target.value)}
                        placeholder="日本語、1行に1つ"
                        rows="3"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                      />
                    </div>
                  </>
                )}
                {useComparisonOperator && (
                  <>
                    <div className="mt-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">{t.valueNameEnLabel}</label>
                      <input
                        type="text"
                        value={newValueNamesEn}
                        onChange={(e) => setNewValueNamesEn(e.target.value)}
                        placeholder="English"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="mt-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">{t.valueNameJpLabel}</label>
                      <input
                        type="text"
                        value={newValueNamesJp}
                        onChange={(e) => setNewValueNamesJp(e.target.value)}
                        placeholder="日本語"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </>
                )}
                {!useComparisonOperator && (
                  <p className="text-[10px] text-gray-500 mt-1">
                    {uiText('Nhập nhiều Value, mỗi Value trên một dòng. Hệ thống sẽ tạo tất cả các Value cùng lúc.', 'Enter multiple Values, one per line. The system will create all Values at once.', '複数のValueを1行に1つずつ入力してください。すべてのValueを一括で作成します。')}
                  </p>
                )}
                {useComparisonOperator && (
                  <p className="text-[10px] text-gray-500 mt-1">
                    {uiText('Ví dụ: "Từ N3 trở lên", "Trên 3 năm kinh nghiệm", "Từ 2 đến 5 năm"', 'Example: "N3 or above", "Over 3 years of experience", "2 to 5 years"', '例：「N3以上」「3年以上の経験」「2〜5年」')}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddValueModal(false);
                    setNewValueNames('');
                    setNewValueNamesEn('');
                    setNewValueNamesJp('');
                    setSelectedTypeForValue('');
                    setUseComparisonOperator(false);
                    setComparisonOperator('');
                    setComparisonValue('');
                    setComparisonValueEnd('');
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold hover:bg-gray-200 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleCreateValue}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  {useComparisonOperator ? t.createValue : t.createValues}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Value */}
      {showEditValueModal && editingValue && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowEditValueModal(false)}>
          <div className="bg-white rounded-lg p-4 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-gray-900">{t.editValueModalTitle}</h3>
              <button
                onClick={() => {
                  setShowEditValueModal(false);
                  setEditingValue(null);
                  setNewValueNames('');
                  setNewValueNameEn('');
                  setNewValueNameJp('');
                  setSelectedTypeForValue('');
                  setUseComparisonOperator(false);
                  setComparisonOperator('');
                  setComparisonValue('');
                  setComparisonValueEnd('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.typeLabel} <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedTypeForValue}
                  onChange={(e) => setSelectedTypeForValue(e.target.value)}
                  disabled
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 bg-gray-100"
                >
                  <option value="">{t.selectType}</option>
                  {types.map((type, typeIdx) => (
                    <option key={`type-edit-${type.id}-${typeIdx}`} value={type.id}>
                      {pickByLanguage(type, 'typename')}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-gray-500 mt-1">{t.cannotChangeTypeWhenEdit}</p>
              </div>
              
              {/* Comparison Operator Toggle */}
              <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={useComparisonOperator}
                  onChange={(e) => {
                    setUseComparisonOperator(e.target.checked);
                    if (!e.target.checked) {
                      setComparisonOperator('');
                      setComparisonValue('');
                      setComparisonValueEnd('');
                    }
                  }}
                  className="w-3.5 h-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
                />
                <label className="text-xs font-semibold text-gray-900">{t.useComparisonOperator}</label>
              </div>
              
              {useComparisonOperator && (
                <div className="space-y-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div>
                    <label className={fieldLabelClass} style={{ color: '#111827' }}>
                      {t.comparisonOperatorLabel} <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={comparisonOperator}
                      onChange={(e) => handleComparisonOperatorChange(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">{t.selectOperator}</option>
                      <option value=">=">{uiText('Lớn hơn hoặc bằng (>=)', 'Greater than or equal (>=)', '以上 (>=)')}</option>
                      <option value="<=">{uiText('Nhỏ hơn hoặc bằng (<=)', 'Less than or equal (<=)', '以下 (<=)')}</option>
                      <option value=">">{uiText('Lớn hơn (>)', 'Greater than (>)', 'より大きい (>)')}</option>
                      <option value="<">{uiText('Nhỏ hơn (<)', 'Less than (<)', 'より小さい (<)')}</option>
                      <option value="=">{uiText('Bằng (=)', 'Equal (=)', '等しい (=)')}</option>
                      <option value="between">{uiText('Trong khoảng (between)', 'Between (between)', '範囲内（between）')}</option>
                    </select>
                    <p className="text-[10px] text-gray-500 mt-1">
                      <strong>{t.comparisonNote}</strong>
                      <br />
                      <strong>{t.comparisonExample}</strong>
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={fieldLabelClass} style={{ color: '#111827' }}>
                        {t.comparisonValueLabel} <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={comparisonValue}
                        onChange={(e) => setComparisonValue(e.target.value)}
                        placeholder={uiText('VD: 3 (cho N3 hoặc 3 năm)', 'E.g.: 3 (for N3 or 3 years)', '例: 3（N3または3年）')}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    {comparisonOperator === 'between' && (
                      <div>
                        <label className={fieldLabelClass} style={{ color: '#111827' }}>
                          {t.comparisonValueEndLabel} <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={comparisonValueEnd}
                          onChange={(e) => setComparisonValueEnd(e.target.value)}
                          placeholder={uiText('VD: 5 (cho N5 hoặc 5 năm)', 'E.g.: 5 (for N5 or 5 years)', '例: 5（N5または5年）')}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">
                  {t.valueNameLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newValueNames}
                  onChange={(e) => setNewValueNames(e.target.value)}
                  placeholder={uiText('VD: Từ N3 trở lên, Trên 3 năm kinh nghiệm...', 'E.g.: N3 or above, over 3 years of experience...', '例: N3以上、3年以上の経験...')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  autoFocus
                />
                <p className="text-[10px] text-gray-500 mt-1">
                  {uiText('Ví dụ: "Từ N3 trở lên", "Trên 3 năm kinh nghiệm", "Từ 2 đến 5 năm"', 'Example: "N3 or above", "Over 3 years of experience", "2 to 5 years"', '例：「N3以上」「3年以上の経験」「2〜5年」')}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">{t.valueNameEnLabel}</label>
                <input
                  type="text"
                  value={newValueNameEn}
                  onChange={(e) => setNewValueNameEn(e.target.value)}
                  placeholder="English"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-900 mb-2">{t.valueNameJpLabel}</label>
                <input
                  type="text"
                  value={newValueNameJp}
                  onChange={(e) => setNewValueNameJp(e.target.value)}
                  placeholder="日本語"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditValueModal(false);
                    setEditingValue(null);
                    setNewValueNames('');
                    setNewValueNameEn('');
                    setNewValueNameJp('');
                    setSelectedTypeForValue('');
                    setUseComparisonOperator(false);
                    setComparisonOperator('');
                    setComparisonValue('');
                    setComparisonValueEnd('');
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold hover:bg-gray-200 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleEditValue}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  {t.updateValue}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Popup preview JD PDF – fullscreen modal giống AddCandidateForm */}
      {showJdPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
          onClick={closeJdPreviewModal}
        >
          <div
            className="relative rounded-xl shadow-2xl flex flex-col bg-white overflow-hidden"
            style={{ width: '95vw', maxWidth: '960px', maxHeight: '95vh' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2 border-b flex-shrink-0" style={{ borderColor: '#e5e7eb' }}>
              <span className="text-sm font-semibold truncate" style={{ color: '#111827' }}>
                {jdPdfPreviewUrl ? 'Preview JD (PDF)' : 'Preview JD'}
              </span>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadJdPdf}
                  disabled={jdPreviewLoading || !jdPdfPreviewUrl}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none"
                  style={{ color: '#2563eb', border: '1px solid #bfdbfe', backgroundColor: '#eff6ff' }}
                  title={uiText('Tải file JD PDF', 'Download JD PDF file', 'JD PDFファイルをダウンロード')}
                >
                  <Download className="w-4 h-4" />
                  {uiText('Tải PDF', 'Download PDF', 'PDFをダウンロード')}
                </button>
                <button
                  type="button"
                  onClick={closeJdPreviewModal}
                  className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 hover:text-gray-900"
                  aria-label={uiText('Đóng', 'Close', '閉じる')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            {jdPreviewLoading ? (
              <div className="flex items-center justify-center p-16">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-t-transparent" style={{ borderColor: '#2563eb' }} />
              </div>
            ) : (
              <iframe
                key={jdPdfPreviewUrl || 'empty'}
                title="Preview JD PDF"
                src={jdPdfPreviewUrl || undefined}
                className="w-full border-0 flex-1 min-h-0 bg-neutral-100"
                style={{ minHeight: '75vh', height: '75vh' }}
              />
            )}
          </div>
        </div>
      )}
    </div>
    </div>
  );
};

export default AdminAddJobPage;
export { AdminAddJobPage };

