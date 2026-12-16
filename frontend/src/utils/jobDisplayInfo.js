/**
 * Resolver hiển thị job cho CTV / Sàn CTV:
 * recruitingCompany → business → (chỉ job WS) company.
 */

function normalizeLang(language) {
  if (language === 'jp' || language === 'ja') return 'ja';
  if (language === 'en') return 'en';
  return 'vi';
}

function pickLocalizedName(vi, en, ja, language) {
  const lang = normalizeLang(language);
  const a = String(vi || '').trim();
  const b = String(en || '').trim();
  const c = String(ja || '').trim();
  if (lang === 'ja') return c || b || a;
  if (lang === 'en') return b || a || c;
  return a || b || c;
}

function recruitingCompanyName(rc, language) {
  if (!rc) return '';
  return pickLocalizedName(
    rc.companyName || rc.name,
    rc.companyNameEn || rc.company_name_en,
    rc.companyNameJp || rc.company_name_jp,
    language
  );
}

function businessCompanyName(business, language) {
  if (!business) return '';
  return pickLocalizedName(
    business.companyName || business.company_name,
    business.companyNameEn || business.company_name_en,
    business.companyNameJp || business.company_name_jp,
    language
  );
}

function wsCompanyName(company, language) {
  if (!company) return '';
  return pickLocalizedName(
    company.name || company.companyName,
    company.nameEn || company.name_en || company.companyNameEn,
    company.nameJp || company.name_jp || company.companyNameJp,
    language
  );
}

/** Job DN / marketplace: không fallback sang Company WS (tránh hiện "Workstation"). */
export function isBusinessOwnedJob(job) {
  if (!job) return false;
  if (job.businessId != null && String(job.businessId).trim() !== '') return true;
  if (job.business_id != null && String(job.business_id).trim() !== '') return true;
  if (job.business?.id != null) return true;
  if (job.isMarketplace || job.isDirectRecruitment) return true;
  return false;
}

/**
 * Tên công ty tuyển dụng hiển thị cho CTV.
 * Ưu tiên: recruitingCompany → business → company (chỉ khi không phải job DN).
 */
export function resolveJobHiringCompanyName(job, language = 'vi') {
  if (!job) return '';
  const fromRc = recruitingCompanyName(job.recruitingCompany, language);
  if (fromRc) return fromRc;

  const fromBusiness = businessCompanyName(job.business, language);
  if (fromBusiness) return fromBusiness;

  if (isBusinessOwnedJob(job)) return '';

  return wsCompanyName(job.company, language);
}

/**
 * Plain text địa điểm làm việc từ workingLocations / details / workLocation.
 */
export function resolveJobWorkingLocationText(job, language = 'vi', { stripHtml } = {}) {
  if (!job) return '';
  const lang = normalizeLang(language);
  const clean = (s) => {
    const raw = String(s || '').trim();
    if (!raw) return '';
    return typeof stripHtml === 'function' ? String(stripHtml(raw) || '').trim() : raw;
  };
  const pick = (vi, en, ja) => {
    const a = clean(vi);
    const b = clean(en);
    const c = clean(ja);
    if (lang === 'ja') return c || b || a;
    if (lang === 'en') return b || a || c;
    return a || b || c;
  };

  const details = Array.isArray(job.workingLocationDetails) ? job.workingLocationDetails : [];
  const fromDetails = details
    .map((d) => pick(d.content, d.contentEn || d.content_en, d.contentJp || d.content_jp))
    .filter(Boolean)
    .join(', ');
  if (fromDetails) return fromDetails;

  const locs = Array.isArray(job.workingLocations) ? job.workingLocations : [];
  const fromLocs = locs
    .map((loc) => {
      const locText = pick(loc.location, loc.locationEn || loc.location_en, loc.locationJp || loc.location_jp);
      const countryText = pick(loc.country, loc.countryEn || loc.country_en, loc.countryJp || loc.country_jp);
      return [locText, countryText].filter(Boolean).join(' - ');
    })
    .filter(Boolean)
    .join(', ');
  if (fromLocs) return fromLocs;

  return clean(job.workLocation || job.work_location || '');
}

/**
 * Mô tả job theo ngôn ngữ UI — không nhét VI vào slot JA.
 * Cascade: locale hiện tại → các locale còn lại.
 */
export function resolveJobLocalizedDescription(job, language = 'vi') {
  if (!job) return '';
  const lang = normalizeLang(language);
  const vi = String(job.description || '').trim();
  const en = String(job.descriptionEn || job.description_en || '').trim();
  const ja = String(job.descriptionJp || job.description_jp || '').trim();
  if (lang === 'ja') return ja || en || vi;
  if (lang === 'en') return en || vi || ja;
  return vi || en || ja;
}

/**
 * Ngành nghề từ job (để prefill form tiến cử).
 */
export function resolveJobCategoryForPrefill(job, language = 'vi') {
  if (!job) return { id: '', name: '' };
  const cat = job.category || null;
  const id = job.jobCategoryId || job.job_category_id || cat?.id || '';
  if (!id && !cat) return { id: '', name: '' };
  const name = pickLocalizedName(
    cat?.name,
    cat?.nameEn || cat?.name_en,
    cat?.nameJp || cat?.name_jp,
    language
  );
  return { id: id != null && id !== '' ? String(id) : '', name: name || '' };
}
