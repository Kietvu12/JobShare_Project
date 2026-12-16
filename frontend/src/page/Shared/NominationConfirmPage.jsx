import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Briefcase, Folder, CheckSquare, Square, ChevronRight, User, BriefcaseBusiness, ClipboardList, BadgeCheck, GraduationCap, MapPin, Mail, Phone, Calendar, Edit, Save, X, AlertTriangle, ListTree, ChevronDown } from 'lucide-react';
import { useNominationFlow } from '../../hooks/useNominationFlow';
import JobCategoryPickerModal from '../../component/Shared/JobCategoryPickerModal.jsx';
import { useNotification } from '../../context/NotificationContext';
import { uiText } from '../../utils/uiText.js';

const RESIDENCE_STATUS_OPTIONS = [
  { value: 'engineer', vi: 'Visa kỹ sư / tri thức nhân văn / nghiệp vụ quốc tế', en: 'Engineer/Specialist in Humanities/International Services', ja: '技術・人文知識・国際業務' },
  { value: 'ssw', vi: 'Visa kỹ năng đặc định', en: 'Specified Skilled Worker', ja: '特定技能' },
  { value: 'student', vi: 'Visa du học', en: 'Student', ja: '留学' },
  { value: 'pr', vi: 'Vĩnh trú', en: 'Permanent resident', ja: '永住者' },
  { value: 'spouse', vi: 'Vợ/chồng người Nhật', en: 'Spouse of Japanese national', ja: '日本人の配偶者等' },
  { value: 'ltr', vi: 'Visa định trú', en: 'Long-term Resident', ja: '定住者' },
  { value: 'other', vi: 'Khác', en: 'Other', ja: 'その他' },
  { value: 'hsp', vi: 'Visa chuyên gia trình độ cao', en: 'Highly Skilled Professional', ja: '高度専門職' },
  { value: 'labor_skill', vi: 'Visa lao động kỹ năng', en: 'Technical Intern Training', ja: '技能実習' },
  { value: 'titp', vi: 'Thực tập sinh kỹ năng', en: 'Technical Intern Training', ja: '技能実習' },
  { value: 'dependent', vi: 'Visa phụ thuộc gia đình', en: 'Dependent', ja: '家族滞在' },
  { value: 'short', vi: 'Visa ngắn hạn', en: 'Short-term stay', ja: '短期滞在' },
  { value: 'ict', vi: 'Chuyển công tác nội bộ', en: 'Intra-company Transferee', ja: '企業内転勤' },
  { value: 'entertainer', vi: 'Biểu diễn / giải trí', en: 'Entertainer / Entertainment', ja: '興行' },
  { value: 'prspouse', vi: 'Vợ/chồng thường trú nhân', en: 'Spouse of Permanent Resident', ja: '永住者の配偶者等' },
  { value: 'no_requirement', vi: 'Không yêu cầu', en: 'No requirement', ja: '不要' },
];

const resolveResidenceStatusValue = (value, options = RESIDENCE_STATUS_OPTIONS) => {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const rawLower = raw.toLowerCase();
  const map = {
    engineer: 'engineer', ssw: 'ssw', student: 'student', pr: 'pr', spouse: 'spouse', ltr: 'ltr', other: 'other', hsp: 'hsp', labor_skill: 'labor_skill', titp: 'titp', dependent: 'dependent', short: 'short', ict: 'ict', entertainer: 'entertainer', prspouse: 'prspouse', no_requirement: 'no_requirement', none: 'no_requirement',
    'no requirement': 'no_requirement', 'không yêu cầu': 'no_requirement', 'khong yeu cau': 'no_requirement', '不要': 'no_requirement',
    '1': 'engineer', '2': 'ssw', '3': 'student', '4': 'pr', '5': 'spouse', '6': 'ltr', '7': 'other', '8': 'hsp', '9': 'labor_skill', '10': 'dependent', '11': 'short', '12': 'ict', '13': 'entertainer', '14': 'titp', '15': 'prspouse',
  };
  if (map[rawLower]) return map[rawLower];
  const labelMatch = options.find((opt) => [opt.vi, opt.en, opt.ja, opt.jp].some((label) => label && String(label).trim().toLowerCase() === rawLower));
  return labelMatch?.value || rawLower;
};

const normalizeStatusList = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return trimmed.split(',');
      }
    }
    return trimmed.split(',');
  }
  if (typeof value === 'object' && value) {
    if (Array.isArray(value.value)) return value.value;
    return [value.value || value.vi || value.en || value.ja || value.label || value.name || value.title || ''];
  }
  return value ? [value] : [];
};

const resolveJobResidenceStatusList = (job) => {
  if (!job) return [];
  const sources = [
    job.residenceStatuses,
    job.residence_statuses,
    job.residenceStatus,
    job.residence_status,
  ];
  for (const source of sources) {
    const list = normalizeStatusList(source);
    if (list.length > 0) return list;
  }
  return [];
};

