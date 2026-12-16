import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ChevronRight, MoreHorizontal, Phone, Mail, Loader2, BadgeCheck,
  Copy, Briefcase, UserPlus, Sparkles, Download, ChevronLeft,
} from 'lucide-react'
import apiService from '../../services/api'
import BusinessCandidateNominationModal from '../../component/Bussiness/BusinessCandidateNominationModal'
import BusinessCandidateAttachJobConfirmModal from '../../component/Bussiness/BusinessCandidateAttachJobConfirmModal'
import useBusinessUser from '../../hooks/useBusinessUser'
import useBusinessAppCopy from '../../hooks/useBusinessAppCopy'
import { downloadScoutOriginalCvFiles } from '../../utils/scoutCvDownload'
import { useLanguage } from '../../context/LanguageContext'
import {
  fetchScoutCvBusinessJobMatches,
  getMatchScorePercent,
} from '../../utils/businessJobAiMatching'
import { buildExistingNominationNoticeBody } from '../../utils/businessApplicationDisplay'
import {
  normalizeScoutCertificates,
  normalizeScoutEducations,
  normalizeScoutWorkExperiences,
  getScoutResidenceStatusLabel,
  formatScoutIncome,
  getScoutSkillTags,
  getScoutPrSummary,
  sanitizeCandidateDisplayText,
  formatCandidateDetailDate,
  formatCandidateJlptSummary,
  formatScoutDesiredSalary,
  isScoutEmptyDisplayValue,
} from '../../utils/scoutCandidateDisplay'
import ScoutMatchBadge from '../../component/Bussiness/ScoutMatchBadge'
import { getLocalizedCandidateRole } from '../../utils/jobCategoryDisplay'
import {
  formatCandidateAgeGender,
  formatCandidateExperienceYears,
  formatCandidateGender,
  formatCandidateListDate,
  formatCandidateYesNo,
  getLocalizedJobTitle,
  getLocalizedScoutDisplayName,
  getLocalizedScoutPerformanceRequestStatusLabel,
  getLocalizedScoutPipelineMeta,
  getLocalizedScoutUnlockSourceMeta,
} from '../../i18n/businessAppI18n'
import {
  BUSINESS_HOMEPAGE_PAGE_BASE_STYLES,
  BUSINESS_HP_TEXT,
  BUSINESS_UI_FONT,
} from '../../utils/businessHomepageTypography.js'
import { uiText } from '../../utils/uiText.js';

const ANONYMOUS_AVATAR = 'https://api.dicebear.com/7.x/shapes/svg?seed=scout-unlocked'
const BRAND = '#0077B6'

function isScoutPerformanceUnlock(candidate) {
  return candidate?.unlockType === 'scout_performance'
}

const detailPageStyles = `
  ${BUSINESS_HOMEPAGE_PAGE_BASE_STYLES}
  .business-candidates-detail-shell {
    font-family: ${BUSINESS_UI_FONT};
  }
  .business-candidates-detail-shell .business-homepage-ui {
    height: 100%;
    min-height: 0;
  }
  @supports not (zoom: 1) {
    .business-candidates-detail-shell .business-homepage-ui {
      height: calc(100% / var(--hp-zoom));
    }
  }
  .business-candidates-ui {
    line-height: 1.45;
    color: #334155;
    font-size: var(--biz-hp-body);
    --cand-gap: 14px;
    --cand-section-gap: 12px;
    --cand-side-col: minmax(260px, 340px);
    --cand-radius: 12px;
    --cand-icon: var(--biz-hp-jd-icon);
    --cand-avatar-list: 32px;
    --cand-avatar-profile: 40px;
  }
  @media (min-width: 640px) {
    .business-candidates-ui {
      --cand-gap: 16px;
      --cand-section-gap: 14px;
      --cand-avatar-profile: 44px;
    }
  }
  @media (min-width: 1024px) {
    .business-candidates-ui {
      --cand-gap: 18px;
      --cand-section-gap: 16px;
    }
  }
  .business-candidates-ui .cand-fs-2xs { font-size: var(--biz-hp-micro); line-height: 1.4; }
  .business-candidates-ui .cand-fs-xs { font-size: var(--biz-hp-caption); line-height: 1.45; }
  .business-candidates-ui .cand-fs-sm { font-size: var(--biz-hp-body); line-height: 1.45; }
  .business-candidates-ui .cand-fs-md { font-size: var(--biz-hp-body-lg); line-height: 1.4; }
  .business-candidates-ui .cand-fs-lg { font-size: var(--biz-hp-title); line-height: 1.35; }
  .business-candidates-ui h3.cand-fs-sm {
    font-size: var(--biz-hp-section);
    line-height: 1.4;
  }
  .business-candidates-ui .cand-icon {
    width: var(--cand-icon);
    height: var(--cand-icon);
    flex-shrink: 0;
  }
  .business-candidates-detail-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--cand-gap);
    min-height: 0;
  }
  @media (min-width: 1280px) {
    .business-candidates-detail-grid.has-sidebar {
      grid-template-columns: minmax(0, 1fr) var(--cand-side-col);
      flex: 1;
      min-height: 0;
      height: 100%;
      align-content: stretch;
    }
  }
  .business-candidates-detail-body {
    min-height: 0;
    flex: 1;
    overflow-y: auto;
  }
  @media (min-width: 1280px) {
    .business-candidates-detail-body {
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .business-candidates-detail-body .business-candidates-ui {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-height: 0;
    }
    .business-candidates-detail-body .business-candidates-detail-grid.has-sidebar {
      flex: 1;
      min-height: 0;
    }
    .business-candidates-detail-col {
      min-height: 0;
      max-height: 100%;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
  }
  .business-candidates-ui .cand-surface {
    border-radius: var(--cand-radius);
    padding: 12px;
  }
  @media (min-width: 640px) {
    .business-candidates-ui .cand-surface {
      padding: 16px;
    }
  }
  @media (min-width: 1024px) {
    .business-candidates-ui .cand-surface {
      padding: 18px;
    }
  }
  .business-candidates-ui .cand-detail-stack {
    display: flex;
    flex-direction: column;
    gap: var(--cand-section-gap);
  }
  @media (min-width: 640px) {
    .business-candidates-ui .cand-detail-stack {
      gap: var(--cand-gap);
    }
  }
  .business-candidates-ui .cand-prose {
    max-width: 42rem;
    line-height: 1.65;
  }
  .business-candidates-ui .cand-metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--cand-gap);
  }
  @media (min-width: 1440px) {
    .business-candidates-ui .cand-metrics {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
`