const NominationConfirmPage = ({ variant = 'agent' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const notify = useNotification();
  const flow = useNominationFlow({ variant });
  const tx = flow.pickByLanguage;
  const cvSelectAttemptRef = useRef(null);
  const [selectedFolderPath, setSelectedFolderPath] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [jobCategoryModalOpen, setJobCategoryModalOpen] = useState(false);
  const [cvSelectFailed, setCvSelectFailed] = useState(false);

  const nominatePath = flow.isAdmin
    ? `/admin/jobs/${flow.jobId}/nominate`
    : flow.isApplicantCandidate
      ? `${flow.applicantPrefix}/jobs/${flow.jobId}/nominate`
      : `/agent/jobs/${flow.jobId}/nominate`;

  useEffect(() => {
    const selectedCvId = location.state?.selectedCvId;
    if (!selectedCvId) return;
    if (cvSelectAttemptRef.current === selectedCvId) return;
    cvSelectAttemptRef.current = selectedCvId;
    setCvSelectFailed(false);

    flow.handleSelectCV(selectedCvId).then((ok) => {
      if (ok) return;
      const msg = flow.t?.duplicateCVWarning
        || tx('Hồ sơ này không thể tiến cử (có thể do trùng lặp hoặc không hợp lệ).', 'This profile cannot be nominated (it may be a duplicate or invalid).', 'このプロフィールは推薦できません（重複または無効の可能性があります）。');
      setCvSelectFailed(true);
      notify.error(msg);
      navigate(nominatePath, {
        replace: true,
        state: {
          nominateCreateError: msg,
          selectedCvId: null,
        },
      });
    });
  }, [location.state?.selectedCvId, flow.handleSelectCV, flow.t, navigate, nominatePath, notify]);

  const applicantCvLoadAttemptedRef = useRef(false);
  useEffect(() => {
    if (!flow.isApplicantCandidate || flow.selectedCV || flow.loadingCVs) return;
    if (applicantCvLoadAttemptedRef.current) return;
    applicantCvLoadAttemptedRef.current = true;
    flow.loadCVStorages?.();
  }, [flow.isApplicantCandidate, flow.selectedCV, flow.loadingCVs, flow.loadCVStorages]);

  useEffect(() => {
    const first = flow.selectedCV?.cvOriginalPath || flow.selectedCV?.curriculumVitae || '';
    if (!selectedFolderPath && first) setSelectedFolderPath(first);
  }, [flow.selectedCV, selectedFolderPath]);

  const getFieldValue = (...values) => values.find((value) => value != null && String(value).trim() !== '') || '';
  const normalizeResidenceStatusValue = (value) => resolveResidenceStatusValue(value);
  const isNoVisaRequirement = (value) => {
    const normalized = normalizeResidenceStatusValue(value);
    return normalized === 'no_requirement';
  };
  const getResidenceStatusLabel = (value, lang = flow.language || 'vi') => {
    const rawValue = typeof value === 'object' && value ? (value.value || value.vi || value.en || value.ja || value.jp) : value;
    const normalized = normalizeResidenceStatusValue(rawValue);
    const opt = RESIDENCE_STATUS_OPTIONS.find((item) => item.value === normalized);
    if (!opt) return rawValue || '';
    if (lang === 'en') return opt.en;
    if (lang === 'ja') return opt.ja || opt.jp || opt.vi;
    return opt.vi;
  };
  const jobResidenceRequiredValues = useMemo(
    () => resolveJobResidenceStatusList(flow.job).map(normalizeResidenceStatusValue).filter(Boolean),
    [flow.job?.residenceStatuses, flow.job?.residence_statuses, flow.job?.residenceStatus, flow.job?.residence_status]
  );
  const effectiveJobResidenceRequirements = useMemo(
    () => jobResidenceRequiredValues.filter((value) => !isNoVisaRequirement(value)),
    [jobResidenceRequiredValues]
  );
  const jobRequiresVisa = effectiveJobResidenceRequirements.length > 0;
  const currentResidenceStatusValue = normalizeResidenceStatusValue(getFieldValue(flow.cvEditData.jpResidenceStatus, flow.selectedCV?.jpResidenceStatus, flow.selectedCV?.jp_residence_status, flow.selectedCV?.residenceStatus, flow.selectedCV?.residence_status, flow.selectedCV?.visaStatus));
  const missingResidenceStatus = jobRequiresVisa && !currentResidenceStatusValue;
  const residenceStatusMismatch = jobRequiresVisa && Boolean(currentResidenceStatusValue) && !effectiveJobResidenceRequirements.includes(currentResidenceStatusValue);
  const candidateVisaSelectOptions = useMemo(
    () => RESIDENCE_STATUS_OPTIONS
      .filter((opt) => opt.value !== 'no_requirement')
      .map((opt) => ({
        value: opt.value,
        label: getResidenceStatusLabel(opt.value, flow.language || 'vi'),
      })),
    [flow.language]
  );
  const requiredVisaLabels = useMemo(
    () => effectiveJobResidenceRequirements.map((value) => getResidenceStatusLabel(value, flow.language || 'vi')).join(', '),
    [effectiveJobResidenceRequirements, flow.language]
  );
  const confirmEditValue = (key, value) => {
    if (key === 'jpResidenceStatus') {
      const normalized = value && /^\d+$/.test(String(value))
        ? String(value)
        : flow.normalizeResidenceStatusToDbValue?.(value) || value;
      flow.setCvEditData((prev) => ({ ...prev, [key]: normalized }));
      return;
    }
    flow.setCvEditData((prev) => ({ ...prev, [key]: value }));
  };

  const requiredFields = useMemo(() => {
    const candidateName = getFieldValue(flow.cvEditData.name, flow.selectedCV?.name, flow.selectedCV?.fullName);
    const jobCategory = getFieldValue(flow.cvEditData.jobCategoryName, flow.selectedCV?.jobCategoryName, flow.selectedCV?.jobCategory?.name, flow.selectedCV?.job_category_name, flow.selectedCV?.categoryName);
    const desiredPosition = getFieldValue(flow.cvEditData.desiredWorkLocation, flow.selectedCV?.desiredWorkLocation, flow.selectedCV?.desiredLocation, flow.selectedCV?.desiredPosition);
    const currentSalary = getFieldValue(flow.cvEditData.currentIncome, flow.selectedCV?.currentIncome, flow.selectedCV?.currentSalary);
    const desiredSalary = getFieldValue(flow.cvEditData.desiredIncome, flow.selectedCV?.desiredIncome, flow.selectedCV?.desiredSalary);
    const japaneseLevel = getFieldValue(flow.cvEditData.jpLevel, flow.selectedCV?.jpLevel, flow.selectedCV?.japaneseLevel, flow.selectedCV?.n5Level, flow.selectedCV?.languageLevelJp, flow.selectedCV?.jlptLevel);
    const experienceYears = getFieldValue(flow.cvEditData.experienceYears, flow.selectedCV?.experienceYears, flow.selectedCV?.yearsOfExperience, flow.selectedCV?.experienceYear, flow.selectedCV?.workExperienceYears);
    const residenceStatus = getFieldValue(flow.cvEditData.jpResidenceStatus, flow.selectedCV?.jpResidenceStatus, flow.selectedCV?.jp_residence_status, flow.selectedCV?.residenceStatus, flow.selectedCV?.statusResidence, flow.selectedCV?.residence_status, flow.selectedCV?.visaStatus);

    return {
      candidateName,
      jobCategory,
      desiredPosition,
      currentSalary,
      desiredSalary,
      japaneseLevel,
      experienceYears,
      residenceStatus,
    };
  }, [flow.cvEditData, flow.selectedCV]);

  const missingRequiredFields = useMemo(() => {
    const missing = [];
    if (!requiredFields.candidateName) missing.push('candidateName');
    if (!requiredFields.jobCategory) missing.push('jobCategory');
    if (!requiredFields.desiredPosition) missing.push('desiredPosition');
    if (!requiredFields.currentSalary) missing.push('currentSalary');
    if (!requiredFields.desiredSalary) missing.push('desiredSalary');
    if (!requiredFields.japaneseLevel) missing.push('japaneseLevel');
    if (!requiredFields.experienceYears) missing.push('experienceYears');
    if (missingResidenceStatus) missing.push('residenceStatus');
    return missing;
  }, [requiredFields, missingResidenceStatus]);

  const buildConfirmMessage = () => {
    const candidateName = requiredFields.candidateName || tx('ứng viên', 'the candidate', '候補者');
    const jobTitle = flow.job ? flow.pickByLanguage(flow.job.title, flow.job.titleEn || flow.job.title_en, flow.job.titleJp || flow.job.title_jp) : 'job';
    const cvLabel = selectedFolderPath ? selectedFolderPath.split(/[\\/]/).pop() : 'CV';
    return tx(
      `Xác nhận tiến cử ứng viên ${candidateName} {uiText('vào job $', 'to job', '求人')}{jobTitle} {uiText('với CV $', 'with CV', 'CV')}{cvLabel} ?`,
      `Confirm nominating ${candidateName} for the job ${jobTitle} with CV ${cvLabel}?`,
      `${candidateName} を求人「${jobTitle}」にCV ${cvLabel} で推薦しますか？`,
    );
  };

  const isCvEditDirty = useMemo(() => {
    const compare = (a, b) => String(a ?? '').trim() !== String(b ?? '').trim();
    return [
      compare(flow.cvEditData.name, flow.selectedCV?.name || flow.selectedCV?.fullName),
      compare(flow.cvEditData.furigana, flow.selectedCV?.furigana),
      compare(flow.cvEditData.email, flow.selectedCV?.email),
      compare(flow.cvEditData.phone, flow.selectedCV?.phone),
      compare(flow.cvEditData.birthDate, flow.selectedCV?.birthDate),
      compare(flow.cvEditData.age, flow.selectedCV?.ages || flow.selectedCV?.age),
      compare(flow.cvEditData.gender, flow.selectedCV?.gender),
      compare(flow.cvEditData.addressCurrent, flow.selectedCV?.addressCurrent || flow.selectedCV?.address),
      compare(flow.cvEditData.currentIncome, flow.selectedCV?.currentIncome || flow.selectedCV?.currentSalary),
      compare(flow.cvEditData.desiredIncome, flow.selectedCV?.desiredIncome || flow.selectedCV?.desiredSalary),
      compare(flow.cvEditData.desiredWorkLocation, flow.selectedCV?.desiredWorkLocation || flow.selectedCV?.desiredLocation || flow.selectedCV?.desiredPosition),
      compare(flow.cvEditData.nyushaTime, flow.selectedCV?.nyushaTime),
      compare(flow.cvEditData.jpLevel, flow.selectedCV?.jpLevel || flow.selectedCV?.japaneseLevel || flow.selectedCV?.n5Level || flow.selectedCV?.languageLevelJp || flow.selectedCV?.jlptLevel),
      compare(flow.cvEditData.experienceYears, flow.selectedCV?.experienceYears || flow.selectedCV?.yearsOfExperience || flow.selectedCV?.experienceYear || flow.selectedCV?.workExperienceYears),
      compare(flow.cvEditData.jpResidenceStatus, flow.selectedCV?.jpResidenceStatus || flow.selectedCV?.jp_residence_status || flow.selectedCV?.residenceStatus || flow.selectedCV?.residence_status || flow.selectedCV?.visaStatus),
      compare(flow.cvEditData.jobCategoryId, flow.selectedCV?.jobCategoryId || flow.selectedCV?.job_category_id || flow.selectedCV?.jobCategory?.id),
      compare(flow.cvEditData.jobCategoryName, flow.selectedCV?.jobCategoryName || flow.selectedCV?.jobCategory?.name || flow.selectedCV?.job_category_name || flow.selectedCV?.categoryName),
      compare(flow.cvEditData.strengths, flow.selectedCV?.strengths),
      compare(flow.cvEditData.motivation, flow.selectedCV?.motivation),
    ].some(Boolean);
  }, [flow.cvEditData, flow.selectedCV]);

  const submit = async () => {
    if (missingRequiredFields.length) return;
    setConfirmingSubmit(true);
    try {
      let currentCV = flow.selectedCV;
      if (!flow.isApplicantCandidate && (flow.editingCV || isCvEditDirty)) {
        const saved = await flow.handleSaveCVEdit();
        if (saved === false) {
          alert(tx('Không thể cập nhật hồ sơ trước khi tiến cử', 'Unable to update the profile before nominating', '推薦前にプロフィールを更新できませんでした'));
          return;
        }
        const refreshed = await flow.refreshSelectedCV?.();
        if (refreshed) currentCV = refreshed;
      }
      const currentPath = currentCV?.cvOriginalPath || currentCV?.curriculumVitae || flow.selectedCvFolderPath || '';
      const res = await flow.handleSubmitNomination({
        selectedCV: currentCV,
        selectedCvFolderPath: currentPath,
      });
      if (res?.success) {
        setShowConfirmModal(false);
        alert(tx('Thành công', 'Success', '成功しました'));
        navigate(flow.backUrl);
      } else {
        alert(res?.message || tx('Không thể gửi', 'Unable to submit', '送信できませんでした'));
      }
    } finally {
      setConfirmingSubmit(false);
    }
  };

  const handleQuickEdit = () => {
    if (!flow.selectedCV?.id) return;
    const editPath = flow.isAdmin
      ? `/admin/candidates/${flow.selectedCV.id}/edit`
      : `/agent/candidates/${flow.selectedCV.id}/edit`;
    navigate(editPath, {
      state: {
        returnTo: location.pathname,
        returnState: location.state || {},
        fromConfirm: true,
        jobId: flow.jobId,
      },
    });
  };

  const handleSavePreferredInfo = async () => {
    const saved = await flow.handleSaveCVEdit();
    if (saved === false) {
      notify.error(tx('Không thể lưu thông tin hồ sơ', 'Unable to save the profile information', 'プロフィール情報を保存できませんでした'));
      return;
    }
    notify.success(tx('Đã lưu thông tin', 'Information saved', '情報を保存しました'));
  };

  const cvFolderOptions = useMemo(() => {
    const options = [];
    if (flow.selectedCV?.cvOriginalPath) {
      options.push({
        id: 'original',
        label: 'CV_original',
        path: flow.selectedCV.cvOriginalPath,
        kind: 'original',
      });
    }
    if (flow.selectedCV?.curriculumVitae) {
      const templates = (flow.cvFileList.templates || [])
        .map((item) => item?.template)
        .filter((value, index, arr) => value && arr.indexOf(value) === index);
      templates.forEach((template) => {
        options.push({
          id: `template-${template}`,
          label: `CV_Template / ${template}`,
          path: `${flow.selectedCV.curriculumVitae}/${template}`,
          kind: 'template',
          template,
        });
      });
    }
    return options;
  }, [flow.selectedCV, flow.cvFileList]);

  const residenceStatusTags = useMemo(
    () => resolveJobResidenceStatusList(flow.job)
      .map((item) => (typeof item === 'object' && item ? (item.value || item.vi || item.en || item.ja || item.jp) : item))
      .map((item) => String(item).replace(/["'\[\]]/g, '').trim())
      .filter(Boolean)
      .map((raw) => {
        const value = normalizeResidenceStatusValue(raw);
        return { value, label: getResidenceStatusLabel(value, flow.language || 'vi') };
      })
      .filter((tag) => tag.label),
    [flow.job?.residenceStatuses, flow.job?.residence_statuses, flow.job?.residenceStatus, flow.job?.residence_status, flow.language]
  );
  const displayResidenceStatusTags = useMemo(() => {
    if (jobRequiresVisa) {
      return residenceStatusTags.filter((tag) => !isNoVisaRequirement(tag.value));
    }
    if (residenceStatusTags.some((tag) => isNoVisaRequirement(tag.value))) {
      return [{ value: 'no_requirement', label: getResidenceStatusLabel('no_requirement', flow.language || 'vi') }];
    }
    return residenceStatusTags;
  }, [jobRequiresVisa, residenceStatusTags, flow.language]);

  if (cvSelectFailed || (!flow.selectedCV && location.state?.selectedCvId)) {
    return <div className="p-6 text-sm text-gray-500">{tx('Đang quay lại chọn ứng viên...', 'Going back to candidate selection...', '候補者選択に戻っています...')}</div>;
  }

  if (!flow.selectedCV) return <div className="p-6 text-sm text-gray-500">{tx('Đang tải...', 'Loading...', '読み込み中...')}</div>;

  const asText = (value) => {
    if (value == null || value === '') return '—';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) return value.map(asText).filter((x) => x && x !== '—').join('\n') || '—';
    if (typeof value === 'object') {
      return value.content || value.contentVi || value.contentEn || value.contentJp || value.label || value.name || value.title || JSON.stringify(value);
    }
    return '—';
  };
  const salaryFieldToText = (value) => {
    const seen = new WeakSet();
    const walk = (input, depth = 0) => {
      if (input == null || input === '') return [];
      if (typeof input === 'string' || typeof input === 'number' || typeof input === 'boolean') {
        const str = String(input).trim();
        return str && str !== '—' ? [str] : [];
      }
      if (Array.isArray(input)) {
        return input.flatMap((item) => walk(item, depth + 1));
      }
      if (typeof input === 'object') {
        if (seen.has(input) || depth > 4) return [];
        seen.add(input);
        const keywordRegex = /salary|income|wage|compensation|remuneration|pay|allowance|annual|monthly|month|year|thu.?nhập|lương/i;
        const orderedKeys = [
          'salaryDetail', 'salaryContent', 'salaryContentVi', 'salaryContentEn', 'salaryContentJp',
          'estimatedSalary', 'salary', 'salaryRange', 'salaryInfo', 'salaryData',
          'annualSalary', 'monthlySalary', 'salaryYear', 'salaryMonth', 'salaryAnnual', 'salaryMonthly',
          'annualIncome', 'monthlyIncome', 'incomeYear', 'incomeMonth', 'yearlyIncome', 'monthlyWage',
          'min', 'max', 'from', 'to', 'value', 'amount', 'content', 'label', 'title', 'name',
        ];
        const collected = [];
        for (const key of orderedKeys) {
          if (input[key] != null && input[key] !== '') collected.push(...walk(input[key], depth + 1));
        }
        if (collected.length) return collected;
        const entries = Object.entries(input)
          .filter(([key, v]) => keywordRegex.test(key) && v != null && v !== '')
          .flatMap(([, v]) => walk(v, depth + 1));
        if (entries.length) return entries;
        return Object.entries(input)
          .flatMap(([, v]) => walk(v, depth + 1));
      }
      return [];
    };
    const result = walk(value)
      .map((x) => String(x).trim())
      .filter((x, idx, arr) => x && arr.indexOf(x) === idx);
    return result.length ? result.join('\n') : '—';
  };
  const experienceText = asText(flow.selectedCV?.workHistory || flow.selectedCV?.experience || flow.selectedCV?.careerHistory);
  const certificatesText = asText(flow.selectedCV?.certificates || flow.selectedCV?.certificate || flow.selectedCV?.licenses);
  const skillsText = asText(flow.selectedCV?.skills || flow.selectedCV?.skill || flow.selectedCV?.strengths);
  const jobDescription = asText(
    flow.resolveJobLocalizedDescription?.(flow.job, flow.language) ||
      flow.pickByLanguage(
        flow.job?.description,
        flow.job?.descriptionEn || flow.job?.description_en,
        flow.job?.descriptionJp || flow.job?.description_jp
      ) ||
      flow.job?.jobDescription ||
      flow.job?.content
  );
  const hiringCompanyName =
    flow.resolveJobHiringCompanyName?.(flow.job, flow.language) ||
    flow.pickByLanguage(
      flow.job?.recruitingCompany?.companyName || flow.job?.business?.companyName,
      flow.job?.recruitingCompany?.companyNameEn || flow.job?.recruitingCompany?.company_name_en || flow.job?.business?.companyNameEn,
      flow.job?.recruitingCompany?.companyNameJp || flow.job?.recruitingCompany?.company_name_jp || flow.job?.business?.companyNameJp
    );
  const jobRequirements = asText(flow.job?.requirements || flow.job?.mustHave || flow.job?.requiredSkills || flow.job?.mandatoryRequirements);
  const jobSalaryDetail = salaryFieldToText(flow.job?.salaryDetail || flow.job?.salaryContent || flow.job?.salaryContentVi || flow.job?.salaryContentEn || flow.job?.salaryContentJp);
  const jobSalary = salaryFieldToText(flow.job?.estimatedSalary || flow.job?.salary || flow.job?.salaryRange || flow.job?.salaryInfo || flow.job?.salaryData);
  const job = flow.job;

  const confirmFieldClass = (hasValue) => `rounded-xl border p-3 text-[10px] ${hasValue ? 'border-gray-200 bg-white' : 'border-red-300 bg-red-50'}`;
  const confirmFieldLabelClass = (hasValue) => `font-semibold mb-1 ${hasValue ? 'text-gray-500' : 'text-red-700'}`;
  const renderModalEditableField = ({ id, label, value, missing = false, missingText = tx('Thiếu dữ liệu, vui lòng bổ sung.', 'Missing data, please complete it.', 'データが不足しています。入力してください。'), warning = false, warningText = '', type = 'text', options = [], onOpenPicker = null }) => {
    const showValue = value ?? '';
    const inputClass = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[10px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
    return (
      <div key={id} className={confirmFieldClass(!missing && !warning)}>
        <p className={confirmFieldLabelClass(!missing && !warning)}>{label}</p>
        {type === 'select' ? (
          <select
            className={inputClass}
            value={showValue}
            onChange={(e) => confirmEditValue(id, e.target.value)}
          >
            <option value="">—</option>
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        ) : onOpenPicker ? (
          <button type="button" onClick={onOpenPicker} className="w-full flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-[10px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
            <span className="flex items-center gap-2 min-w-0">
              <ListTree className="w-3.5 h-3.5 shrink-0 text-blue-600" />
              <span className="truncate text-gray-800">{showValue || tx('Chọn ngành nghề', 'Select an industry', '業種を選択')}</span>
            </span>
            <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
          </button>
        ) : (
          <input
            className={inputClass}
            type={type}
            value={showValue}
            onChange={(e) => confirmEditValue(id, e.target.value)}
          />
        )}
        {missing && <p className="mt-1 text-red-600 font-semibold">{missingText}</p>}
        {!missing && warning && <p className="mt-1 text-amber-600 font-semibold">{warningText}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl p-4 border bg-white border-gray-200">
        <div className="flex items-center gap-2 mb-3">
          <Folder className="w-4 h-4 text-amber-500" />
          <h2 className="text-sm font-bold text-gray-900">{tx('Danh sách CV', 'CV list', 'CV一覧')}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {cvFolderOptions.map((opt) => {
            const checked = selectedFolderPath === opt.path;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedFolderPath(opt.path)}
                className="text-left rounded-xl border p-3 transition-all"
                style={{
                  backgroundColor: checked ? '#eff6ff' : 'white',
                  borderColor: checked ? '#60a5fa' : '#e5e7eb',
                }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#fef3c7' }}>
                    <Folder className="w-5 h-5 text-amber-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-gray-900 truncate">{opt.label}</p>
                      <div className="flex-shrink-0 text-blue-600">{checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}</div>
                    </div>
                    <p className="text-[10px] text-gray-500 truncate mt-1">{opt.path}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl p-5 border bg-white border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <User className="w-6 h-6 text-blue-600" />
              <h2 className="text-base font-bold text-gray-900">{tx('Thông tin ứng viên', 'Candidate information', '候補者情報')}</h2>
            </div>
            {!flow.isApplicantCandidate && !flow.editingCV ? (
              <button onClick={handleQuickEdit} className="px-3 py-1.5 rounded-lg text-[10px] font-semibold bg-blue-600 text-white flex items-center gap-1.5">
                <Edit className="w-3.5 h-3.5" />{tx('Sửa nhanh', 'Quick edit', 'クイック編集')}
              </button>
            ) : null}
          </div>

          <div className="space-y-4 text-[10px]">
            <div>
              <p className="font-semibold text-gray-500 mb-1">{tx('Họ tên', 'Full name', '氏名')}</p>
              <p className="text-gray-900">{flow.cvEditData.name || flow.selectedCV.name || '—'}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <p className="font-semibold text-gray-500 mb-1">Email</p>
                <p className="flex items-center gap-1 text-gray-900"><Mail className="w-3.5 h-3.5 text-gray-400" />{flow.cvEditData.email || flow.selectedCV.email || '—'}</p>
              </div>
              <div>
                <p className="font-semibold text-gray-500 mb-1">{tx('Số điện thoại', 'Phone number', '電話番号')}</p>
                <p className="flex items-center gap-1 text-gray-900"><Phone className="w-3.5 h-3.5 text-gray-400" />{flow.cvEditData.phone || flow.selectedCV.phone || '—'}</p>
              </div>
              <div>
                <p className="font-semibold text-gray-500 mb-1">{tx('Ngày sinh', 'Date of birth', '生年月日')}</p>
                <p className="flex items-center gap-1 text-gray-900"><Calendar className="w-3.5 h-3.5 text-gray-400" />{flow.formatDate(flow.cvEditData.birthDate || flow.selectedCV.birthDate)}</p>
              </div>
              <div>
                <p className="font-semibold text-gray-500 mb-1">{tx('Địa chỉ', 'Address', '住所')}</p>
                <p className="flex items-center gap-1 text-gray-900"><MapPin className="w-3.5 h-3.5 text-gray-400" />{flow.cvEditData.addressCurrent || flow.selectedCV.addressCurrent || flow.selectedCV.address || '—'}</p>
              </div>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-blue-700 flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />{tx('Thông tin mong muốn của ứng viên', 'Desired conditions of the candidate', '候補者の希望条件')}</p>
                {!flow.isApplicantCandidate && !flow.editingCV && (
                  <button onClick={() => flow.setEditingCV(true)} className="px-2.5 py-1 rounded-md text-[10px] font-semibold bg-white text-blue-700 border border-blue-200">{tx('Sửa', 'Edit', '編集')}</button>
                )}
              </div>

              {flow.editingCV ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Thu nhập năm hiện tại', 'Current annual income', '現在の年収')}</p>
                    <input
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[10px] bg-white"
                      value={flow.cvEditData.currentIncome || ''}
                      onChange={(e) => flow.setCvEditData((prev) => ({ ...prev, currentIncome: e.target.value }))}
                    />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Thu nhập năm mong muốn', 'Desired annual income', '希望年収')}</p>
                    <input
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[10px] bg-white"
                      value={flow.cvEditData.desiredIncome || ''}
                      onChange={(e) => flow.setCvEditData((prev) => ({ ...prev, desiredIncome: e.target.value }))}
                    />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Địa điểm làm việc mong muốn', 'Desired work location', '希望勤務地')}</p>
                    <input
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[10px] bg-white"
                      value={flow.cvEditData.desiredWorkLocation || ''}
                      onChange={(e) => flow.setCvEditData((prev) => ({ ...prev, desiredWorkLocation: e.target.value }))}
                    />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Thời gian gia nhập công ty', 'Available start date', '入社可能時期')}</p>
                    <input
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[10px] bg-white"
                      value={flow.cvEditData.nyushaTime || ''}
                      onChange={(e) => flow.setCvEditData((prev) => ({ ...prev, nyushaTime: e.target.value }))}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Thu nhập năm hiện tại', 'Current annual income', '現在の年収')}</p>
                    <p className="text-gray-900">{flow.cvEditData.currentIncome || flow.selectedCV.currentIncome || flow.selectedCV.currentSalary || '—'}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Thu nhập năm mong muốn', 'Desired annual income', '希望年収')}</p>
                    <p className="text-gray-900">{flow.cvEditData.desiredIncome || flow.selectedCV.desiredIncome || flow.selectedCV.desiredSalary || '—'}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Địa điểm làm việc mong muốn', 'Desired work location', '希望勤務地')}</p>
                    <p className="text-gray-900">{flow.cvEditData.desiredWorkLocation || flow.selectedCV.desiredWorkLocation || flow.selectedCV.desiredLocation || '—'}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-500 mb-1">{tx('Thời gian gia nhập công ty', 'Available start date', '入社可能時期')}</p>
                    <p className="text-gray-900">{flow.cvEditData.nyushaTime || flow.selectedCV.nyushaTime || '—'}</p>
                  </div>
                </div>
              )}
            </div>

            <div>
              <p className="font-semibold text-gray-500 mb-1 flex items-center gap-1"><BadgeCheck className="w-3.5 h-3.5" />{tx('Chứng chỉ', 'Certificates', '資格')}</p>
              <p className="text-gray-900 whitespace-pre-wrap">{certificatesText}</p>
            </div>

            <div>
              <p className="font-semibold text-gray-500 mb-1 flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" />{tx('Kĩ năng', 'Skills', 'スキル')}</p>
              <p className="text-gray-900 whitespace-pre-wrap">{skillsText}</p>
            </div>

            <div>
              <p className="font-semibold text-gray-500 mb-1 flex items-center gap-1"><BriefcaseBusiness className="w-3.5 h-3.5" />{tx('Lịch sử công việc', 'Work history', '職務経歴')}</p>
              <p className="text-gray-900 whitespace-pre-wrap">{experienceText}</p>
            </div>

            {!flow.isApplicantCandidate && flow.editingCV && (
              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => flow.setEditingCV(false)} className="px-3 py-1.5 rounded-lg text-[10px] font-semibold bg-gray-100 text-gray-700 flex items-center gap-1"><X className="w-3.5 h-3.5" />{tx('Hủy', 'Cancel', 'キャンセル')}</button>
                <button type="button" onClick={handleSavePreferredInfo} disabled={flow.savingCV} className="px-3 py-1.5 rounded-lg text-[10px] font-semibold bg-green-500 text-white flex items-center gap-1 disabled:opacity-50"><Save className="w-3.5 h-3.5" />{flow.savingCV ? tx('Đang lưu...', 'Saving...', '保存中...') : tx('Lưu', 'Save', '保存')}</button>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl p-5 border bg-white border-gray-200">
          <div className="flex items-center gap-3 mb-4">
            <Briefcase className="w-6 h-6 text-blue-600" />
            <h2 className="text-base font-bold text-gray-900">{tx('Thông tin công việc', 'Job information', '求人情報')}</h2>
          </div>

          {displayResidenceStatusTags.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-1.5">
              {displayResidenceStatusTags.map((tag) => (
                <span key={tag.value} className="px-2 py-1 rounded-full text-[10px] font-semibold border" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}>
                  {tag.label}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-4 text-[10px]">
            <div>
              <p className="font-semibold text-gray-500 mb-1">{tx('Tiêu đề', 'Title', 'タイトル')}</p>
              <p className="text-gray-900 font-medium">{flow.job ? flow.pickByLanguage(flow.job.title, flow.job.titleEn || flow.job.title_en, flow.job.titleJp || flow.job.title_jp) : '—'}</p>
            </div>
            <div>
              <p className="font-semibold text-gray-500 mb-1">{tx('Mô tả', 'Description', '説明')}</p>
              <p className="text-gray-900 whitespace-pre-wrap">{jobDescription}</p>
            </div>
            <div>
              <p className="font-semibold text-gray-500 mb-1">{tx('Yêu cầu bắt buộc', 'Required conditions', '必須条件')}</p>
              <p className="text-gray-900 whitespace-pre-wrap">{jobRequirements}</p>
            </div>
            {job?.workLocation && (
              <div>
                <p className="font-semibold text-gray-500 mb-1">{tx('Địa điểm làm việc', 'Work location', '勤務地')}</p>
                <p className="text-gray-900 whitespace-pre-wrap">{job.workLocation}</p>
              </div>
            )}
            {(jobSalaryDetail !== '—' || jobSalary !== '—') && (
              <div>
                <p className="font-semibold text-gray-500 mb-1">{tx('Chi tiết mức lương', 'Salary details', '給与詳細')}</p>
                <p className="text-gray-900 whitespace-pre-wrap">
                  {jobSalaryDetail !== '—' ? jobSalaryDetail : jobSalary}
                </p>
              </div>
            )}
            {jobSalary !== '—' && jobSalaryDetail === '—' && (
              <div>
                <p className="font-semibold text-gray-500 mb-1">{tx('Mức lương', 'Salary', '給与')}</p>
                <p className="text-gray-900 whitespace-pre-wrap">{jobSalary}</p>
              </div>
            )}
            {hiringCompanyName && (
              <div>
                <p className="font-semibold text-gray-500 mb-1">{tx('Công ty tuyển dụng', 'Hiring company', '採用企業')}</p>
                <p className="text-gray-900">{hiringCompanyName}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl p-4 border flex items-center justify-end gap-3 bg-white border-gray-200">
        <button onClick={() => navigate(-1)} className="px-4 py-1.5 border rounded-lg text-xs font-medium text-gray-700">{tx('Quay lại', 'Back', '戻る')}</button>
        <button onClick={() => setShowConfirmModal(true)} disabled={flow.submitting || flow.editingCV} className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-yellow-400 text-blue-800 flex items-center gap-1.5 disabled:opacity-50">
          {tx('Xác nhận', 'Confirm', '確認')} <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden max-h-[90vh] flex flex-col">
            <button
              type="button"
              onClick={() => setShowConfirmModal(false)}
              className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
              aria-label={tx('Đóng popup', 'Close popup', 'ポップアップを閉じる')}
              disabled={confirmingSubmit || flow.submitting}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3 pr-16 shrink-0">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">{tx('Xác nhận tiến cử', 'Confirm nomination', '推薦の確認')}</p>
                <p className="text-xs text-gray-500">{tx('Kiểm tra và bổ sung đủ thông tin trước khi tiến cử', 'Review and complete all information before nominating', '推薦前に情報を確認し、不足分を補ってください')}</p>
              </div>
            </div>

            <div className="px-5 py-5 space-y-4 text-sm text-gray-800 overflow-y-auto flex-1">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 shrink-0">
                <p className="text-xs font-semibold text-gray-500 mb-2">{tx('Tóm tắt xác nhận', 'Confirmation summary', '確認内容の概要')}</p>
                <p className="text-sm text-gray-900 leading-6">{buildConfirmMessage()}</p>
                {jobRequiresVisa && (
                  <p className="mt-2 text-xs text-gray-600">
                    {tx('Yêu cầu visa', 'Required visa', '必要な在留資格')}: {requiredVisaLabels}
                  </p>
                )}
                {!jobRequiresVisa && (
                  <p className="mt-2 text-xs text-gray-600">{tx('Job không yêu cầu visa cụ thể.', 'This job does not require a specific visa.', 'この求人では特定の在留資格は求められていません。')}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
                {renderModalEditableField({
                  id: 'name',
                  label: tx('Họ tên ứng viên', 'Candidate full name', '候補者氏名'),
                  value: flow.cvEditData.name || flow.selectedCV?.name || flow.selectedCV?.fullName || '',
                  missing: !requiredFields.candidateName,
                })}
                {renderModalEditableField({
                  id: 'jobCategoryName',
                  label: tx('Ngành nghề', 'Industry', '業種'),
                  value: flow.cvEditData.jobCategoryName || flow.selectedCV?.jobCategoryName || flow.selectedCV?.jobCategory?.name || flow.selectedCV?.job_category_name || flow.selectedCV?.categoryName || '',
                  missing: !requiredFields.jobCategory,
                  onOpenPicker: () => setJobCategoryModalOpen(true),
                })}
                {renderModalEditableField({
                  id: 'desiredWorkLocation',
                  label: tx('Địa điểm làm việc mong muốn', 'Desired work location', '希望勤務地'),
                  value: flow.cvEditData.desiredWorkLocation || flow.selectedCV?.desiredWorkLocation || flow.selectedCV?.desiredLocation || flow.selectedCV?.desiredPosition || '',
                  missing: !requiredFields.desiredPosition,
                })}
                {renderModalEditableField({
                  id: 'currentIncome',
                  label: tx('Thu nhập năm hiện tại', 'Current annual income', '現在の年収'),
                  value: flow.cvEditData.currentIncome || flow.selectedCV?.currentIncome || flow.selectedCV?.currentSalary || '',
                  missing: !requiredFields.currentSalary,
                })}
                {renderModalEditableField({
                  id: 'desiredIncome',
                  label: tx('Thu nhập năm mong muốn', 'Desired annual income', '希望年収'),
                  value: flow.cvEditData.desiredIncome || flow.selectedCV?.desiredIncome || flow.selectedCV?.desiredSalary || '',
                  missing: !requiredFields.desiredSalary,
                })}
                {renderModalEditableField({
                  id: 'jpLevel',
                  label: tx('Trình độ tiếng Nhật', 'Japanese level', '日本語レベル'),
                  value: getFieldValue(flow.cvEditData.jpLevel, flow.selectedCV?.jpLevel, flow.selectedCV?.japaneseLevel, flow.selectedCV?.n5Level, flow.selectedCV?.languageLevelJp, flow.selectedCV?.jlptLevel),
                  missing: !requiredFields.japaneseLevel,
                  type: 'select',
                  options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `N${n}` })),
                })}
                {renderModalEditableField({
                  id: 'experienceYears',
                  label: tx('Số năm kinh nghiệm', 'Years of experience', '経験年数'),
                  value: getFieldValue(flow.cvEditData.experienceYears, flow.selectedCV?.experienceYears, flow.selectedCV?.yearsOfExperience, flow.selectedCV?.experienceYear, flow.selectedCV?.workExperienceYears),
                  missing: !requiredFields.experienceYears,
                })}
                {jobRequiresVisa && renderModalEditableField({
                  id: 'jpResidenceStatus',
                  label: tx('Tư cách lưu trú', 'Residence status', '在留資格'),
                  value: currentResidenceStatusValue,
                  missing: missingResidenceStatus,
                  missingText: tx('Thiếu tư cách lưu trú, vui lòng bổ sung.', 'Residence status is missing, please complete it.', '在留資格が未入力です。入力してください。'),
                  warning: residenceStatusMismatch,
                  warningText: tx(
                    uiText(`Visa hiện tại không khớp yêu cầu job (${requiredVisaLabels}). Bạn vẫn có thể tiến cử.`, `The current visa does not match the job requirements (${requiredVisaLabels}). You can still nominate.`, `現在のビザは求人の要件（${requiredVisaLabels}）と一致しません。それでも推薦できます。`),
                    `The current visa does not match the job requirement (${requiredVisaLabels}). You can still nominate.`,
                    `現在の在留資格が求人の条件（${requiredVisaLabels}）と一致しません。推薦は可能です。`,
                  ),
                  type: 'select',
                  options: candidateVisaSelectOptions,
                })}
              </div>

            </div>

            <div className="px-5 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={submit}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white disabled:opacity-50"
                disabled={confirmingSubmit || flow.submitting || missingRequiredFields.length > 0}
              >
                {confirmingSubmit || flow.submitting ? tx('Đang tạo đơn...', 'Creating nomination...', '推薦を作成中...') : tx('Xác nhận tiến cử', 'Confirm nomination', '推薦を確認')}
              </button>
            </div>
          </div>
        </div>
      )}

      <JobCategoryPickerModal
        open={jobCategoryModalOpen}
        onClose={() => setJobCategoryModalOpen(false)}
        useAdminAPI={flow.isAdmin}
        language={flow.language}
        initialLeafId={flow.cvEditData.jobCategoryId || null}
        onConfirm={({ id, displayName }) => {
          flow.setCvEditData((prev) => ({
            ...prev,
            jobCategoryId: id != null ? String(id) : '',
            jobCategoryName: displayName || '',
          }));
        }}
      />
    </div>
  );
};

export default NominationConfirmPage;