async function loadBusinessJobsByIds(jobIds) {
  const ids = [...new Set((jobIds || []).map((id) => String(id)).filter(Boolean))]
  if (!ids.length) return {}
  const entries = await Promise.all(ids.map(async (id) => {
    try {
      const res = await apiService.getBusinessJobById(id)
      if (res?.success && res.data?.job) return [id, res.data.job]
    } catch {
      /* skip missing job */
    }
    return [id, null]
  }))
  return Object.fromEntries(entries.filter(([, job]) => job))
}

function MatchedJobsRecommendations({
  cvId,
  businessId,
  onRequestAttach,
  attachingJobId,
  attachedJobIds,
  copy,
  language,
}) {
  const mj = copy.detail.matchedJobs
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState([])
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!cvId || !businessId) {
      setItems([])
      setLoading(false)
      return undefined
    }
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setLoadError('')
      setItems([])
      try {
        const matches = await fetchScoutCvBusinessJobMatches(apiService, cvId, businessId, { top_k: 50 })
        if (cancelled) return

        const ranked = matches
          .map((row) => ({
            jobId: row.job_id ?? row.jobId ?? row.id,
            score: getMatchScorePercent(row),
            reasoning: row.reasoning || row.reason || null,
          }))
          .filter((item) => item.jobId != null && item.score >= 40)
          .sort((a, b) => b.score - a.score)
          .slice(0, 8)

        if (!ranked.length) {
          setItems([])
          return
        }

        const jobById = await loadBusinessJobsByIds(ranked.map((item) => item.jobId))
        if (cancelled) return

        setItems(
          ranked
            .map((item) => ({
              ...item,
              job: jobById[String(item.jobId)] || null,
            }))
            .filter((item) => item.job),
        )
      } catch (e) {
        console.error(e)
        if (!cancelled) {
          setLoadError(mj.loadError)
          setItems([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [cvId, businessId, mj.loadError])

  return (
    <div className="cand-surface border border-slate-200/80 bg-white shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="cand-icon text-[#0077B6]" aria-hidden />
        <h3 className="cand-fs-sm font-bold text-slate-900">{mj.title}</h3>
      </div>
      <p className="cand-fs-2xs mb-3 text-slate-500">
        {mj.subtitle}
      </p>

      {loading ? (
        <div className="cand-fs-xs flex items-center justify-center gap-1.5 py-4 text-slate-500">
          <Loader2 className="cand-icon animate-spin" />
          {mj.analyzing}
        </div>
      ) : loadError ? (
        <p className="cand-fs-xs py-2 text-amber-700">{loadError}</p>
      ) : items.length === 0 ? (
        <p className="cand-fs-xs py-2 text-slate-400">{mj.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map(({ jobId, score, job }) => {
            const key = String(jobId)
            const isAttached = attachedJobIds.has(key)
            const isSubmitting = String(attachingJobId) === key
            const title = getLocalizedJobTitle(job, language) || `JD #${jobId}`
            return (
              <li
                key={key}
                className="rounded-lg border border-slate-100 bg-slate-50/80 p-3 sm:p-3.5"
              >
                <div className="flex items-start gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#e8f4fa] text-[#0077B6]">
                    <Briefcase className="h-3.5 w-3.5" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="cand-fs-sm line-clamp-2 font-semibold text-slate-900">{title}</p>
                      <ScoutMatchBadge
                        score={score}
                        language={language}
                        className="!shrink-0 cand-fs-xs"
                        iconClassName="h-2.5 w-2.5"
                      />
                    </div>
                    {job.jobCode || job.job_code ? (
                      <p className="cand-fs-2xs mt-0.5 text-slate-400">
                        {mj.jobCode(job.jobCode || job.job_code)}
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isAttached || isSubmitting}
                  onClick={() => onRequestAttach?.({ jobId, job, score })}
                  className="cand-fs-xs mt-2 flex w-full items-center justify-center gap-1 rounded-md bg-[#0077B6] px-2 py-1.5 font-semibold text-white transition-colors hover:bg-[#006699] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="cand-icon animate-spin" />
                      {mj.adding}
                    </>
                  ) : isAttached ? (
                    mj.added
                  ) : (
                    <>
                      <UserPlus className="cand-icon" />
                      {mj.addToPipeline}
                    </>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function AvatarCircle({ candidate, size, language = 'vi' }) {
  const name = getLocalizedScoutDisplayName({ ...candidate, isUnlocked: true }, language)
  const resolvedSize = size ?? 28
  const src = candidate?.avatarPhotoPath
    ? candidate.avatarPhotoPath
    : `${ANONYMOUS_AVATAR}&seed=${encodeURIComponent(String(name || candidate?.id || 'x'))}`

  return (
    <img
      src={src}
      alt=""
      style={{ width: resolvedSize, height: resolvedSize, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, background: '#e2e8f0' }}
      onError={(e) => {
        e.currentTarget.src = `${ANONYMOUS_AVATAR}&seed=fallback`
      }}
    />
  )
}

function MetricCard({ label, value, sub }) {
  if (!value || value === '—') return null
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5 shadow-sm sm:px-4 sm:py-3">
      <p className="cand-fs-2xs font-medium text-slate-400">{label}</p>
      <p className="cand-fs-sm font-bold tracking-tight text-slate-900">{value}</p>
      {sub ? <p className="cand-fs-2xs text-slate-400">{sub}</p> : null}
    </div>
  )
}

function DetailField({ label, value }) {
  const text = sanitizeCandidateDisplayText(value)
  if (!text) return null
  return (
    <div>
      <p className="cand-fs-xs font-medium text-slate-400">{label}</p>
      <p className="cand-fs-sm mt-0.5 font-medium text-slate-900 [overflow-wrap:anywhere]">{text}</p>
    </div>
  )
}

function SkillsChipSection({ skills, hl = (t) => t }) {
  const [expanded, setExpanded] = useState(false)
  if (!skills?.length) return null
  const visible = expanded ? skills : skills.slice(0, 6)
  const extra = Math.max(0, skills.length - 6)
  return (
    <div className="flex flex-wrap gap-1">
      {visible.map((sk) => (
        <span key={sk} className="cand-fs-xs rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700">
          {hl(sk)}
        </span>
      ))}
      {!expanded && extra > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="cand-fs-xs font-semibold text-[#0077B6] hover:underline"
        >
          +{extra}
        </button>
      ) : null}
      {expanded && skills.length > 6 ? (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="cand-fs-xs font-semibold text-slate-500 hover:underline"
        >
          {uiText('Thu gọn', 'Collapse', '折りたたむ')}
        </button>
      ) : null}
    </div>
  )
}

function CandidateHeaderMenu({ detailCopy, onDownloadCv, onScrollStatus, onComingSoon }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const hm = detailCopy.headerMenu || {}

  useEffect(() => {
    const onDoc = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const items = [
    { id: 'status', label: hm.updateStatus, onClick: () => { onScrollStatus?.(); setOpen(false) } },
    { id: 'note', label: hm.addNote, onClick: () => { onComingSoon?.(); setOpen(false) } },
    { id: 'cv', label: hm.downloadCv, onClick: () => { onDownloadCv?.(); setOpen(false) } },
    { id: 'hide', label: hm.hideProfile, onClick: () => { onComingSoon?.(); setOpen(false) } },
  ]

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50"
        aria-label={detailCopy.moreActions}
      >
        <MoreHorizontal className="cand-icon" />
      </button>
      {open ? (
        <div className="absolute right-0 top-8 z-20 min-w-[160px] overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="cand-fs-xs flex w-full px-3 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-50"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function SectionCard({ title, children, className = '' }) {
  return (
    <div className={`cand-surface border border-slate-200/80 bg-white shadow-sm ${className}`}>
      {title ? <h3 className="cand-fs-sm mb-3 font-bold text-slate-900">{title}</h3> : null}
      {children}
    </div>
  )
}

function CandidateDetail({
  candidate,
  loading,
  copy,
  language,
  onDownloadCv,
  onScrollToPipelineControl,
  onHeaderMenuComingSoon,
}) {
  const d = copy.detail
  const f = d.fields
  const s = d.sections
  const m = d.metrics

  if (loading && !candidate) {
    return (
      <div className="cand-fs-sm cand-surface flex flex-col items-center justify-center border border-slate-200/80 bg-white py-12 text-slate-500 shadow-sm">
        <Loader2 className="cand-icon mb-2 animate-spin" />
        {d.loadingDetail}
      </div>
    )
  }

  if (!candidate) {
    return (
      <div className="cand-fs-sm cand-surface flex flex-col items-center justify-center border border-dashed border-slate-200 bg-white py-12 text-slate-500 shadow-sm">
        {d.selectHint}
      </div>
    )
  }

  const source = getLocalizedScoutUnlockSourceMeta(candidate.unlockType, language)
  const pipeline = getLocalizedScoutPipelineMeta(candidate.pipelineStatus, language)
  const skills = getScoutSkillTags(candidate)
  const educations = normalizeScoutEducations(candidate.educations)
  const workExperiences = normalizeScoutWorkExperiences(candidate.workExperiences)
  const certificates = normalizeScoutCertificates(candidate.certificates)
  const copyCode = () => {
    if (candidate.code && navigator.clipboard) {
      navigator.clipboard.writeText(String(candidate.code)).catch(() => {})
    }
  }

  const isPerformanceUnlock = isScoutPerformanceUnlock(candidate)

  const expYears = formatCandidateExperienceYears(candidate.experienceYears, language)
  const jlptSummary = formatCandidateJlptSummary(candidate)
  const salaryText = formatScoutDesiredSalary(candidate)
  const role = getLocalizedCandidateRole(candidate, language)
  const locationText = sanitizeCandidateDisplayText(candidate.desiredWorkLocation)
  const unlockDate = formatCandidateDetailDate(candidate.unlockedAt, language)
    || formatCandidateListDate(candidate.unlockedAt, language)

  const overviewMetrics = [
    { label: m.experience, value: expYears !== '—' ? expYears : null, sub: m.overview },
  ]

  const prText = sanitizeCandidateDisplayText(getScoutPrSummary(candidate))

  return (
    <div className="business-candidates-detail-col candidate-scrollbar cand-detail-stack flex min-h-0 flex-col pb-2">
      <div className="cand-surface border border-slate-200/80 bg-white shadow-sm">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="relative shrink-0">
            <AvatarCircle candidate={candidate} size={40} language={language} />
            <div className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
              <BadgeCheck className="h-2 w-2" aria-hidden />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 className="cand-fs-lg font-bold text-slate-900">
                {getLocalizedScoutDisplayName({ ...candidate, isUnlocked: true }, language)}
              </h2>
              <CandidateHeaderMenu
                detailCopy={d}
                onDownloadCv={onDownloadCv}
                onScrollStatus={onScrollToPipelineControl}
                onComingSoon={onHeaderMenuComingSoon}
              />
            </div>
            {role ? <p className="cand-fs-md mt-0.5 font-semibold text-slate-800">{role}</p> : null}
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className="cand-fs-xs rounded-full px-2 py-0.5 font-semibold ring-1 ring-inset ring-black/5"
                style={{ color: pipeline.color, background: pipeline.bg }}
              >
                {pipeline.label}
              </span>
              <span
                className="cand-fs-xs rounded-full px-2 py-0.5 font-semibold ring-1 ring-inset ring-black/5"
                style={{ color: source.color, background: source.bg || `${source.color}14` }}
              >
                {source.label}
              </span>
              {unlockDate && unlockDate !== '—' ? (
                <span className="cand-fs-2xs text-slate-400">{uiText('Mở', 'Open', '開く')} {unlockDate}</span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {overviewMetrics.some((item) => item.value && item.value !== '—') ? (
        <div className="cand-metrics">
          {overviewMetrics.map((item) => (
            <MetricCard key={item.label} label={item.label} value={item.value} sub={item.sub} />
          ))}
        </div>
      ) : null}

      <div className="cand-surface border border-slate-200/80 bg-white shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
          <h3 className="cand-fs-sm font-bold text-slate-900">{d.profileInfo}</h3>
          {candidate.code ? (
            <button
              type="button"
              onClick={copyCode}
              className="cand-fs-xs inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800"
            >
              {d.cvCode(candidate.code)}
              <Copy className="cand-icon" />
            </button>
          ) : null}
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          <DetailField label={f.desiredPosition} value={role} />
          <DetailField label={f.experience} value={expYears !== '—' ? expYears : null} />
          <DetailField label={f.jlptLanguages} value={jlptSummary} />
          <DetailField label={f.desiredLocation} value={locationText} />
          <DetailField
            label={f.desiredSalary}
            value={!isScoutEmptyDisplayValue(salaryText) ? salaryText : null}
          />
        </div>
        <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 sm:gap-4 sm:pt-4 lg:grid-cols-3">
          <DetailField label={f.email} value={candidate.email} />
          <DetailField label={f.phone} value={candidate.phone} />
          <DetailField label={f.furigana} value={candidate.furigana} />
          <DetailField label={f.birthDate} value={formatCandidateDetailDate(candidate.birthDate, language)} />
          <DetailField label={f.gender} value={formatCandidateGender(candidate.gender, language)} />
        </div>
      </div>

      {prText && (
        <SectionCard title={s.pr}>
          <p className="cand-fs-sm cand-prose whitespace-pre-wrap text-slate-600">
            {prText}
          </p>
        </SectionCard>
      )}

      {skills.length > 0 && (
        <SectionCard title={s.skills}>
          <SkillsChipSection skills={skills} />
        </SectionCard>
      )}

      {educations.length > 0 && (
        <SectionCard title={s.education}>
          <ul className="flex flex-col gap-3">
            {educations.map((edu, i) => (
              <li key={i} className="cand-fs-sm border-l-2 border-slate-200 pl-3 text-slate-600">
                <span className="font-semibold text-slate-900">{edu.period}</span>
                {' — '}
                {edu.content}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {workExperiences.length > 0 && (
        <SectionCard title={s.workHistory}>
          <div className="flex flex-col gap-3">
            {workExperiences.map((work, i) => (
              <div key={i} className="rounded-lg border border-slate-100 bg-slate-50/80 p-3.5 sm:p-4">
                <div className="cand-fs-sm font-bold text-slate-900">{sanitizeCandidateDisplayText(work.companyName) || work.companyName}</div>
                <div className="cand-fs-xs mt-0.5 text-slate-500">{work.period}</div>
                {work.description !== '—' && (
                  <div className="cand-fs-sm mt-1 whitespace-pre-wrap leading-relaxed text-slate-600">
                    {work.description}
                  </div>
                )}
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {certificates.length > 0 && (
        <SectionCard title={s.certificates}>
          <div className="flex flex-wrap gap-1.5">
            {certificates.map((cert, i) => (
              <div key={i} className="cand-fs-xs rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-600">
                {cert.name}{cert.year ? ` (${cert.year})` : ''}
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {(candidate.jpResidenceStatus || candidate.visaExpirationDate || candidate.currentResidence) && (
        <SectionCard title={s.visaResidence}>
          <div className="grid gap-3 sm:grid-cols-2">
            <DetailField label={f.residenceStatus} value={getScoutResidenceStatusLabel(candidate.jpResidenceStatus)} />
            <DetailField label={f.visaExpiry} value={formatCandidateListDate(candidate.visaExpirationDate, language)} />
            <DetailField label={f.currentResidence} value={candidate.currentResidence} />
            <DetailField label={f.passport} value={formatCandidateYesNo(candidate.passport, language)} />
          </div>
        </SectionCard>
      )}

      {(candidate.currentIncome != null || candidate.desiredIncome != null) && (
        <SectionCard title={s.salary}>
          <div className="grid gap-3 sm:grid-cols-2">
            <DetailField label={f.currentSalary} value={formatScoutIncome(candidate.currentIncome)} />
            <DetailField label={f.desiredSalarySection} value={formatScoutIncome(candidate.desiredIncome)} />
          </div>
        </SectionCard>
      )}

      {candidate.motivation && (
        <SectionCard title={s.motivation}>
          <p className="cand-fs-sm whitespace-pre-wrap leading-relaxed text-slate-600">{candidate.motivation}</p>
        </SectionCard>
      )}
    </div>
  )
}

const PIPELINE_OPTIONS = ['new', 'processing', 'interview', 'contact', 'hired', 'rejected']

function CandidateSidebar({
  candidate,
  businessId,
  onOpenNomination,
  onRequestAttach,
  attachingJobId,
  attachedJobIds,
  onDownloadOriginalCv,
  downloadingCv,
  pipelineControlRef,
  pipelineUpdating,
  onPipelineStatusChange,
  copy,
  language,
}) {
  if (!candidate) {
    return null
  }

  const sb = copy.detail.sidebar
  const tl = copy.detail.timeline
  const pipeline = getLocalizedScoutPipelineMeta(candidate.pipelineStatus, language)
  const source = getLocalizedScoutUnlockSourceMeta(candidate.unlockType, language)
  const isPerformanceUnlock = isScoutPerformanceUnlock(candidate)
  const perfReq = candidate.performanceRequest
  const isScoutCreditUnlock = candidate.unlockType === 'scout_credit' || (!candidate.unlockType && !isPerformanceUnlock)
  const canEditPipeline = isScoutCreditUnlock && !isPerformanceUnlock

  const timelineRaw = [
    {
      ts: candidate.unlockedAt,
      date: formatCandidateDetailDate(candidate.unlockedAt, language) || formatCandidateListDate(candidate.unlockedAt, language),
      action: tl.unlockProfile(source.label),
    },
    ...(candidate.savedAt && candidate.savedAt !== candidate.unlockedAt
      ? [{
        ts: candidate.savedAt,
        date: formatCandidateDetailDate(candidate.savedAt, language) || formatCandidateListDate(candidate.savedAt, language),
        action: tl.addToCandidates,
      }]
      : []),
    ...(perfReq?.requestedAt
      ? [{
        ts: perfReq.requestedAt,
        date: formatCandidateDetailDate(perfReq.requestedAt, language) || formatCandidateListDate(perfReq.requestedAt, language),
        action: tl.perfRequest(getLocalizedScoutPerformanceRequestStatusLabel(perfReq.status, language)),
      }]
      : []),
    ...(perfReq?.handledAt
      ? [{
        ts: perfReq.handledAt,
        date: formatCandidateDetailDate(perfReq.handledAt, language) || formatCandidateListDate(perfReq.handledAt, language),
        action: tl.wsHandled,
      }]
      : []),
    ...(perfReq?.businessExploreStatus === 'interested'
      ? [{ ts: perfReq.handledAt || perfReq.requestedAt, date: null, action: tl.businessInterested }]
      : []),
    ...(perfReq?.wantsSimilarCandidates
      ? [{ ts: null, date: null, action: tl.findingSimilar }]
      : []),
  ]
  const timeline = timelineRaw
    .filter((item) => item.action)
    .sort((a, b) => {
      const ta = a.ts ? new Date(a.ts).getTime() : 0
      const tb = b.ts ? new Date(b.ts).getTime() : 0
      return tb - ta
    })

  return (
    <div className="business-candidates-detail-col candidate-scrollbar cand-detail-stack flex min-h-0 flex-col">
      <div id="pipeline-control" ref={pipelineControlRef} className="cand-surface border border-slate-200/80 bg-white shadow-sm">
        <label className="cand-fs-sm mb-1 block font-bold text-slate-900" htmlFor="pipeline-status-select">
          {copy.detail?.headerMenu?.updateStatus || sb.statusTitle}
        </label>
        <select
          id="pipeline-status-select"
          value={candidate.pipelineStatus || 'new'}
          disabled={!canEditPipeline || pipelineUpdating}
          onChange={(e) => onPipelineStatusChange?.(e.target.value)}
          className={`cand-fs-sm w-full rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-700 ${
            canEditPipeline ? 'bg-white cursor-pointer' : 'cursor-not-allowed bg-slate-50'
          } disabled:opacity-70`}
          title={
            canEditPipeline
              ? undefined
              : (isPerformanceUnlock ? sb.perfStatusManagedByWs : sb.statusReadOnly)
          }
        >
          {PIPELINE_OPTIONS.map((key) => {
            const meta = getLocalizedScoutPipelineMeta(key, language)
            return (
              <option key={key} value={key}>{meta.label}</option>
            )
          })}
        </select>
        <p className="cand-fs-2xs mt-1 text-slate-400">
          {pipelineUpdating ? sb.statusSaving : null}
          {!pipelineUpdating && isPerformanceUnlock ? sb.perfFeeNote : null}
          {!pipelineUpdating && canEditPipeline ? sb.creditCostNote(candidate.creditCost) : null}
          {!pipelineUpdating && !canEditPipeline && !isPerformanceUnlock ? sb.statusReadOnly : null}
        </p>
      </div>

      <div className="cand-surface border border-slate-200/80 bg-white shadow-sm">
        <h3 className="cand-fs-sm mb-3 font-bold text-slate-900">{sb.activity}</h3>
        <ul className="relative border-l-2 border-slate-200 pl-4">
          {timeline.map((item, i) => (
            <li key={`${item.action}-${i}`} className="relative pb-3 last:pb-0">
              <span className="absolute -left-[calc(0.75rem+1px)] top-1 h-2 w-2 rounded-full bg-[#0077B6]" />
              <p className="cand-fs-xs font-medium leading-snug text-slate-800">{item.action}</p>
              {item.date && item.date !== '—' ? (
                <p className="cand-fs-2xs mt-0.5 text-slate-400">{item.date}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <div className="cand-surface border border-slate-200/80 bg-white shadow-sm">
        <button
          type="button"
          onClick={onOpenNomination}
          className="cand-fs-sm flex w-full items-center justify-center gap-1 rounded-lg py-2 font-semibold text-white"
          style={{ background: BRAND }}
        >
          <UserPlus className="cand-icon" />
          {copy.list.nomination?.createNomination || sb.createNomination || uiText('Tạo tiến cử', 'Create nomination', '推薦を作成')}
        </button>
      </div>

      <div className="cand-surface border border-slate-200/80 bg-white shadow-sm">
        {candidate.phone ? (
          <a
            href={`tel:${candidate.phone}`}
            className="cand-fs-sm mb-1 flex w-full items-center justify-center gap-1 rounded-lg py-1.5 font-semibold text-white"
            style={{ background: BRAND }}
          >
            <Phone className="cand-icon" />
            {sb.callPhone(candidate.phone)}
          </a>
        ) : (
          <button type="button" disabled className="cand-fs-sm mb-1 w-full rounded-lg bg-slate-100 py-1.5 font-semibold text-slate-400">
            {sb.noPhone}
          </button>
        )}
        {candidate.email ? (
          <a
            href={`mailto:${candidate.email}`}
            className="cand-fs-sm mb-1 flex w-full items-center justify-center gap-1 rounded-lg border py-1.5 font-semibold"
            style={{ borderColor: BRAND, color: BRAND }}
          >
            <Mail className="cand-icon" />
            {sb.email}
          </a>
        ) : (
          <button type="button" disabled className="cand-fs-sm mb-1 w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 font-semibold text-slate-400">
            {sb.noEmail}
          </button>
        )}
        <button
          type="button"
          onClick={onDownloadOriginalCv}
          disabled={downloadingCv}
          className="cand-fs-sm mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 py-1.5 font-semibold text-emerald-700 disabled:opacity-60"
        >
          {downloadingCv ? (
            <Loader2 className="cand-icon animate-spin" />
          ) : (
            <Download className="cand-icon" />
          )}
          {downloadingCv ? uiText('Đang tải...', 'Loading...', '読み込み中...') : uiText('Tải CV gốc', 'Download original CV', '元のCVをダウンロード')}
        </button>
      </div>

      {businessId && candidate?.id ? (
        <MatchedJobsRecommendations
          cvId={candidate.id}
          businessId={businessId}
          onRequestAttach={onRequestAttach}
          attachingJobId={attachingJobId}
          attachedJobIds={attachedJobIds}
          copy={copy}
          language={language}
        />
      ) : null}

      <div className="cand-surface border border-slate-200/80 bg-white shadow-sm">
        <Link
          to="/business/scout/direct"
          className="cand-fs-sm flex items-center justify-between font-semibold hover:opacity-80"
          style={{ color: BRAND }}
        >
          {sb.findMoreOnScout}
          <ChevronRight className="cand-icon" />
        </Link>
      </div>
    </div>
  )
}

function BusinessUnlockedCandidateDetail() {
  const { candidateId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user } = useBusinessUser()
  const { language } = useLanguage()
  const copy = useBusinessAppCopy()
  const candidateCopy = copy.candidates
  const d = candidateCopy.detail

  const numericCandidateId = parseInt(candidateId, 10)

  const [candidate, setCandidate] = useState(null)
  const [candidateLoading, setCandidateLoading] = useState(true)
  const [error, setError] = useState('')
  const [attachingJobId, setAttachingJobId] = useState(null)
  const [downloadingCv, setDownloadingCv] = useState(false)
  const [attachedJobIds, setAttachedJobIds] = useState(() => new Set())
  const [nominationModalOpen, setNominationModalOpen] = useState(false)
  const [attachConfirm, setAttachConfirm] = useState(null)
  const [pipelineUpdating, setPipelineUpdating] = useState(false)
  const pipelineControlRef = useRef(null)
  const candidateLoadSeqRef = useRef(0)

  const backToListUrl = useMemo(() => {
    const params = new URLSearchParams()
    const list = searchParams.get('list')
    const search = searchParams.get('search')
    if (list && list !== 'all') params.set('list', list)
    if (search) params.set('search', search)
    const qs = params.toString()
    return `/business/candidates${qs ? `?${qs}` : ''}`
  }, [searchParams])

  const handleRequestAttach = useCallback((payload) => {
    if (!payload?.jobId || !payload?.job) return
    setAttachConfirm(payload)
  }, [])

  const handleConfirmAttach = useCallback(async () => {
    const jobId = attachConfirm?.jobId
    if (!candidate?.id || !jobId) return
    setAttachingJobId(jobId)
    try {
      const res = await apiService.attachScoutCandidateToJob(candidate.id, { jobId })
      if (res?.success) {
        const ac = d.attachConfirm
        const go = window.confirm(
          `${ac?.successTitle || 'Đã đưa vào tuyển chọn'}\n${ac?.successBody || ''}\n\n${ac?.goApplications || 'Mở quản lý ứng viên'}?`,
        )
        if (go) navigate('/business/applications')
        setAttachedJobIds((prev) => new Set([...prev, String(jobId)]))
        setAttachConfirm(null)
      } else {
        window.alert(res?.message || d.attachError)
      }
    } catch (e) {
      const existing = e?.data?.data?.existingApplication
      if (e?.status === 409 && e?.data?.code === 'NOMINATION_ALREADY_EXISTS' && existing) {
        const detail = buildExistingNominationNoticeBody(existing, language)
        window.alert([e.message || candidateCopy.list.nomination?.alreadyExists, detail].filter(Boolean).join('\n\n'))
        setAttachedJobIds((prev) => new Set([...prev, String(jobId)]))
        setAttachConfirm(null)
        return
      }
      console.error(e)
      window.alert(e?.message || d.attachError)
    } finally {
      setAttachingJobId(null)
    }
  }, [attachConfirm?.jobId, candidate?.id, candidateCopy.list.nomination?.alreadyExists, d.attachError, d.attachConfirm, language, navigate])

  const handleNominationSuccess = useCallback((data) => {
    const jobId = data?.job?.id ?? data?.application?.jobId
    if (jobId != null) {
      setAttachedJobIds((prev) => new Set([...prev, String(jobId)]))
    }
  }, [])

  const handlePipelineStatusChange = useCallback(async (nextStatus) => {
    if (!candidate?.id || !nextStatus || nextStatus === candidate.pipelineStatus) return
    setPipelineUpdating(true)
    try {
      const res = await apiService.updateBusinessScoutUnlockedCandidatePipeline(candidate.id, nextStatus)
      if (res?.success) {
        const updated = res.data?.candidate?.pipelineStatus || nextStatus
        setCandidate((prev) => (prev ? { ...prev, pipelineStatus: updated } : prev))
      } else {
        window.alert(res?.message || d.pipelineUpdateError)
      }
    } catch (e) {
      window.alert(e?.message || d.pipelineUpdateError)
    } finally {
      setPipelineUpdating(false)
    }
  }, [candidate?.id, candidate?.pipelineStatus, d.pipelineUpdateError])

  const handleDownloadOriginalCv = useCallback(async () => {
    if (!candidate?.id || downloadingCv) return
    setDownloadingCv(true)
    try {
      await downloadScoutOriginalCvFiles(apiService, candidate.id)
    } catch (e) {
      if (e?.code === 'NO_ORIGINAL_CV' || e?.message === 'NO_ORIGINAL_CV') {
        window.alert(uiText('Hồ sơ này chưa có file CV gốc để tải.', 'This profile has no original CV file to download.', 'このプロフィールにはダウンロードできる元のCVファイルがありません。'))
      } else {
        window.alert(e?.message || uiText('Không thể tải CV gốc. Vui lòng thử lại.', 'Could not load the original CV. Please try again.', '元のCVを読み込めません。もう一度お試しください。'))
      }
    } finally {
      setDownloadingCv(false)
    }
  }, [candidate, downloadingCv])

  useEffect(() => {
    if (!numericCandidateId || Number.isNaN(numericCandidateId)) {
      setError(d.invalidId)
      setCandidate(null)
      setCandidateLoading(false)
      return undefined
    }

    const loadSeq = ++candidateLoadSeqRef.current

    const loadDetail = async () => {
      setCandidateLoading(true)
      setError('')
      try {
        const res = await apiService.getBusinessScoutUnlockedCandidateById(numericCandidateId)
        if (loadSeq !== candidateLoadSeqRef.current) return
        if (res?.success && res.data?.candidate) {
          setCandidate(res.data.candidate)
        } else {
          setCandidate(null)
          setError(res?.message || d.notFound)
        }
      } catch (e) {
        if (loadSeq !== candidateLoadSeqRef.current) return
        console.error(e)
        setCandidate(null)
        setError(d.loadError)
      } finally {
        if (loadSeq === candidateLoadSeqRef.current) setCandidateLoading(false)
      }
    }

    loadDetail()
    return undefined
  }, [numericCandidateId, d.invalidId, d.notFound, d.loadError])

  useEffect(() => {
    if (!candidate?.id) return undefined
    let cancelled = false
    apiService.getBusinessCandidateNominationJobs(candidate.id)
      .then((res) => {
        if (cancelled || !res?.success) return
        const ids = (res.data?.jobs || [])
          .filter((job) => job.existingApplicationId)
          .map((job) => String(job.id))
        if (ids.length) setAttachedJobIds(new Set(ids))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [candidate?.id])

  return (
    <>
      <style>{detailPageStyles}</style>
      <div className="business-homepage-shell business-candidates-detail-shell flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#f4f6f8]">
        <div className="business-homepage-ui business-app-ui flex h-full min-h-0 w-full flex-col overflow-hidden">
          <div className="w-full shrink-0 border-b border-slate-200/80 bg-white px-4 py-2.5 sm:px-5 sm:py-3">
          <nav className={`flex min-w-0 items-center gap-1 ${BUSINESS_HP_TEXT.meta}`}>
            <button
              type="button"
              onClick={() => navigate(backToListUrl)}
              className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-slate-600 hover:text-[#0077B6]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {d.backToList}
            </button>
            {candidate ? (
              <>
                <span className="text-slate-300">/</span>
                <span className="truncate font-medium text-slate-800">
                  {getLocalizedScoutDisplayName(candidate, language)}
                </span>
              </>
            ) : null}
          </nav>
          </div>

          <div className="business-candidates-detail-body candidate-scrollbar min-h-0 flex-1 p-3 sm:p-4 lg:p-5">
            <div className="business-candidates-ui w-full min-h-0">
            {error && !candidateLoading && !candidate ? (
              <div className="cand-surface flex flex-col items-center justify-center border border-slate-200/80 bg-white px-6 py-12 text-center shadow-sm">
                <p className="cand-fs-sm font-semibold text-slate-800">
                  {error || d.notFound}
                </p>
                <button
                  type="button"
                  onClick={() => navigate(backToListUrl)}
                  className="cand-fs-sm mt-4 rounded-lg px-4 py-2 font-semibold text-white hover:opacity-95"
                  style={{ background: BRAND }}
                >
                  {d.backToList}
                </button>
              </div>
            ) : (
              <div className="business-candidates-detail-grid has-sidebar">
                <CandidateDetail
                  candidate={candidate}
                  loading={candidateLoading}
                  copy={candidateCopy}
                  language={language}
                  onDownloadCv={handleDownloadOriginalCv}
                  onScrollToPipelineControl={() => {
                    pipelineControlRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }}
                  onHeaderMenuComingSoon={() => {
                    window.alert(d.headerMenu?.comingSoon || uiText('Tính năng đang được hoàn thiện.', 'This feature is being completed.', 'この機能は現在準備中です。'))
                  }}
                />
                {candidate ? (
                  <CandidateSidebar
                    candidate={candidate}
                    businessId={user?.id}
                    onOpenNomination={() => setNominationModalOpen(true)}
                    onRequestAttach={handleRequestAttach}
                    attachingJobId={attachingJobId}
                    attachedJobIds={attachedJobIds}
                    onDownloadOriginalCv={handleDownloadOriginalCv}
                    downloadingCv={downloadingCv}
                    pipelineControlRef={pipelineControlRef}
                    pipelineUpdating={pipelineUpdating}
                    onPipelineStatusChange={handlePipelineStatusChange}
                    copy={candidateCopy}
                    language={language}
                  />
                ) : candidateLoading ? (
                  <div className="business-candidates-detail-col cand-surface hidden border border-slate-200/80 bg-white p-3 shadow-sm xl:block">
                    <div className="cand-fs-xs flex items-center gap-1.5 text-slate-400">
                      <Loader2 className="cand-icon animate-spin" />
                      {copy.common.loading}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
      {candidate ? (
        <>
          <BusinessCandidateNominationModal
            open={nominationModalOpen}
            onClose={() => setNominationModalOpen(false)}
            cvId={candidate.id}
            candidateName={getLocalizedScoutDisplayName(candidate, language)}
            copy={candidateCopy.list}
            language={language}
            onSuccess={handleNominationSuccess}
          />
          <BusinessCandidateAttachJobConfirmModal
            open={!!attachConfirm}
            onClose={() => setAttachConfirm(null)}
            job={attachConfirm?.job}
            jobId={attachConfirm?.jobId}
            score={attachConfirm?.score}
            candidate={candidate}
            cvId={candidate.id}
            language={language}
            copy={d.attachConfirm}
            submitting={!!attachingJobId}
            onConfirm={handleConfirmAttach}
          />
        </>
      ) : null}
    </>
  )
}

export default BusinessUnlockedCandidateDetail
