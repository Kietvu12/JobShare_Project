import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import {
  Search, SlidersHorizontal, ChevronRight, ChevronLeft, ChevronDown,
  UserCheck, X, Unlock, Users, Check, Loader2, Briefcase,
  Sparkles, FilePlus2, BookOpen, AlertTriangle, ArrowRight, Lock,
  MessageSquare, ArrowUpRight, Coins, UserPlus, IdCard, Send, Info,
  RotateCw,
} from 'lucide-react'
import ScoutCandidateFilterFields, {
  SCOUT_FILTER_INPUT_CLASS,
  SCOUT_FILTER_PICKER_BTN_CLASS,
  SCOUT_FILTER_LABEL_CLASS,
  ScoutKeywordSearchField,
} from '../../component/Bussiness/ScoutCandidateFilterFields.jsx'
import WorkLocationFilterModal from '../../component/Shared/WorkLocationFilterModal'
import JobCategoryPickerModal from '../../component/Shared/JobCategoryPickerModal'
import FilterBlock from '../../component/Shared/FilterBlock'
import FilterSelectDropdown from '../../component/Shared/FilterSelectDropdown'
import {
  getDefaultScoutFilters,
  hasActiveScoutFilters,
  passesScoutCandidateFilters,
} from '../../utils/scoutFilterOptions'
import apiService from '../../services/api'
import useBusinessUser from '../../hooks/useBusinessUser'
import { useLanguage } from '../../context/LanguageContext'
import useBusinessAppCopy from '../../hooks/useBusinessAppCopy'
import {
  getScoutSolutionCards,
  getScoutSolutionCard,
  getScoutFilterCopy,
  formatScoutExperienceSeniorityLocalized,
  formatScoutLanguageSummaryLocalized,
  getLocalizedScoutDisplayName,
  getScoutWorkspaceCopy,
  getScoutCompareTableRows,
  getScoutPerformanceFeeTiers,
  getScoutJobOptionLabel,
  formatScoutLocaleNumber,
  getDateLocale,
} from '../../i18n/businessAppI18n'
import { getLocalizedJobTitle } from '../../i18n/businessApp/jdBuilder'
import BusinessQuickActionsPageLayout from '../../component/Bussiness/BusinessQuickActionsPageLayout.jsx'
import {
  buildScoreMapFromMatches,
  fetchAllBusinessScoutCandidates,
  fetchJobScoutAiMatches,
} from '../../utils/businessJobAiMatching'
import { highlightSearchText } from '../../utils/searchTextHighlight'
import { ScoutCandidateHoverHost } from '../../component/Bussiness/ScoutCandidateHoverTip'
import { getScoutCandidateDetailUrl } from '../../utils/scoutCandidateDetailUrl'
import CreditTopUpModal from '../../component/Bussiness/CreditTopUpModal'
import ScoutCreditPackagesIntro from '../../component/Bussiness/ScoutCreditPackagesIntro'
import ScoutInsufficientCreditModal from '../../component/Bussiness/ScoutInsufficientCreditModal'
import creditIllustration from '../../assets/scout_credit_vi.jpg'
import performanceIllustration from '../../assets/scout_per_vi.png'
import {
  BUSINESS_HOMEPAGE_PAGE_BASE_STYLES,
  BUSINESS_HP_TEXT,
  BUSINESS_UI_FONT,
} from '../../utils/businessHomepageTypography.js'
import {
  formatScoutDesiredSalary,
  formatScoutListLocation,
  isScoutEmptyDisplayValue,
  getScoutListSkillChips,
  getScoutSkillTags,
} from '../../utils/scoutCandidateDisplay'
import { getLocalizedCandidateRole } from '../../utils/jobCategoryDisplay'
import ScoutMatchBadge, { CandidateListMatchCorner } from '../../component/Bussiness/ScoutMatchBadge'

const ICON_SM = { width: 10, height: 10 }
const ICON_MD = { width: 12, height: 12 }

const PAGE_FONT = BUSINESS_UI_FONT

const scoutPageStyles = `
  ${BUSINESS_HOMEPAGE_PAGE_BASE_STYLES}
  .scout-workspace-shell {
    font-family: ${BUSINESS_UI_FONT};
  }
  .scout-workspace-shell .business-homepage-ui {
    height: 100%;
    min-height: 0;
  }
  @supports not (zoom: 1) {
    .scout-workspace-shell .business-homepage-ui {
      height: calc(100% / var(--hp-zoom));
    }
  }
  @media (max-width: 639px) {
    .scout-confirm-modal-fee th,
    .scout-confirm-modal-fee td {
      padding: 0.375rem 0.5rem;
      font-size: 0.625rem;
      line-height: 1.35;
    }
    .scout-confirm-modal-fee thead th {
      font-size: 0.5625rem;
    }
  }
  .scout-candidates-list-ui {
    line-height: 1.45;
    color: #334155;
    font-size: var(--biz-hp-body);
  }
  .scout-candidates-list-ui .scout-cand-title {
    font-size: var(--biz-hp-section);
    line-height: 1.35;
    font-weight: 700;
    color: #0f172a;
  }
  .scout-candidates-list-ui .scout-cand-subtitle {
    font-size: var(--biz-hp-body);
    line-height: 1.35;
    font-weight: 600;
  }
  .scout-candidates-list-ui .scout-cand-meta {
    font-size: var(--biz-hp-body);
    line-height: 1.35;
  }
  .scout-candidates-list-ui .scout-cand-caption {
    font-size: var(--biz-hp-caption);
    line-height: 1.4;
    color: #64748b;
  }
  .scout-candidates-list-ui .scout-unlock-cta,
  .scout-candidates-list-ui .group:hover .scout-unlock-cta {
    color: #ffffff !important;
  }
  .scout-workspace-shell .scout-primary-btn,
  .scout-workspace-shell .scout-primary-btn:hover,
  .scout-workspace-shell .scout-primary-btn:focus-visible {
    color: #ffffff !important;
  }
  .scout-candidates-list-ui .scout-cand-icon {
    width: var(--biz-hp-jd-icon);
    height: var(--biz-hp-jd-icon);
    flex-shrink: 0;
  }

  .scout-detail-ui {
    font-size: var(--biz-hp-body);
    line-height: 1.45;
    color: #334155;
  }
  .scout-detail-ui .scout-detail-title {
    font-size: var(--biz-hp-section);
    font-weight: 700;
    line-height: 1.35;
    color: #0f172a;
  }
  .scout-detail-ui .scout-detail-body {
    font-size: var(--biz-hp-body);
    line-height: 1.45;
  }
  .scout-detail-ui .scout-detail-caption {
    font-size: var(--biz-hp-caption);
    line-height: 1.4;
    color: #64748b;
  }
  .candidate-scrollbar {
    scrollbar-gutter: stable;
    overflow-anchor: none;
  }
  /* Tooltip card cuối: hiện phía trên để không kéo dài scroll → tránh rung UI */
  .candidate-scrollbar .group:last-child .scout-candidate-hover-tip-anchor {
    top: auto;
    bottom: 100%;
    padding-top: 0;
    padding-bottom: 0.25rem;
  }
  .scout-search-highlight {
    background-color: #fef08a !important;
    color: #92400e !important;
    padding: 0 2px;
    border-radius: 2px;
    font-weight: 600;
    box-decoration-break: clone;
    -webkit-box-decoration-break: clone;
  }
  @keyframes biz-hp-card-slide-in {
    from { opacity: 0; transform: translateY(28px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .biz-hp-solution-card-wrap {
    height: 100%;
    animation: biz-hp-card-slide-in 0.6s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  }
  .biz-hp-solution-card {
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.28s ease;
  }
  .biz-hp-solution-card:hover {
    box-shadow: 0 16px 32px -12px rgba(0, 119, 182, 0.35);
  }
  @media (min-width: 640px) {
    .biz-hp-solution-card:hover {
      transform: translateY(-4px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .biz-hp-solution-card-wrap { animation: none; }
    .biz-hp-solution-card { transition: none; }
    .biz-hp-solution-card:hover { transform: none; }
  }

  .scout-workspace-shell {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: #f4f6f8;
  }
  .scout-workspace-body {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
    overflow: hidden;
  }
  @media (min-width: 1280px) {
    .scout-workspace-body {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .scout-workspace-content {
    min-height: 0;
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow: hidden;
  }
  @media (min-width: 1024px) and (max-width: 1279px) {
    .scout-workspace-aside { display: none; }
  }
  @media (min-width: 1024px) and (max-width: 1535px) {
    .scout-workspace-body { gap: 8px; }
    .scout-workspace-content { gap: 6px; }
    .scout-filter-head {
      padding: 0.875rem 1rem !important;
    }
    .scout-filter-scroll {
      padding: 0.875rem 1rem !important;
    }
    .scout-list-head {
      padding: 0.375rem 0.625rem !important;
    }
    .scout-list-item {
      padding: 0.5rem 0.625rem !important;
      gap: 0.5rem !important;
    }
    .scout-list-avatar {
      width: 38px !important;
      height: 38px !important;
    }
  }
`

const CARD_SURFACE = {
  brandLight: 'bg-[#e8f4fa] border border-[#cce5f0]/80 text-slate-900',
  neutral: 'bg-white border border-slate-200/90 text-slate-900',
}

const SCOUT_CARD_ICONS = {
  credit: Coins,
  performance: UserPlus,
}

function ScoutSolutionCard({
  card,
  onStart,
  animationDelay = 0,
  scoutCopy,
  hidePrimaryCta = false,
  featuresTitle = '',
  highlightNote = '',
}) {
  const surface = CARD_SURFACE[card.variant] || CARD_SURFACE.neutral
  const DecoIcon = SCOUT_CARD_ICONS[card.mode] || Coins
  const bodyClass = 'text-slate-600'
  const mutedClass = 'text-slate-500'

  return (
    <div className="biz-hp-solution-card-wrap h-full w-full" style={{ animationDelay: `${animationDelay}s` }}>
      <article
        className={`biz-hp-solution-card relative flex h-full min-h-[280px] w-full flex-col overflow-hidden rounded-[1.25rem] p-3.5 sm:p-4 lg:min-h-[240px] lg:flex-row lg:gap-6 lg:p-5 ${surface}`}
      >
        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-slate-800 shadow-sm ring-1 ring-slate-100 ${BUSINESS_HP_TEXT.caption}`}>
              {card.num}
            </span>
          </div>

          <div className="relative z-10 mt-2 pr-14 lg:pr-0">
            <h3 className={BUSINESS_HP_TEXT.title}>{card.title}</h3>
            <p className={`mt-2 font-bold leading-snug text-slate-800 ${BUSINESS_HP_TEXT.body}`}>{card.painPoint}</p>
            <p className={`mt-1.5 leading-snug ${BUSINESS_HP_TEXT.body} ${mutedClass}`}>{card.solution}</p>
          </div>

          <div className="relative z-10 mt-3 lg:mt-auto lg:pt-4">
            {highlightNote ? (
              <p className={`inline-flex rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 ${BUSINESS_HP_TEXT.caption}`}>
                {highlightNote}
              </p>
            ) : null}
            <span className={`inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600 ${highlightNote ? 'mt-2' : ''} ${BUSINESS_HP_TEXT.caption}`}>
              {scoutCopy.suitableFor} {card.suitableFor}
            </span>
            {card.slaLine ? (
              <p className={`mt-2 font-bold text-emerald-700 ${BUSINESS_HP_TEXT.caption}`}>{card.slaLine}</p>
            ) : null}
            {card.footerNote ? (
              <p className={`mt-2 font-semibold text-[#0077B6] ${BUSINESS_HP_TEXT.caption}`}>{card.footerNote}</p>
            ) : null}
          </div>
        </div>

        <div className="pointer-events-none absolute right-0 top-[3.25rem] z-0 translate-x-[18%] lg:right-4 lg:top-1/2 lg:-translate-y-1/2 lg:translate-x-0" aria-hidden>
          <DecoIcon className="h-[6.5rem] w-[6.5rem] text-[#0077B6]/22 sm:h-28 sm:w-28" strokeWidth={1.1} />
        </div>

        <div className="relative z-10 mt-3 flex min-w-0 flex-1 flex-col border-slate-200/80 lg:mt-0 lg:border-l lg:pl-6 lg:pt-1">
          {featuresTitle ? (
            <h4 className={`mb-2 ${BUSINESS_HP_TEXT.section}`}>{featuresTitle}</h4>
          ) : null}
          <ul className={`flex min-h-0 flex-1 flex-col gap-2 leading-snug ${BUSINESS_HP_TEXT.body} ${bodyClass}`}>
            {card.features.map((line) => (
              <li key={line} className="flex gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0077B6]" strokeWidth={2.5} />
                <span>{line}</span>
              </li>
            ))}
          </ul>

          {!hidePrimaryCta ? (
            <div className="mt-3 shrink-0 border-t border-slate-200/80 pt-3 lg:mt-auto">
              <button
                type="button"
                onClick={() => onStart(card.mode)}
                className={`scout-primary-btn inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0077B6] py-2.5 text-white shadow-sm shadow-[#0077B6]/15 transition-colors hover:bg-[#006399] hover:text-white ${BUSINESS_HP_TEXT.buttonPrimary}`}
              >
                {scoutCopy.startWith(card.title)}
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          ) : null}
        </div>
      </article>
    </div>
  )
}

function getPreviewCandidateScore(candidate) {
  let score = 0
  if (Number(candidate?.experienceYears) > 0) score += 2
  if (candidate?.desiredIncome != null && candidate?.desiredIncome !== '') score += 2
  if (candidate?.desiredWorkLocation) score += 1
  if (getScoutSkillTags(candidate).length > 0) score += 3
  if (candidate?.desiredPosition || candidate?.jobCategory?.name) score += 1
  return score
}

function rankPreviewCandidates(candidates) {
  return [...candidates].sort((a, b) => getPreviewCandidateScore(b) - getPreviewCandidateScore(a))
}

function jlptSortKey(candidate) {
  const raw = String(candidate?.jlptLevel || candidate?.japaneseLevel || '').toUpperCase()
  const m = raw.match(/N(\d)/)
  return m ? Number(m[1]) : 99
}

function sortScoutCandidateList(list, sortBy, scoreByCvId, selectedJobId) {
  const copy = [...list]
  if (sortBy === 'experience') {
    return copy.sort((a, b) => (Number(b.experienceYears) || 0) - (Number(a.experienceYears) || 0))
  }
  if (sortBy === 'jlpt') {
    return copy.sort((a, b) => jlptSortKey(a) - jlptSortKey(b))
  }
  if (sortBy === 'newest') {
    return copy.sort(
      (a, b) => new Date(b.scoutListedAt || b.createdAt || 0).getTime()
        - new Date(a.scoutListedAt || a.createdAt || 0).getTime(),
    )
  }
  if (selectedJobId) {
    return copy.sort(
      (a, b) => (scoreByCvId[String(b.id)] || 0) - (scoreByCvId[String(a.id)] || 0),
    )
  }
  return copy.sort(
    (a, b) => new Date(b.scoutListedAt || b.createdAt || 0).getTime()
      - new Date(a.scoutListedAt || a.createdAt || 0).getTime(),
  )
}

function ScoutMetaChip({ label, children }) {
  if (isScoutEmptyDisplayValue(children)) return null
  return (
    <span
      className="scout-cand-meta inline-flex max-w-full items-center gap-1 truncate rounded-full bg-slate-100 px-2.5 py-1"
      title={label ? `${label}: ${children}` : String(children)}
    >
      {label ? (
        <span className="shrink-0 font-semibold text-slate-500">{label}:</span>
      ) : null}
      <span className="min-w-0 truncate font-semibold text-slate-700">{children}</span>
    </span>
  )
}

function ScoutLabeledRow({ label, children, className = '' }) {
  if (children == null || children === false) return null
  return (
    <div className={`flex min-w-0 items-start gap-1.5 ${className}`.trim()}>
      <span className="scout-cand-caption shrink-0 font-semibold text-slate-500">{label}:</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function ScoutCandidateRowBody({
  candidate,
  hl = (text) => text,
  showNew = false,
}) {
  const { language } = useLanguage()
  const copy = useBusinessAppCopy()
  const newBadgeLabel = copy.scout.newBadge
  const chipLabels = copy.scout.chips
  const position = getLocalizedCandidateRole(candidate, language)
  const exp = formatScoutExperienceSeniorityLocalized(candidate.experienceYears, language)
  const salary = formatScoutDesiredSalary(candidate)
  const location = formatScoutListLocation(candidate)
  const jlpt = formatScoutLanguageSummaryLocalized(candidate, language)
  const { visible: skillTags, extra: skillExtra, title: skillTitle } = getScoutListSkillChips(candidate, 6)
  const headline = getLocalizedScoutDisplayName(candidate, language)
  const showLockedRoleSubtitle = !candidate?.isUnlocked && !isScoutEmptyDisplayValue(position)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pr-28">
        <p className="scout-cand-title min-w-0 truncate text-slate-900">
          {hl(headline)}
        </p>
        {showNew ? (
          <span className="scout-cand-caption shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
            {newBadgeLabel}
          </span>
        ) : null}
      </div>
      {showLockedRoleSubtitle ? (
        <p className="scout-cand-caption mt-0.5 truncate text-slate-600">{hl(position)}</p>
      ) : null}
      <div className="mt-1 flex flex-wrap gap-1">
        {!isScoutEmptyDisplayValue(exp) ? (
          <ScoutMetaChip label={chipLabels.experience}>{exp}</ScoutMetaChip>
        ) : null}
        {!isScoutEmptyDisplayValue(jlpt) ? (
          <ScoutMetaChip label="JLPT">{jlpt}</ScoutMetaChip>
        ) : null}
        {!isScoutEmptyDisplayValue(location) ? (
          <ScoutMetaChip label="">{location}</ScoutMetaChip>
        ) : null}
        {!isScoutEmptyDisplayValue(salary) ? (
          <ScoutMetaChip label="">{salary}</ScoutMetaChip>
        ) : null}
      </div>
      {skillTags.length > 0 ? (
        <div className="mt-1 flex flex-wrap items-center gap-1" title={skillTitle}>
          {skillTags.map((sk) => (
            <span key={sk} className="scout-cand-caption max-w-[8rem] truncate rounded border border-slate-200/80 bg-white px-1.5 py-px text-slate-600">
              {hl(sk)}
            </span>
          ))}
          {skillExtra > 0 ? (
            <span className="scout-cand-caption font-semibold text-slate-500">+{skillExtra}</span>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

function ScoutPreviewCandidateRow({ candidate, matchScore, scoutCreditCost, onExplore, language = 'vi' }) {
  const ws = getScoutWorkspaceCopy(language)
  const cornerScore = Number.isFinite(Number(matchScore)) ? Number(matchScore) : null
  return (
    <div className="group relative flex gap-3 px-3 py-3 transition-colors hover:bg-slate-50/80 sm:gap-3.5 sm:px-4 sm:py-3.5">
      <AvatarCircle candidate={candidate} size={40} language={language} />
      <div className="min-w-0 flex-1">
        <ScoutCandidateRowBody candidate={candidate} />
      </div>
      <div className="absolute right-3 top-3 z-[1] max-w-[42%] sm:right-4">
        <CandidateListMatchCorner score={cornerScore} language={language} />
      </div>
      <button
        type="button"
        onClick={onExplore}
        className="flex h-8 w-8 shrink-0 self-start items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 transition-colors hover:border-[#0077B6]/35 hover:bg-[#e8f4fa] hover:text-[#0077B6] sm:h-9 sm:w-9"
        title={ws.onboarding.direct.unlockTitle(scoutCreditCost)}
      >
        <Lock className="h-4 w-4" />
      </button>
    </div>
  )
}

function ScoutManagedFeeTableBody({ compact = false }) {
  const { language } = useLanguage()
  const onboarding = getScoutWorkspaceCopy(language).onboarding.managed
  const feeTiers = getScoutPerformanceFeeTiers(language)

  return (
    <>
      <div className={`overflow-x-auto ${compact ? 'px-3 py-2.5 sm:px-4 sm:py-3.5' : 'px-4 py-3 sm:px-5 sm:py-4'}`}>
        <table className={`w-full text-left ${BUSINESS_HP_TEXT.body}`}>
          <thead>
            <tr className="border-b border-slate-100 text-slate-500">
              <th className="py-2.5 pr-4 font-semibold sm:py-3">{onboarding.feeTableLevel}</th>
              <th className="py-2.5 pr-4 font-semibold sm:py-3">{onboarding.feeTableExperience}</th>
              <th className="py-2.5 pr-4 font-semibold sm:py-3">{onboarding.feeTableFee}</th>
              <th className="py-2.5 font-semibold sm:py-3">{onboarding.feeTableNoteCol}</th>
            </tr>
          </thead>
          <tbody>
            {feeTiers.map((tier) => (
              <tr key={tier.level} className="border-b border-slate-50 last:border-0">
                <td className="py-2.5 pr-4 font-semibold text-slate-800 sm:py-3">{tier.level}</td>
                <td className="py-2.5 pr-4 text-slate-600 sm:py-3">{tier.range}</td>
                <td className="py-2.5 pr-4 font-bold text-[#0077B6] sm:py-3">{tier.fee}</td>
                <td className="py-2.5 text-slate-500 sm:py-3">{tier.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!compact ? (
        <p className={`border-t border-slate-100 px-4 py-3 leading-relaxed text-slate-600 sm:px-5 sm:py-3.5 ${BUSINESS_HP_TEXT.body}`}>
          {onboarding.wsSupportHint}
        </p>
      ) : null}
    </>
  )
}

function ScoutManagedIntroBlock() {
  const { language } = useLanguage()
  const onboarding = getScoutWorkspaceCopy(language).onboarding.managed

  return (
    <article className="w-full shrink-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-4 py-4 sm:px-5 sm:py-5">
        <h3 className={BUSINESS_HP_TEXT.section}>{onboarding.feeTableTitle}</h3>
        <p className={`mt-1.5 leading-relaxed text-slate-500 ${BUSINESS_HP_TEXT.body}`}>{onboarding.feeTableNote}</p>
        <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/50">
          <ScoutManagedFeeTableBody compact />
        </div>
      </div>

      <div className="px-4 py-4 sm:px-5 sm:pb-5">
        <h3 className={BUSINESS_HP_TEXT.section}>{onboarding.diffVsDirectTitle}</h3>
        <ul className={`mt-2 space-y-1.5 text-slate-600 ${BUSINESS_HP_TEXT.body}`}>
          {(onboarding.diffVsDirect || []).map((line) => (
            <li key={line} className="flex gap-2">
              <span className="text-[#0077B6]">•</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}

function ScoutManagedPreviewRow({ candidate, matchScore, onExplore, language = 'vi' }) {
  const copy = useBusinessAppCopy()
  const chipLabels = copy.scout.chips
  const position = getLocalizedCandidateRole(candidate, language)
  const exp = formatScoutExperienceSeniorityLocalized(candidate.experienceYears, language)
  const jlpt = formatScoutLanguageSummaryLocalized(candidate, language)
  const cornerScore = Number.isFinite(Number(matchScore)) ? Number(matchScore) : null

  return (
    <button
      type="button"
      onClick={onExplore}
      className="group relative flex w-full gap-3 px-3 py-2.5 text-left transition-colors hover:bg-slate-50/90 sm:px-4 sm:py-3"
    >
      <AvatarCircle candidate={candidate} size={36} language={language} />
      <div className="min-w-0 flex-1 pr-20">
        {!isScoutEmptyDisplayValue(position) ? (
          <p className="scout-cand-subtitle truncate font-bold text-slate-800">{position}</p>
        ) : null}
        <div className="mt-1 flex flex-wrap gap-1">
          <CandidateListMatchCorner score={cornerScore} language={language} />
          {!isScoutEmptyDisplayValue(exp) ? (
            <ScoutMetaChip label={chipLabels.experience}>{exp}</ScoutMetaChip>
          ) : null}
          {!isScoutEmptyDisplayValue(jlpt) ? (
            <ScoutMetaChip label="JLPT">{jlpt}</ScoutMetaChip>
          ) : null}
        </div>
      </div>
      <Lock className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300 group-hover:text-[#0077B6]" aria-hidden />
    </button>
  )
}

function ScoutOnboardingCandidatePreview({
  onboarding,
  rankedPreviewCandidates,
  previewScoreByCvId,
  scoutCreditCost,
  onExplore,
  language,
  showExploreFooter = true,
  variant = 'credit',
}) {
  const isManaged = variant === 'performance'

  return (
    <div className="scout-candidates-list-ui w-full shrink-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm">
      <div className="flex flex-col gap-1 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 to-white px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div>
          <h2 className="scout-cand-title text-slate-900">{onboarding.previewTitle}</h2>
          <p className="scout-cand-caption mt-0.5 text-slate-500">{onboarding.previewSubtitle}</p>
        </div>
        <span className="scout-cand-caption inline-flex w-fit items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-500">
          <Lock className="h-3 w-3" />
          {onboarding.anonymousBadge}
        </span>
      </div>

      {rankedPreviewCandidates.length === 0 ? (
        <div className={`px-3 text-center sm:px-4 ${isManaged ? 'py-4 sm:py-5' : 'py-8 sm:py-10'}`}>
          <Users className={`mx-auto text-slate-300 ${isManaged ? 'h-6 w-6' : 'h-8 w-8'}`} />
          <p className={`text-slate-500 ${isManaged ? `mt-2 ${BUSINESS_HP_TEXT.body}` : `mt-3 ${BUSINESS_HP_TEXT.bodyLg}`}`}>
            {onboarding.previewEmpty}
          </p>
        </div>
      ) : (
        <div className="scout-candidates-list-ui divide-y divide-slate-100">
          {rankedPreviewCandidates.map((candidate) => (
            isManaged ? (
              <ScoutManagedPreviewRow
                key={candidate.id}
                candidate={candidate}
                matchScore={previewScoreByCvId[String(candidate.id)]}
                onExplore={onExplore}
                language={language}
              />
            ) : (
              <ScoutPreviewCandidateRow
                key={candidate.id}
                candidate={candidate}
                matchScore={previewScoreByCvId[String(candidate.id)]}
                scoutCreditCost={scoutCreditCost}
                onExplore={onExplore}
                language={language}
              />
            )
          ))}
        </div>
      )}

      {showExploreFooter ? (
        <div className="border-t border-slate-100 px-3 py-2 sm:px-4 sm:py-2.5">
          <button
            type="button"
            onClick={onExplore}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 font-semibold text-slate-700 transition-colors hover:border-[#0077B6]/35 hover:bg-[#f8fbfd] hover:text-[#0077B6] sm:rounded-xl sm:py-2.5 ${BUSINESS_HP_TEXT.button}`}
          >
            {onboarding.exploreAll}
            <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      ) : null}
    </div>
  )
}

function ScoutBreadcrumb({ homeLabel, currentLabel, onHomeClick }) {
  return (
    <nav aria-label="Breadcrumb" className={BUSINESS_HP_TEXT.meta}>
      <button
        type="button"
        onClick={onHomeClick}
        className={`transition hover:text-[#0077B6] ${BUSINESS_HP_TEXT.link}`}
      >
        {homeLabel}
      </button>
      <span className="mx-1.5 text-slate-400">&gt;</span>
      <span className={`font-medium text-slate-700 ${BUSINESS_HP_TEXT.body}`}>{currentLabel}</span>
    </nav>
  )
}

function ScoutOnboardingView({
  variant = 'credit',
  previewCandidates,
  previewScoreByCvId,
  scoutCreditCost,
  creditBalance = 0,
  onStart,
  onExplore,
  language: languageProp,
}) {
  const navigate = useNavigate()
  const { language: ctxLanguage } = useLanguage()
  const language = languageProp || ctxLanguage
  const copy = useBusinessAppCopy()
  const scoutCopy = copy.scout
  const ws = getScoutWorkspaceCopy(language)
  const onboardingKey = variant === 'performance' ? 'managed' : 'direct'
  const onboarding = ws.onboarding[onboardingKey]
  const managedCopy = ws.onboarding.managed
  const directCopy = ws.onboarding.direct
  const packagesRef = useRef(null)
  const [packagesExpanded, setPackagesExpanded] = useState(true)
  const scoutCard = useMemo(
    () => getScoutSolutionCard(language, variant === 'performance' ? 'performance' : 'credit'),
    [language, variant],
  )
  const scoutCardForDisplay = useMemo(() => {
    if (!scoutCard) return null
    if (variant === 'performance') {
      return { ...scoutCard, variant: 'brandLight' }
    }
    return scoutCard
  }, [scoutCard, variant])
  const rankedPreviewCandidates = useMemo(
    () => rankPreviewCandidates(previewCandidates).slice(0, variant === 'performance' ? 5 : 5),
    [previewCandidates, variant],
  )

  const hasEnoughCredit = Number(creditBalance) >= Number(scoutCreditCost)
  const opensRemaining = Math.floor(Number(creditBalance) / Math.max(1, scoutCreditCost))
  const creditLow = Number(creditBalance) > 0 && opensRemaining < 3

  useEffect(() => {
    if (creditLow) setPackagesExpanded(true)
  }, [creditLow])

  const handleBottomCta = () => {
    if (variant === 'credit' && !hasEnoughCredit) {
      setPackagesExpanded(true)
      requestAnimationFrame(() => {
        packagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      return
    }
    onStart(variant === 'performance' ? 'performance' : 'credit')
  }

  if (!scoutCardForDisplay) return null

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 sm:gap-3">
      <div className="shrink-0">
        <ScoutBreadcrumb
          homeLabel={ws.breadcrumb.home}
          currentLabel={onboarding.pageTitle}
          onHomeClick={() => navigate('/business')}
        />
      </div>

      {variant === 'credit' && Number(creditBalance) > 0 ? (
        <div className="shrink-0 rounded-xl border border-[#cce5f0] bg-gradient-to-r from-[#e8f4fa] to-white px-3 py-2.5 sm:px-4">
          <p className={`font-bold text-[#006399] ${BUSINESS_HP_TEXT.bodyLg}`}>
            {directCopy.creditBalanceBanner(formatScoutLocaleNumber(creditBalance, language), opensRemaining)}
          </p>
          {creditLow ? (
            <p className={`mt-1 flex items-center gap-1 font-semibold text-amber-800 ${BUSINESS_HP_TEXT.body}`}>
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {directCopy.creditLowWarning}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid w-full shrink-0 grid-cols-1 items-stretch gap-2 sm:gap-3">
        <ScoutSolutionCard
          card={scoutCardForDisplay}
          onStart={onStart}
          animationDelay={0.06}
          scoutCopy={scoutCopy}
          hidePrimaryCta
          featuresTitle={variant === 'performance' ? managedCopy.howItWorksTitle : directCopy.howItWorksTitle}
          highlightNote={variant === 'performance' ? managedCopy.noCreditLine : ''}
        />
      </div>

      {variant === 'performance' ? (
        <ScoutManagedIntroBlock />
      ) : null}

      {variant === 'credit' ? (
        <ScoutCreditPackagesIntro
          language={language}
          showIntro
          unlockCost={scoutCreditCost}
          creditBalance={creditBalance}
          collapsible={hasEnoughCredit}
          expanded={packagesExpanded}
          onToggleExpanded={() => setPackagesExpanded((v) => !v)}
          deemphasized={hasEnoughCredit && !creditLow && !packagesExpanded}
          sectionRef={packagesRef}
        />
      ) : (
        <ScoutOnboardingCandidatePreview
          onboarding={onboarding}
          rankedPreviewCandidates={rankedPreviewCandidates}
          previewScoreByCvId={previewScoreByCvId}
          scoutCreditCost={scoutCreditCost}
          onExplore={onExplore}
          language={language}
          showExploreFooter={false}
          variant="performance"
        />
      )}

      {variant === 'credit' ? (
        <div className="sticky bottom-0 z-10 shrink-0 border-t border-slate-200/80 bg-[#f4f6f8]/95 pb-1 pt-2 backdrop-blur-sm">
          <button
            type="button"
            onClick={handleBottomCta}
            className={`scout-primary-btn inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0077B6] py-3 font-bold text-white shadow-md shadow-[#0077B6]/20 transition-colors hover:bg-[#006399] hover:text-white ${BUSINESS_HP_TEXT.buttonPrimary}`}
          >
            {hasEnoughCredit ? directCopy.ctaStartScout : directCopy.ctaChoosePackage}
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      ) : (
        <div className="sticky bottom-0 z-10 shrink-0 border-t border-slate-200/80 bg-[#f4f6f8]/95 pb-1 pt-2 backdrop-blur-sm">
          {scoutCard?.slaLine ? (
            <p className={`mb-1.5 text-center font-bold text-emerald-700 ${BUSINESS_HP_TEXT.caption}`}>{scoutCard.slaLine}</p>
          ) : null}
          <button
            type="button"
            onClick={() => onStart('performance')}
            className={`scout-primary-btn inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0077B6] py-3 font-bold text-white shadow-md shadow-[#0077B6]/20 transition-colors hover:bg-[#006399] hover:text-white ${BUSINESS_HP_TEXT.buttonPrimary}`}
          >
            {managedCopy.ctaStartManaged}
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
          <p className={`mt-1.5 text-center leading-snug text-slate-500 ${BUSINESS_HP_TEXT.caption}`}>
            {managedCopy.processHint}
          </p>
        </div>
      )}
    </div>
  )
}

const ANONYMOUS_AVATAR = 'https://api.dicebear.com/7.x/shapes/svg?seed=scout-anonymous'

function ScoutUnlockOptionCard({
  icon: Icon,
  iconWrapClass = 'bg-[#e8f4fa]',
  iconColor = '#0077B6',
  title,
  subtitle,
  description,
  footer,
  buttonLabel,
  loadingLabel,
  onClick,
  disabled = false,
  loading = false,
}) {
  return (
    <div className="scout-detail-ui flex h-full min-h-[11.5rem] flex-col rounded-xl border border-slate-100 bg-white p-3 sm:p-4">
      <div className="flex shrink-0 items-start gap-2">
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrapClass}`}>
          <Icon {...ICON_MD} color={iconColor} aria-hidden />
        </div>
        <div className="min-w-0 pt-0.5">
          <div className="scout-detail-title text-slate-800">{title}</div>
          {subtitle ? (
            <div className="scout-detail-caption mt-0.5 text-slate-500">{subtitle}</div>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col">
        {description ? (
          <p className="scout-detail-body leading-relaxed text-slate-500">{description}</p>
        ) : null}
        {footer ? (
          <div className="mt-auto border-t border-slate-200 pt-2">{footer}</div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        className="scout-primary-btn scout-detail-body mt-3 w-full shrink-0 rounded-md py-2 font-semibold text-white hover:text-white disabled:cursor-not-allowed disabled:bg-[#94c5e0] bg-[#0077B6] hover:bg-[#006399] disabled:opacity-100"
      >
        {loading ? loadingLabel : buttonLabel}
      </button>
    </div>
  )
}

function ScoutUnlockCompareTable() {
  const { language } = useLanguage()
  const compare = getScoutWorkspaceCopy(language).compareTable
  const rows = getScoutCompareTableRows(language)
  return (
    <div className="scout-detail-ui mb-2 overflow-hidden rounded-lg border border-slate-200">
      <table className="scout-detail-body w-full text-left">
        <thead>
          <tr className="bg-slate-50 text-slate-500">
            <th className="px-2 py-1.5 font-semibold" style={{ width: '28%' }} />
            <th className="px-2 py-1.5 font-semibold text-[#0077B6]">{compare.directScout}</th>
            <th className="px-2 py-1.5 font-semibold text-[#0077B6]">{compare.managedScout}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row.label} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
              <td className="px-2 py-1.5 font-semibold text-slate-600">{row.label}</td>
              <td className="px-2 py-1.5 text-slate-700">{row.credit}</td>
              <td className="px-2 py-1.5 text-slate-700">{row.performance}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MatchScoreRing({ score, size = 34 }) {
  if (score == null) return null
  const pct = Math.min(100, Math.max(0, Math.round(score)))
  const strokeWidth = 3
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (pct / 100) * circumference
  const color = pct >= 85 ? '#10b981' : pct >= 60 ? '#f97316' : '#ef4444'
  const center = size / 2
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={center} cy={center} r={radius} fill="none" stroke="#e2e8f0" strokeWidth={strokeWidth} />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center font-bold leading-none text-slate-800 ${BUSINESS_HP_TEXT.micro}`}>
        {pct}%
      </span>
    </div>
  )
}

function isCandidateNew(candidate) {
  const raw = candidate?.scoutListedAt || candidate?.createdAt || candidate?.created_at
  if (!raw) return !candidate?.isUnlocked
  const diff = Date.now() - new Date(raw).getTime()
  return diff >= 0 && diff < 7 * 86400000
}

function ScoutFilterPanel({
  selectedJobId,
  jobs,
  jobsLoading,
  onJobChange,
  scoutFilters,
  setScoutFilters,
  searchInput,
  setSearchInput,
  onApply,
  onClear,
  hasActiveFilters,
  displayCount,
  listLoading,
  language = 'vi',
}) {
  const [showLocationModal, setShowLocationModal] = useState(false)
  const [showJobCategoryModal, setShowJobCategoryModal] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(() => hasActiveFilters || !!selectedJobId)
  const ws = getScoutWorkspaceCopy(language)

  useEffect(() => {
    if (hasActiveFilters || selectedJobId) setAdvancedOpen(true)
  }, [hasActiveFilters, selectedJobId])

  const filterFieldProps = {
    inputClassName: SCOUT_FILTER_INPUT_CLASS,
    pickerBtnClassName: SCOUT_FILTER_PICKER_BTN_CLASS,
    filterLabelClassName: SCOUT_FILTER_LABEL_CLASS,
    fieldMinHeightClass: 'min-h-9',
    dropdownOptionSize: 'comfortable',
    salarySepClassName: `shrink-0 text-gray-500 ${BUSINESS_HP_TEXT.caption}`,
  }

  const jobOptions = useMemo(() => [
    { value: '', label: ws.workspace.allScoutCandidates },
    ...jobs.map((job) => ({
      value: String(job.id),
      label: getScoutJobOptionLabel(job, language),
    })),
  ], [jobs, language, ws.workspace.allScoutCandidates])

  const leadingBlock = (
    <div className="rounded-lg border-2 border-[#0077B6]/25 bg-[#f8fbfd]/80 p-2">
      <FilterBlock icon={Briefcase} label={ws.workspace.attachJd} compact labelClassName={SCOUT_FILTER_LABEL_CLASS} fieldMinHeightClass="min-h-9">
        <FilterSelectDropdown
          value={selectedJobId || ''}
          onChange={onJobChange}
          options={jobOptions}
          placeholder={ws.workspace.allScoutCandidates}
          searchable
          searchPlaceholder={ws.workspace.searchJdPlaceholder}
          disabled={jobsLoading}
          className={SCOUT_FILTER_INPUT_CLASS}
          maxPanelHeight={220}
          optionSize="comfortable"
        />
      </FilterBlock>
    </div>
  )

  const advancedToggleClass = advancedOpen
    ? 'border-[#0077B6]/40 bg-[#f0f9ff] text-[#0077B6]'
    : 'border-gray-200 bg-white text-gray-700 hover:border-[#0077B6]/30 hover:bg-[#f8fbfd]'

  return (
    <section className="scout-candidates-list-ui scout-workspace-filters shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="scout-filter-head flex flex-wrap items-end gap-3 px-4 py-3.5 lg:gap-4 lg:px-5 lg:py-4">
        <div className="min-w-0 flex-1 basis-[min(100%,16rem)]">
          <ScoutKeywordSearchField
            searchInput={searchInput}
            setSearchInput={setSearchInput}
            language={language}
            inputClassName={SCOUT_FILTER_INPUT_CLASS}
            filterLabelClassName={SCOUT_FILTER_LABEL_CLASS}
            fieldMinHeightClass="min-h-9"
            onEnter={onApply}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <button
            type="button"
            onClick={() => setAdvancedOpen((open) => !open)}
            aria-expanded={advancedOpen}
            className={`scout-cand-caption inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-semibold transition-colors ${advancedToggleClass}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            {advancedOpen ? ws.workspace.collapseAdvancedFilters : ws.workspace.advancedFilters}
          </button>
          {hasActiveFilters ? (
            <button type="button" onClick={onClear} className="scout-cand-caption font-semibold text-[#0077B6] hover:underline">
              {ws.workspace.clearFilters}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onApply}
            disabled={listLoading}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#facc15] px-3 shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {listLoading ? (
              <RotateCw className="h-3.5 w-3.5 animate-spin text-gray-800" />
            ) : (
              <Search className="h-3.5 w-3.5 text-gray-800" />
            )}
            <span className="scout-cand-caption font-semibold text-gray-800">
              {ws.workspace.searchProfiles(displayCount, getDateLocale(language))}
            </span>
          </button>
        </div>
      </div>
      {advancedOpen ? (
        <div className="scout-filter-scroll border-t border-gray-100 p-3.5 lg:p-4">
          <ScoutCandidateFilterFields
            leadingBlock={leadingBlock}
            scoutFilters={scoutFilters}
            setScoutFilters={setScoutFilters}
            searchInput={searchInput}
            setSearchInput={setSearchInput}
            onOpenLocationModal={() => setShowLocationModal(true)}
            onOpenJobCategoryModal={() => setShowJobCategoryModal(true)}
            language={language}
            includeKeywordField={false}
            {...filterFieldProps}
          />
        </div>
      ) : null}
      <WorkLocationFilterModal
        open={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        value={scoutFilters.locations}
        onConfirm={(locations) => setScoutFilters((prev) => ({ ...prev, locations }))}
        language={language}
        rightPanelTitle={getScoutFilterCopy(language).locationModalTitle}
      />
      <JobCategoryPickerModal
        open={showJobCategoryModal}
        onClose={() => setShowJobCategoryModal(false)}
        language={language}
        initialLeafId={scoutFilters.jobCategoryId || null}
        onConfirm={({ id, displayName }) => {
          setScoutFilters((prev) => ({
            ...prev,
            jobCategoryId: id != null ? String(id) : '',
            jobCategoryLabel: displayName || '',
          }))
          setShowJobCategoryModal(false)
        }}
      />
    </section>
  )
}

function ScoutCandidateListItem({
  candidate,
  matchScore,
  matchPendingLabel,
  scoutCreditCost = 5,
  listActionLabel,
  highlightQuery,
  onOpenDetail,
  hl,
  language = 'vi',
}) {
  const copy = useBusinessAppCopy()
  const listCardLabels = copy.scout.listCard
  const chipLabels = copy.scout.chips
  const ws = getScoutWorkspaceCopy(language)
  const showNew = isCandidateNew(candidate)

  const cornerScore = Number.isFinite(Number(matchScore)) ? Number(matchScore) : null

  return (
    <ScoutCandidateHoverHost
      className="group relative"
      candidate={candidate}
      hl={hl}
      matchScore={cornerScore}
      language={language}
    >
      <button
        type="button"
        onClick={() => onOpenDetail(candidate.id)}
        className="scout-list-item relative flex w-full items-start gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left transition hover:border-[#0077B6]/35 hover:bg-[#f8fbfd]/80 hover:shadow-sm lg:gap-2 lg:px-2.5 lg:py-2"
      >
        <AvatarCircle candidate={candidate} size={40} language={language} className="scout-list-avatar" />
        <div className="min-w-0 flex-1">
          <ScoutCandidateRowBody
            candidate={candidate}
            hl={hl}
            showNew={showNew}
          />
          {highlightQuery && Array.isArray(candidate.searchSnippets) && candidate.searchSnippets.length > 0 && (
            <ScoutLabeledRow label={listCardLabels.searchHit} className="mt-1.5">
              <div className="scout-cand-caption line-clamp-2 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-900">
                {candidate.searchSnippets.map((snippet) => (
                  <span key={snippet}>{hl(snippet)} </span>
                ))}
              </div>
            </ScoutLabeledRow>
          )}
        </div>
        <div className="absolute right-2 top-2 z-[1] flex max-w-[48%] flex-col items-end gap-1">
          <CandidateListMatchCorner
            score={cornerScore}
            language={language}
            pendingLabel={matchPendingLabel}
          />
          {!candidate.isUnlocked ? (
            <span className="scout-unlock-cta scout-cand-caption inline-flex max-w-full truncate rounded-md bg-[#0077B6] px-2 py-0.5 font-bold text-white shadow-sm sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
              {listActionLabel || ws.workspace.unlockCta(scoutCreditCost)}
            </span>
          ) : null}
        </div>
      </button>
    </ScoutCandidateHoverHost>
  )
}

function getSkillTags(candidate) {
  return getScoutSkillTags(candidate)
}

function useScoutConfirmModalLock(open) {
  useEffect(() => {
    if (!open) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])
}

function ScoutAlternatePromoLine({ promo, onSwitch, className = 'mt-2.5' }) {
  if (!promo?.link || !onSwitch) return null

  return (
    <p className={`${className} font-medium leading-snug text-slate-600 ${BUSINESS_HP_TEXT.body}`}>
      {promo.prefix}
      <button
        type="button"
        onClick={onSwitch}
        className="font-semibold text-[#0077B6] underline decoration-[#0077B6]/40 underline-offset-2 transition-colors hover:text-[#006399] hover:decoration-[#006399]"
      >
        {promo.link}
      </button>
      {promo.suffix}
    </p>
  )
}

function ScoutCreditConfirmModal({
  open,
  onClose,
  onConfirm,
  onAlternateScoutSwitch,
  loading = false,
  agreed,
  onAgreedChange,
  creditCost = 5,
}) {
  const { language } = useLanguage()
  const ws = getScoutWorkspaceCopy(language)
  const m = ws.modals.credit
  const c = ws.common

  useScoutConfirmModalLock(open)

  if (!open) return null

  const features = [
    {
      icon: IdCard,
      title: m.features[0].title,
      desc: m.features[0].desc,
    },
    {
      icon: Send,
      title: m.features[1].title,
      desc: m.features[1].desc,
    },
    {
      icon: Coins,
      title: m.features[2].title,
      desc: (
        <>
          {m.features[2].descPrefix}{' '}
          <span className="font-bold text-[#0077B6]">{creditCost} credits</span>
          {m.features[2].descSuffix}
        </>
      ),
    },
  ]

  return createPortal(
    <div
      className="business-app-ui scout-confirm-modal-overlay fixed inset-0 z-[120] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      style={{ fontFamily: BUSINESS_UI_FONT }}
      onClick={onClose}
    >
      <div
        className="scout-confirm-modal-shell relative flex w-full max-w-[960px] max-h-[min(94dvh,100dvh)] flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[min(92dvh,calc(100dvh-1.5rem))] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-50 hover:text-slate-600 sm:right-4 sm:top-4"
          aria-label={c.close}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="scout-confirm-modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="scout-confirm-modal-body px-4 pt-4 pb-3 sm:px-6 sm:pt-6 sm:pb-4 xl:px-8 xl:pt-7">
            <h2 className={`pr-10 font-bold leading-snug text-slate-900 ${BUSINESS_HP_TEXT.title}`}>
              {m.title}{' '}
              <span className="text-[#0077B6]">{m.titleHighlight}</span>
            </h2>

            <p className={`mt-1.5 font-medium leading-relaxed text-slate-700 sm:mt-2 ${BUSINESS_HP_TEXT.body}`}>
              {m.intro}
            </p>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-4 xl:grid-cols-[1fr_minmax(200px,38%)] xl:gap-6 xl:items-center">
              <ul className="space-y-2 sm:space-y-2.5">
                {features.map(({ icon: Icon, title, desc }) => (
                  <li key={title} className="flex gap-2.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0077B6] text-white xl:h-9 xl:w-9">
                      <Icon className="h-3.5 w-3.5 xl:h-4 xl:w-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0 pt-0.5">
                      <p className={`font-bold leading-snug text-slate-900 ${BUSINESS_HP_TEXT.body}`}>{title}</p>
                      <p className={`mt-0.5 font-medium leading-snug text-slate-600 ${BUSINESS_HP_TEXT.body}`}>{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="scout-confirm-modal-illus hidden items-center justify-center xl:flex xl:justify-end">
                <img
                  src={creditIllustration}
                  alt={m.imageAlt}
                  className="w-full max-w-[240px] object-contain xl:max-w-[300px]"
                />
              </div>
            </div>

            <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-[#e8f4fa] px-3 py-2.5 sm:mt-4 sm:rounded-2xl sm:px-4 sm:py-3 xl:px-5">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0077B6] text-white xl:h-7 xl:w-7">
                <Info className="h-3 w-3 xl:h-3.5 xl:w-3.5" strokeWidth={2.5} />
              </div>
              <p className={`min-w-0 font-medium leading-snug text-slate-700 ${BUSINESS_HP_TEXT.body}`}>
                {m.disclaimer}
              </p>
            </div>

            {m.alternateScoutPromo ? (
              <ScoutAlternatePromoLine
                promo={m.alternateScoutPromo}
                onSwitch={onAlternateScoutSwitch}
              />
            ) : null}
          </div>
        </div>

        <div className="scout-confirm-modal-footer flex shrink-0 flex-col gap-2.5 border-t border-slate-100 bg-white px-4 py-3 sm:px-6 sm:py-4 xl:px-8">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => onAgreedChange?.(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#0077B6] focus:ring-[#0077B6] sm:h-4 sm:w-4"
            />
            <span className={`font-medium leading-snug text-slate-700 ${BUSINESS_HP_TEXT.body}`}>
              {m.agree}
            </span>
          </label>
          <div className="flex items-center justify-end gap-2 sm:gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className={`rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 sm:px-4 sm:py-2 ${BUSINESS_HP_TEXT.button}`}
            >
              {c.cancel}
            </button>
            <button
              type="button"
              disabled={loading || !agreed}
              onClick={onConfirm}
              className={`scout-primary-btn rounded-lg bg-[#0077B6] px-3 py-1.5 font-semibold text-white hover:bg-[#006399] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2 ${BUSINESS_HP_TEXT.buttonPrimary}`}
            >
              {loading ? m.opening : m.confirmUnlock(creditCost)}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function ScoutPerformanceConfirmModal({
  open,
  onClose,
  onConfirm,
  onQuickCreateJd,
  onAlternateScoutSwitch,
  hideAlternatePromo = false,
  loading = false,
  agreed,
  onAgreedChange,
  jobs = [],
  initialJobId = '',
  wantsSimilar,
  onWantsSimilarChange,
  requirementNote = '',
  onRequirementNoteChange,
}) {
  const { language } = useLanguage()
  const ws = getScoutWorkspaceCopy(language)
  const m = ws.modals.performance
  const c = ws.common
  const feeTiers = getScoutPerformanceFeeTiers(language)
  const managedOnboarding = ws.onboarding.managed
  const [step, setStep] = useState('confirm')
  const [selectedJobId, setSelectedJobId] = useState(initialJobId || '')
  const [feeExpanded, setFeeExpanded] = useState(false)
  const skipJdStep = !!initialJobId

  useScoutConfirmModalLock(open)

  const jobOptions = useMemo(() => jobs.map((job) => ({
    value: String(job.id),
    label: getScoutJobOptionLabel(job, language),
  })), [jobs, language])

  useEffect(() => {
    if (!open) {
      setStep('confirm')
      setSelectedJobId(initialJobId || '')
      setFeeExpanded(false)
      return
    }
    setStep('confirm')
    setSelectedJobId(initialJobId || '')
    setFeeExpanded(window.matchMedia('(min-width: 1280px)').matches)
  }, [open, initialJobId])

  if (!open) return null

  const selectedJob = jobs.find((j) => String(j.id) === String(selectedJobId))
  const canProceedJd = !!selectedJobId

  const handleConfirm = () => {
    onConfirm?.({
      jobId: selectedJobId || null,
      jobTitle: selectedJob?.title || selectedJob?.titleEn || null,
      wantsSimilarCandidates: !!wantsSimilar,
      message: requirementNote?.trim() || undefined,
    })
  }

  const handleConfirmStepContinue = () => {
    if (skipJdStep) {
      handleConfirm()
      return
    }
    setStep('jd')
  }

  return createPortal(
    <div
      className="business-app-ui scout-confirm-modal-overlay fixed inset-0 z-[120] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      style={{ fontFamily: BUSINESS_UI_FONT }}
      onClick={onClose}
    >
      <div
        className="scout-confirm-modal-shell relative flex w-full max-w-[960px] max-h-[min(94dvh,100dvh)] flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[min(92dvh,calc(100dvh-1.5rem))] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-50 hover:text-slate-600 sm:right-4 sm:top-4"
          aria-label={c.close}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="scout-confirm-modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="scout-confirm-modal-body px-4 pt-4 pb-3 sm:px-6 sm:pt-6 sm:pb-4 xl:px-8 xl:pt-7">
            <h2 className={`pr-10 font-bold leading-snug text-slate-900 ${BUSINESS_HP_TEXT.title}`}>
              {step === 'jd' ? (
                m.jdStepTitle
              ) : (
                <>
                  {m.confirmTitle}{' '}
                  <span className="text-[#E30613]">{m.confirmTitleHighlight}</span>
                </>
              )}
            </h2>

            {step === 'confirm' && (
              <>
                {skipJdStep && selectedJob ? (
                  <div className={`mt-1.5 rounded-lg bg-[#e8f4fa] px-3 py-2 text-[#006399] sm:mt-2 sm:px-4 sm:py-2.5 ${BUSINESS_HP_TEXT.body}`}>
                    {m.jdSelected(getLocalizedJobTitle(selectedJob, language))}
                  </div>
                ) : null}

                <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-4 xl:grid-cols-[1fr_minmax(200px,38%)] xl:gap-6 xl:items-start">
                  <div className={`space-y-1.5 font-medium leading-relaxed text-slate-700 sm:space-y-2 ${BUSINESS_HP_TEXT.body}`}>
                    <p>{m.intro1}</p>
                    <p>
                      {m.intro2Prefix}{' '}
                      <span className="font-bold text-slate-900">{m.intro2Highlight}</span>
                      {m.intro2Suffix}
                    </p>
                    {!hideAlternatePromo && m.alternateScoutPromo ? (
                      <ScoutAlternatePromoLine
                        promo={m.alternateScoutPromo}
                        onSwitch={onAlternateScoutSwitch}
                        className="mt-0"
                      />
                    ) : null}
                    {hideAlternatePromo && Array.isArray(managedOnboarding.fairProcessSteps) ? (
                      <ol className={`mt-3 space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-slate-700 ${BUSINESS_HP_TEXT.body}`}>
                        {managedOnboarding.fairProcessSteps.map((label, idx) => (
                          <li key={label} className="flex gap-2">
                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0077B6] font-bold text-white ${BUSINESS_HP_TEXT.micro}`}>
                              {idx + 1}
                            </span>
                            <span>{label}</span>
                          </li>
                        ))}
                        <li className={`mt-1 border-t border-slate-200/80 pt-2 italic text-slate-500 ${BUSINESS_HP_TEXT.caption}`}>
                          {managedOnboarding.contractPendingNote}
                        </li>
                      </ol>
                    ) : null}
                  </div>
                  <div className="scout-confirm-modal-illus hidden items-center justify-center xl:flex xl:justify-end">
                    <img
                      src={performanceIllustration}
                      alt={m.imageAlt}
                      className="w-full max-w-[240px] object-contain xl:max-w-[300px]"
                    />
                  </div>
                </div>

                <div className="scout-confirm-modal-fee mt-3 overflow-hidden rounded-xl border border-slate-200 sm:mt-4">
                  <button
                    type="button"
                    onClick={() => setFeeExpanded((prev) => !prev)}
                    className={`flex w-full items-center justify-between gap-2 bg-slate-50 px-3 py-2 text-left font-bold text-slate-600 sm:px-4 xl:cursor-default ${BUSINESS_HP_TEXT.caption}`}
                    aria-expanded={feeExpanded}
                  >
                    <span>{m.feeTableTitle}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform xl:hidden ${feeExpanded ? 'rotate-180' : ''}`}
                      aria-hidden
                    />
                  </button>
                  <div className={feeExpanded ? 'block' : 'hidden xl:block'}>
                    <table className={`w-full text-left ${BUSINESS_HP_TEXT.caption}`}>
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-500">
                          <th className="px-2 py-1 font-semibold sm:px-4 sm:py-1.5">{m.feeColLevel}</th>
                          <th className="px-2 py-1 font-semibold sm:px-4 sm:py-1.5">{m.feeColExperience}</th>
                          <th className="px-2 py-1 font-semibold sm:px-4 sm:py-1.5">{m.feeColFee}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {feeTiers.map((tier, idx) => (
                          <tr key={tier.level} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                            <td className="px-2 py-1 font-semibold text-slate-800 sm:px-4 sm:py-1.5">{tier.level}</td>
                            <td className="px-2 py-1 text-slate-600 sm:px-4 sm:py-1.5">{tier.range}</td>
                            <td className="px-2 py-1 font-bold text-[#E30613] sm:px-4 sm:py-1.5">{tier.fee}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className={`border-t border-slate-100 px-2 py-1 text-slate-500 sm:px-4 sm:py-1.5 ${BUSINESS_HP_TEXT.caption}`}>
                      {m.feeFootnote}
                    </p>
                  </div>
                </div>
              </>
            )}

            {step === 'jd' && (
              <div className="mt-3 space-y-3 sm:mt-4">
                <p className={`text-slate-600 leading-relaxed ${BUSINESS_HP_TEXT.body}`}>
                  {m.jdStepIntro}
                </p>
                <label className="block">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`font-semibold text-slate-700 ${BUSINESS_HP_TEXT.caption}`}>{m.relatedJd}</span>
                    {onQuickCreateJd ? (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => onQuickCreateJd({
                          requirementNote,
                          wantsSimilar,
                        })}
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#0077B6]/25 bg-[#e8f4fa] px-2 py-1 font-semibold text-[#0077B6] transition hover:border-[#0077B6]/40 hover:bg-[#dff0fa] disabled:opacity-50 sm:px-2.5 ${BUSINESS_HP_TEXT.button}`}
                      >
                        <FilePlus2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
                        {m.createJd}
                      </button>
                    ) : null}
                  </div>
                  <FilterSelectDropdown
                    value={selectedJobId}
                    onChange={setSelectedJobId}
                    options={jobOptions}
                    placeholder={ws.workspace.selectJdPlaceholder}
                    searchable
                    searchPlaceholder={ws.workspace.searchJdPlaceholder}
                    optionSize="comfortable"
                    maxPanelHeight={280}
                    className={`mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-800 outline-none focus:border-[#0077B6] sm:py-2.5 ${BUSINESS_HP_TEXT.body}`}
                  />
                </label>
                <label className="block">
                  <span className={`font-semibold text-slate-700 ${BUSINESS_HP_TEXT.caption}`}>{m.extraRequirements}</span>
                  <textarea
                    value={requirementNote}
                    onChange={(e) => onRequirementNoteChange?.(e.target.value)}
                    rows={2}
                    placeholder={m.extraRequirementsPlaceholder}
                    className={`mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-slate-800 outline-none focus:border-[#0077B6] sm:py-2.5 ${BUSINESS_HP_TEXT.body}`}
                  />
                </label>
              </div>
            )}
          </div>
        </div>

        <div className="scout-confirm-modal-footer flex shrink-0 flex-col gap-2.5 border-t border-slate-100 bg-white px-4 py-3 sm:px-6 sm:py-4 xl:px-8">
          {step === 'confirm' ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => onAgreedChange?.(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#E30613] focus:ring-[#E30613] sm:h-4 sm:w-4"
              />
              <span className={`font-medium leading-snug text-slate-700 ${BUSINESS_HP_TEXT.body}`}>
                {m.agree}
              </span>
            </label>
          ) : (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5">
              <input
                type="checkbox"
                checked={!!wantsSimilar}
                onChange={(e) => onWantsSimilarChange?.(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#E30613] focus:ring-[#E30613] sm:h-4 sm:w-4"
              />
              <span className={`font-medium leading-snug text-slate-700 ${BUSINESS_HP_TEXT.body}`}>
                {m.headhuntSimilar}
              </span>
            </label>
          )}

          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div>
              {step === 'jd' ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setStep('confirm')}
                  className={`rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 sm:px-4 sm:py-2 ${BUSINESS_HP_TEXT.button}`}
                >
                  {c.back}
                </button>
              ) : null}
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={onClose}
                className={`rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 sm:px-4 sm:py-2 ${BUSINESS_HP_TEXT.button}`}
              >
                {c.cancel}
              </button>
              {step === 'confirm' ? (
                <button
                  type="button"
                  disabled={loading || !agreed}
                  onClick={handleConfirmStepContinue}
                  className={`scout-primary-btn rounded-lg bg-[#0077B6] px-3 py-1.5 font-semibold text-white hover:bg-[#006399] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2 ${BUSINESS_HP_TEXT.buttonPrimary}`}
                >
                  {loading
                    ? m.sending
                    : skipJdStep
                      ? m.confirmSend
                      : c.continue}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={loading || !canProceedJd}
                  onClick={handleConfirm}
                  className={`scout-primary-btn rounded-lg bg-[#E30613] px-3 py-1.5 font-semibold text-white hover:bg-[#c90511] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2 ${BUSINESS_HP_TEXT.buttonPrimary}`}
                >
                  {loading ? m.sending : m.confirmSend}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function ScoutPerformanceSuccessModal({
  open,
  onClose,
  requestCode,
  sessionId,
  requestId,
  wantsSimilarCandidates,
  nominationCreated = false,
  nominationAlreadyExists = false,
  nominationJobTitle = '',
  onGoApplications,
  onGoChat,
}) {
  const { language } = useLanguage()
  const m = getScoutWorkspaceCopy(language).modals.performanceSuccess
  const c = getScoutWorkspaceCopy(language).common
  if (!open) return null

  const nominationMessage = nominationCreated && nominationJobTitle
    ? (nominationAlreadyExists
      ? m.nominationExists(nominationJobTitle)
      : m.nominationCreated(nominationJobTitle))
    : ''

  return (
    <div
      className="business-app-ui fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
      style={{ fontFamily: BUSINESS_UI_FONT }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#dcfce7] text-[#059669]">
          <Check className="h-6 w-6" strokeWidth={2.5} />
        </div>
        <h2 className={`mt-4 ${BUSINESS_HP_TEXT.title}`}>{m.title}</h2>
        <p className={`mt-2 leading-relaxed text-slate-600 ${BUSINESS_HP_TEXT.bodyLg}`}>
          {m.body}
          {wantsSimilarCandidates ? m.bodySimilar : ''}
        </p>
        {nominationMessage ? (
          <p className={`mt-2 font-medium leading-relaxed text-[#006399] ${BUSINESS_HP_TEXT.bodyLg}`}>
            {nominationMessage}
          </p>
        ) : null}
        {requestCode && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className={`font-semibold uppercase tracking-wide text-slate-500 ${BUSINESS_HP_TEXT.caption}`}>{m.requestCode}</div>
            <div className={`mt-1 font-bold text-[#0077B6] ${BUSINESS_HP_TEXT.display}`}>{requestCode}</div>
          </div>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onGoApplications}
            className={`w-full rounded-lg bg-[#0077B6] py-2.5 font-semibold text-white hover:bg-[#006399] ${BUSINESS_HP_TEXT.buttonPrimary}`}
          >
            {m.trackApplications}
          </button>
          {sessionId && (
            <button
              type="button"
              onClick={onGoChat}
              className={`w-full rounded-lg border border-slate-200 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 ${BUSINESS_HP_TEXT.button}`}
            >
              {m.openWsChat}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`w-full py-2 font-medium text-slate-500 hover:text-slate-700 ${BUSINESS_HP_TEXT.body}`}
          >
            {c.close}
          </button>
        </div>
      </div>
    </div>
  )
}

function ScoutAttachJobModal({
  open,
  onClose,
  jobs,
  loading,
  onSubmit,
  candidateName,
  jobScoreById = {},
}) {
  const { language } = useLanguage()
  const ws = getScoutWorkspaceCopy(language)
  const m = ws.modals.attachJob
  const c = ws.common
  const [jobId, setJobId] = useState('')
  const [note, setNote] = useState('')

  const jobOptions = useMemo(() => {
    const sorted = [...(jobs || [])].sort((a, b) => {
      const sa = jobScoreById[String(a.id)] ?? -1
      const sb = jobScoreById[String(b.id)] ?? -1
      return sb - sa
    })
    return sorted.map((job) => {
      const score = jobScoreById[String(job.id)]
      const base = getScoutJobOptionLabel(job, language)
      const label = score != null && score > 0 ? `${base}${m.matchSuffix(score)}` : base
      return { value: String(job.id), label }
    })
  }, [jobs, jobScoreById, language, m])

  useEffect(() => {
    if (open) {
      setJobId('')
      setNote('')
    }
  }, [open])

  if (!open) return null

  return (
    <div className="business-app-ui fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3" style={{ fontFamily: BUSINESS_UI_FONT }} onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className={BUSINESS_HP_TEXT.section}>{m.title}</h3>
        <p className={`mt-1 text-slate-500 ${BUSINESS_HP_TEXT.body}`}>
          {candidateName ? `${m.candidatePrefix} ${candidateName}` : m.selectJdHint}
        </p>
        <label className="mt-4 block">
          <span className={`font-semibold text-slate-600 ${BUSINESS_HP_TEXT.caption}`}>{c.jdLabel} *</span>
          <FilterSelectDropdown
            value={jobId}
            onChange={setJobId}
            options={jobOptions}
            placeholder={ws.workspace.selectJdPlaceholder}
            searchable
            searchPlaceholder={ws.workspace.searchJdPlaceholder}
            optionSize="comfortable"
            maxPanelHeight={280}
            className={`mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-slate-800 outline-none focus:border-[#0077B6] ${BUSINESS_HP_TEXT.body}`}
          />
        </label>
        <label className="mt-3 block">
          <span className={`font-semibold text-slate-600 ${BUSINESS_HP_TEXT.caption}`}>{m.note}</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={c.optional}
            className={`mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 outline-none focus:border-[#0077B6] ${BUSINESS_HP_TEXT.body}`}
          />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`rounded-lg border border-slate-200 px-3 py-1.5 text-slate-600 ${BUSINESS_HP_TEXT.button}`}>{c.cancel}</button>
          <button
            type="button"
            disabled={!jobId || loading}
            onClick={() => onSubmit({ jobId, note })}
            className={`rounded-lg bg-[#0077B6] px-3 py-1.5 font-semibold text-white disabled:opacity-50 ${BUSINESS_HP_TEXT.buttonPrimary}`}
          >
            {loading ? m.adding : m.addToPipeline}
          </button>
        </div>
      </div>
    </div>
  )
}

function ScoutActionModal({
  open,
  kind,
  title,
  message,
  confirmLabel,
  cancelLabel,
  noticeVariant = 'info',
  onConfirm,
  onClose,
  loading = false,
  children,
}) {
  const { language } = useLanguage()
  const c = getScoutWorkspaceCopy(language).common
  if (!open) return null

  const isConfirm = kind === 'similar-candidates-prompt'
  const resolvedConfirmLabel = confirmLabel || c.confirm
  const resolvedCancelLabel = cancelLabel || c.cancel
  const noticeButtonClass = noticeVariant === 'error'
    ? 'bg-red-600 hover:bg-red-700'
    : 'bg-[#0077B6] hover:bg-[#006399]'

  return (
    <div
      className="business-app-ui fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      style={{ fontFamily: BUSINESS_UI_FONT }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className={`mb-2 ${BUSINESS_HP_TEXT.section}`}>{title}</h3>
        {children || (message ? <p className={`leading-relaxed whitespace-pre-line text-slate-600 ${BUSINESS_HP_TEXT.body}`}>{message}</p> : null)}
        <div className={`flex justify-end gap-2 ${children || message ? 'mt-4' : ''}`}>
          {isConfirm ? (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={onClose}
                className={`rounded-lg border border-slate-200 px-3 py-2 text-slate-600 disabled:opacity-50 ${BUSINESS_HP_TEXT.button}`}
              >
                {resolvedCancelLabel}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={onConfirm}
                className={`rounded-lg bg-[#0077B6] px-3 py-2 text-white disabled:opacity-50 ${BUSINESS_HP_TEXT.buttonPrimary}`}
              >
                {loading ? c.processing : resolvedConfirmLabel}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg px-3 py-2 text-white ${noticeButtonClass} ${BUSINESS_HP_TEXT.buttonPrimary}`}
            >
              {c.understand}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function getPrSummary(candidate) {
  return (
    candidate?.scoutPublicSummary ||
    candidate?.careerSummary ||
    candidate?.strengths ||
    ''
  )
}

function AvatarCircle({ candidate, size = 28, language = 'vi', className = '' }) {
  const name = getLocalizedScoutDisplayName(candidate, language)
  const seed = candidate?.isUnlocked ? name : `anon-${candidate?.id || 'x'}`
  const src = candidate?.isUnlocked && candidate?.avatarPhotoPath
    ? candidate.avatarPhotoPath
    : `${ANONYMOUS_AVATAR}&seed=${encodeURIComponent(String(seed))}`

  return (
    <img
      src={src}
      alt=""
      className={className}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, background: '#e2e8f0' }}
      onError={(e) => {
        e.currentTarget.src = `${ANONYMOUS_AVATAR}&seed=fallback`
      }}
    />
  )
}

const Scout = ({ variant = 'credit' } = {}) => {
  const navigate = useNavigate()
  const location = useLocation()
  const { language } = useLanguage()
  const ws = useMemo(() => getScoutWorkspaceCopy(language), [language])
  const scoutPageTitle = useMemo(() => {
    const onboardingKey = variant === 'performance' ? 'managed' : 'direct'
    return ws.onboarding[onboardingKey].pageTitle
  }, [ws, variant])
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedJobId = searchParams.get('jobId') || ''
  const performanceRequestId = searchParams.get('performanceRequestId') || ''
  const cvIdParam = searchParams.get('cvId') || ''
  const { credit: userCredit, user } = useBusinessUser()
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [sortBy, setSortBy] = useState('match')
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 })
  const [credit, setCredit] = useState(userCredit || 0)
  const [scoutCreditCost, setScoutCreditCost] = useState(5)
  const [error, setError] = useState('')
  const [jobs, setJobs] = useState([])
  const [jobsLoading, setJobsLoading] = useState(false)
  const [matchLoading, setMatchLoading] = useState(false)
  const [scoreByCvId, setScoreByCvId] = useState({})
  const [aiMatchedTotal, setAiMatchedTotal] = useState(0)
  const [allScoutCandidates, setAllScoutCandidates] = useState([])
  const [performanceDetail, setPerformanceDetail] = useState(null)
  const [showPerformanceCta, setShowPerformanceCta] = useState(false)
  const [exploreSubmitting, setExploreSubmitting] = useState(false)
  const [creditTopUpOpen, setCreditTopUpOpen] = useState(false)
  const [insufficientCreditModalOpen, setInsufficientCreditModalOpen] = useState(false)
  const [activityLoading, setActivityLoading] = useState(true)
  const [forceDashboard, setForceDashboard] = useState(false)
  const [previewCandidates, setPreviewCandidates] = useState([])
  const [previewScoreByCvId, setPreviewScoreByCvId] = useState({})
  const [scoutFilters, setScoutFilters] = useState(getDefaultScoutFilters)
  const [filterAllCandidates, setFilterAllCandidates] = useState([])
  const [filterAllLoading, setFilterAllLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function loadPreview() {
      try {
        const previewRes = await apiService.getBusinessScoutCandidates({
          page: 1,
          limit: 5,
          sortBy: 'scoutListedAt',
          sortOrder: 'DESC',
        }).catch(() => null)
        if (cancelled) return
        if (previewRes?.success && previewRes.data) {
          const list = previewRes.data.candidates || []
          setPreviewCandidates(list)
          if (typeof previewRes.data.scoutCreditCost === 'number') {
            setScoutCreditCost(previewRes.data.scoutCreditCost)
          }
          if (typeof previewRes.data.credit === 'number') {
            setCredit(previewRes.data.credit)
          }

          // Đã gắn JD / performance: matching chạy ở loadJobAiMatches(selectedJobId).
          // Không gọi thêm scores với "job đầu danh sách" (gây request job 743 khi đang xem 745).
          const deepLinked = Boolean(selectedJobId || performanceRequestId)
          const cvIds = list.map((c) => c.id).filter(Boolean)
          if (cvIds.length && !deepLinked) {
            try {
              let firstJobId = null
              const jobsRes = await apiService.getBusinessJobs({ page: 1, limit: 1 })
              if (jobsRes?.success && jobsRes.data?.jobs?.length) {
                firstJobId = jobsRes.data.jobs[0].id
              }
              if (firstJobId) {
                const matches = await fetchJobScoutAiMatches(apiService, firstJobId, cvIds)
                if (!cancelled) {
                  setPreviewScoreByCvId(buildScoreMapFromMatches(matches))
                }
              }
            } catch (matchErr) {
              console.error(matchErr)
            }
          }
        }
      } catch (e) {
        console.error(e)
      } finally {
        if (!cancelled) setActivityLoading(false)
      }
    }
    loadPreview()
    return () => { cancelled = true }
  }, [selectedJobId, performanceRequestId])

  const enterScoutDashboard = useCallback(() => {
    setForceDashboard(true)
  }, [])

  const refreshCreditBalance = useCallback(() => {
    apiService.getBusinessCredit().then((res) => {
      if (res?.success && typeof res.data?.credit === 'number') {
        setCredit(res.data.credit)
        if (user) {
          localStorage.setItem('user', JSON.stringify({ ...user, credit: res.data.credit }))
        }
      }
    }).catch(() => {})
  }, [user])

  const handleOnboardingStart = useCallback(() => {
    if (variant === 'credit' && credit < scoutCreditCost) {
      setInsufficientCreditModalOpen(true)
      return
    }
    enterScoutDashboard()
  }, [variant, credit, scoutCreditCost, enterScoutDashboard])

  /** Màn landing Scout luôn hiển thị trước; vào kho khi bấm CTA hoặc deep link job/performance. */
  const showOnboarding = !activityLoading
    && !forceDashboard
    && !performanceRequestId
    && !selectedJobId

  useEffect(() => {
    if (performanceRequestId || selectedJobId) {
      setForceDashboard(true)
    }
  }, [performanceRequestId, selectedJobId])

  useEffect(() => {
    if (!cvIdParam) return
    const url = getScoutCandidateDetailUrl(cvIdParam, {
      jobId: selectedJobId,
      performanceRequestId,
      mode: variant === 'performance' ? 'performance' : 'credit',
    })
    window.open(url, '_blank', 'noopener,noreferrer')
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('cvId')
      return next
    })
  }, [cvIdParam, selectedJobId, performanceRequestId, setSearchParams, variant])

  useEffect(() => {
    if (performanceRequestId || selectedJobId) return
    setForceDashboard(false)
  }, [location.key, performanceRequestId, selectedJobId])

  useEffect(() => {
    setCredit(userCredit || 0)
  }, [userCredit])

  const loadJobs = useCallback(async () => {
    setJobsLoading(true)
    try {
      let currentPage = 1
      let totalPages = 1
      const all = []
      do {
        const res = await apiService.getBusinessJobs({ page: currentPage, limit: 50 })
        if (!res?.success) break
        all.push(...(res.data?.jobs || []))
        totalPages = res.data?.pagination?.totalPages || 0
        currentPage += 1
      } while (currentPage <= totalPages)
      setJobs(all)
    } catch {
      setJobs([])
    } finally {
      setJobsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  const loadJobAiMatches = useCallback(async (jobId) => {
    if (!jobId) {
      setScoreByCvId({})
      setAiMatchedTotal(0)
      setAllScoutCandidates([])
      return
    }
    setMatchLoading(true)
    try {
      const { candidates: scoutList, cvIds } = await fetchAllBusinessScoutCandidates(apiService)
      let mergedScoutList = Array.isArray(scoutList) ? [...scoutList] : []
      if (!cvIds.length) {
        setAllScoutCandidates(mergedScoutList)
        setScoreByCvId({})
        setAiMatchedTotal(0)
        return
      }
      const matches = await fetchJobScoutAiMatches(apiService, jobId, cvIds)
      const scoreMap = buildScoreMapFromMatches(matches)
      setScoreByCvId(scoreMap)

      // AI có thể trả CV id ngoài pool / bỏ qua cv_ids → bổ sung để UI không ra 0 khi API có items.
      const knownIds = new Set(mergedScoutList.map((c) => String(c.id)))
      const missingIds = Object.keys(scoreMap).filter((id) => scoreMap[id] > 0 && !knownIds.has(id))
      if (missingIds.length) {
        const extras = await Promise.all(
          missingIds.slice(0, 30).map(async (id) => {
            try {
              const res = await apiService.getBusinessScoutCandidateById(id)
              return res?.data?.candidate || res?.data || null
            } catch {
              return null
            }
          }),
        )
        extras.filter(Boolean).forEach((c) => {
          const key = String(c.id)
          if (knownIds.has(key)) return
          knownIds.add(key)
          mergedScoutList.push(c)
        })
        // Fallback tối thiểu nếu detail API không trả (vẫn hiện thẻ từ score AI)
        missingIds.forEach((id) => {
          if (knownIds.has(id)) return
          const matchRow = (matches || []).find((m) => String(m.id ?? m.cv_id) === id)
          knownIds.add(id)
          mergedScoutList.push({
            id,
            isUnlocked: false,
            anonymousName: `Ẩn danh #${id}`,
            desiredPosition: matchRow?.metadata?.desired_position || matchRow?.metadata?.desiredPosition || null,
            desiredWorkLocation: matchRow?.metadata?.desired_work_location || matchRow?.metadata?.location || null,
            scoutPublicSummary: null,
            technicalSkills: matchRow?.metadata?.skills || null,
            experienceYears: matchRow?.metadata?.experience_years || null,
          })
        })
      }

      setAllScoutCandidates(mergedScoutList)
      const visibleMatchCount = mergedScoutList.filter((c) => {
        const s = scoreMap[String(c.id)]
        return s != null && Number(s) > 0
      }).length
      setAiMatchedTotal(visibleMatchCount || matches.length)
    } catch (e) {
      console.error(e)
      setScoreByCvId({})
      setAiMatchedTotal(0)
    } finally {
      setMatchLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobAiMatches(selectedJobId)
  }, [selectedJobId, loadJobAiMatches])

  const loadPerformanceDetail = useCallback(async (requestId) => {
    if (!requestId) {
      setPerformanceDetail(null)
      setShowPerformanceCta(false)
      return
    }
    try {
      const res = await apiService.getBusinessScoutPerformanceRequestById(requestId)
      if (res?.success && res.data?.request) {
        const req = res.data.request
        setPerformanceDetail(req)
        const viewRes = await apiService.markBusinessScoutPerformanceRequestViewed(requestId)
        if (viewRes?.data?.showBetterOptionsPrompt) {
          setShowPerformanceCta(true)
        }
      }
    } catch (e) {
      console.error(e)
    }
  }, [])

  useEffect(() => {
    loadPerformanceDetail(performanceRequestId)
  }, [performanceRequestId, loadPerformanceDetail])

  const loadList = useCallback(async () => {
    if (selectedJobId || showOnboarding) {
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      setError('')
      const res = await apiService.getBusinessScoutCandidates({
        page,
        limit,
        search: searchQuery || undefined,
        sortBy: 'scoutListedAt',
        sortOrder: 'DESC',
      })
      if (res?.success && res.data) {
        const list = res.data.candidates || []
        setCandidates(list)
        setPagination(res.data.pagination || { total: 0, totalPages: 0 })
        if (typeof res.data.scoutCreditCost === 'number') {
          setScoutCreditCost(res.data.scoutCreditCost)
        }
        if (typeof res.data.credit === 'number') {
          setCredit(res.data.credit)
        }
      } else {
        setCandidates([])
        setError(res?.message || ws.workspace.loadError)
      }
    } catch (e) {
      console.error(e)
      setCandidates([])
      setError(ws.workspace.loadError)
    } finally {
      setLoading(false)
    }
  }, [page, limit, searchQuery, selectedJobId, showOnboarding, ws.workspace.loadError])

  useEffect(() => {
    loadList()
  }, [loadList])

  const hasActiveFilters = useMemo(
    () => hasActiveScoutFilters(scoutFilters),
    [scoutFilters],
  )

  useEffect(() => {
    if (selectedJobId || !hasActiveFilters) {
      setFilterAllCandidates([])
      return undefined
    }
    let cancelled = false
    setFilterAllLoading(true)
    fetchAllBusinessScoutCandidates(apiService)
      .then(({ candidates: all }) => {
        if (!cancelled) setFilterAllCandidates(all)
      })
      .catch(() => {
        if (!cancelled) setFilterAllCandidates([])
      })
      .finally(() => {
        if (!cancelled) setFilterAllLoading(false)
      })
    return () => { cancelled = true }
  }, [selectedJobId, hasActiveFilters])

  const displayedCandidates = useMemo(() => {
    let base
    if (selectedJobId) {
      base = allScoutCandidates.filter((c) => {
        const s = scoreByCvId[String(c.id)]
        return s != null && Number(s) > 0
      })
    } else if (hasActiveFilters) {
      base = filterAllCandidates
    } else {
      base = candidates
    }

    const q = searchQuery.trim().toLowerCase()
    let filtered = base
    if (q) {
      filtered = filtered.filter((c) => {
        const hay = [
          c.desiredPosition,
          c.desiredWorkLocation,
          c.scoutPublicSummary,
          c.careerSummary,
          ...(Array.isArray(c.technicalSkills) ? c.technicalSkills : []),
        ].filter(Boolean).join(' ').toLowerCase()
        return hay.includes(q)
      })
    }

    filtered = filtered.filter((c) => passesScoutCandidateFilters(c, scoutFilters))

    return sortScoutCandidateList(filtered, sortBy, scoreByCvId, selectedJobId)
  }, [selectedJobId, candidates, allScoutCandidates, scoreByCvId, searchQuery, scoutFilters, hasActiveFilters, filterAllCandidates, sortBy])

  const pagedCandidates = useMemo(() => {
    if (!selectedJobId && !hasActiveFilters) return displayedCandidates
    const start = (page - 1) * limit
    return displayedCandidates.slice(start, start + limit)
  }, [selectedJobId, hasActiveFilters, displayedCandidates, page, limit])

  const jobFilterPagination = useMemo(() => {
    if (!selectedJobId && !hasActiveFilters) return pagination
    const total = displayedCandidates.length
    return {
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    }
  }, [selectedJobId, hasActiveFilters, displayedCandidates.length, pagination, limit])

  useEffect(() => {
    setPage(1)
  }, [scoutFilters.locations, scoutFilters.jobCategoryId, scoutFilters.experience, scoutFilters.japaneseLevel, scoutFilters.visa, scoutFilters.salaryMin, scoutFilters.salaryMax, sortBy, limit])

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput])

  const selectedJob = useMemo(
    () => jobs.find((j) => String(j.id) === String(selectedJobId)) || null,
    [jobs, selectedJobId],
  )

  const handleJobChange = (jobId) => {
    setPage(1)
    if (jobId) {
      setSearchParams({ jobId: String(jobId) })
    } else {
      setSearchParams(performanceRequestId ? { performanceRequestId } : {})
    }
  }

  const openCandidateDetail = useCallback((cvId) => {
    const url = getScoutCandidateDetailUrl(cvId, {
      jobId: selectedJobId,
      performanceRequestId,
      search: searchQuery,
      mode: variant === 'performance' ? 'performance' : 'credit',
    })
    window.open(url, '_blank', 'noopener,noreferrer')
  }, [selectedJobId, performanceRequestId, searchQuery, variant])

  const handlePerformanceExplore = async (action) => {
    if (!performanceDetail?.id) return
    setExploreSubmitting(true)
    try {
      const res = await apiService.setBusinessScoutPerformanceExplore(performanceDetail.id, action)
      if (res?.success) {
        setShowPerformanceCta(false)
        setPerformanceDetail((prev) => prev ? { ...prev, businessExploreStatus: action } : prev)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setExploreSubmitting(false)
    }
  }

  const totalPages = jobFilterPagination.totalPages || 0
  const totalItems = (selectedJobId || hasActiveFilters)
    ? (jobFilterPagination.total || 0)
    : (pagination.total || 0)
  const listForRender = (selectedJobId || hasActiveFilters) ? pagedCandidates : candidates
  const listLoading = loading || matchLoading || (hasActiveFilters && filterAllLoading)

  const handleApplyFilters = () => {
    setSearchQuery(searchInput.trim())
    setPage(1)
  }

  const handleClearFilters = () => {
    setScoutFilters(getDefaultScoutFilters())
    setSearchInput('')
    setSearchQuery('')
    setPage(1)
  }

  const listPageNumbers = useMemo(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1)
    if (page <= 3) return [1, 2, 3, 4, 5]
    if (page >= totalPages - 2) {
      return Array.from({ length: 5 }, (_, i) => totalPages - 4 + i)
    }
    return [page - 2, page - 1, page, page + 1, page + 2]
  }, [page, totalPages])

  const highlightQuery = useMemo(
    () => (searchInput.trim() || searchQuery.trim()),
    [searchInput, searchQuery],
  )

  const hl = (text) => highlightSearchText(text, highlightQuery)

  const sharedModals = (
    <>
      {showPerformanceCta && (
        <div className="business-app-ui fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" style={{ fontFamily: BUSINESS_UI_FONT }}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h3 className={`mb-2 ${BUSINESS_HP_TEXT.section}`}>{ws.modals.performanceCta.title}</h3>
            <p className={`mb-4 leading-relaxed text-slate-600 ${BUSINESS_HP_TEXT.body}`}>
              {ws.modals.performanceCta.message}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={exploreSubmitting}
                onClick={() => handlePerformanceExplore('declined')}
                className={`rounded-lg border border-slate-200 px-3 py-2 text-slate-600 ${BUSINESS_HP_TEXT.button}`}
              >
                {ws.modals.performanceCta.decline}
              </button>
              <button
                type="button"
                disabled={exploreSubmitting}
                onClick={() => handlePerformanceExplore('interested')}
                className={`rounded-lg bg-[#0077B6] px-3 py-2 text-white disabled:opacity-50 ${BUSINESS_HP_TEXT.buttonPrimary}`}
              >
                {ws.modals.performanceCta.interested}
              </button>
            </div>
          </div>
        </div>
      )}

      <CreditTopUpModal
        open={creditTopUpOpen}
        onClose={() => setCreditTopUpOpen(false)}
        currentCredit={credit}
        onSuccess={() => {
          setCreditTopUpOpen(false)
          refreshCreditBalance()
        }}
      />

      <ScoutInsufficientCreditModal
        open={insufficientCreditModalOpen}
        onClose={() => setInsufficientCreditModalOpen(false)}
        language={language}
        onTopUpSuccess={() => {
          refreshCreditBalance()
        }}
      />
    </>
  )

  if (activityLoading) {
    return (
      <>
        <style>{scoutPageStyles}</style>
        <div className="business-homepage-shell flex h-full min-h-0 items-center justify-center bg-[#f4f6f8]" style={{ fontFamily: PAGE_FONT }}>
          <Loader2 className="h-6 w-6 animate-spin text-[#0077B6]" />
        </div>
      </>
    )
  }

  if (showOnboarding) {
    return (
      <>
        <style>{scoutPageStyles}</style>
        {sharedModals}
        <div className="business-homepage-shell relative min-h-0 h-full overflow-x-hidden bg-[#f4f6f8] xl:h-full xl:overflow-hidden" style={{ fontFamily: PAGE_FONT }}>
          <div className="business-homepage-ui business-app-ui flex h-full min-h-0 w-full flex-1 flex-col p-2.5 sm:p-3">
            <BusinessQuickActionsPageLayout onNavigate={navigate}>
              <ScoutOnboardingView
                variant={variant}
                previewCandidates={previewCandidates}
                previewScoreByCvId={previewScoreByCvId}
                scoutCreditCost={scoutCreditCost}
                creditBalance={credit}
                onStart={handleOnboardingStart}
                onExplore={enterScoutDashboard}
                language={language}
              />
            </BusinessQuickActionsPageLayout>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <style>{scoutPageStyles}</style>
      <div className="business-homepage-shell scout-workspace-shell flex h-full min-h-0 flex-col overflow-hidden" style={{ fontFamily: PAGE_FONT }}>
        <div className="business-homepage-ui business-app-ui flex h-full min-h-0 flex-1 flex-col overflow-hidden p-2 lg:p-3">
          <BusinessQuickActionsPageLayout onNavigate={navigate} className="min-h-0 flex-1">
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="shrink-0 lg:mb-2">
            <ScoutBreadcrumb
              homeLabel={ws.breadcrumb.home}
              currentLabel={scoutPageTitle}
              onHomeClick={() => navigate('/business')}
            />
          </div>
          <div className="scout-workspace-body min-h-0 flex-1">
            <div className="scout-workspace-content min-h-0">
              <ScoutFilterPanel
                selectedJobId={selectedJobId}
                jobs={jobs}
                jobsLoading={jobsLoading}
                onJobChange={handleJobChange}
                scoutFilters={scoutFilters}
                setScoutFilters={setScoutFilters}
                searchInput={searchInput}
                setSearchInput={setSearchInput}
                onApply={handleApplyFilters}
                onClear={handleClearFilters}
                hasActiveFilters={hasActiveFilters}
                displayCount={totalItems}
                listLoading={listLoading}
                language={language}
              />

              <div className="scout-candidates-list-ui flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
              <div className="scout-list-head border-b border-slate-100 px-3 py-2">
                {variant === 'performance' ? (
                  <div className="rounded-lg border border-[#cce5f0]/80 bg-[#f8fbfd] px-2.5 py-2.5">
                    <p className={`font-semibold text-[#006399] ${BUSINESS_HP_TEXT.bodyLg}`}>
                      {ws.onboarding.managed.noCreditLine}
                    </p>
                    <p className={`mt-1 text-slate-600 ${BUSINESS_HP_TEXT.body}`}>
                      {ws.onboarding.managed.pageSubtitle}
                    </p>
                  </div>
                ) : (
                  <p className={`scout-cand-caption leading-relaxed text-slate-500 ${BUSINESS_HP_TEXT.caption}`}>
                    {ws.workspace.creditWorkspaceNote(
                      formatScoutLocaleNumber(credit, language),
                      scoutCreditCost,
                      ws.workspace.creditUnit,
                    )}
                    {credit < scoutCreditCost ? (
                      <>
                        {' · '}
                        <button
                          type="button"
                          onClick={() => setCreditTopUpOpen(true)}
                          className={`font-semibold text-[#0077B6] hover:underline ${BUSINESS_HP_TEXT.link}`}
                        >
                          {ws.workspace.topUpCredit}
                        </button>
                      </>
                    ) : null}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="scout-cand-title text-slate-900">
                    {listLoading ? ws.workspace.loading : ws.workspace.candidatesFound(totalItems, getDateLocale(language))}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="scout-cand-caption flex items-center gap-1 text-slate-500">
                      <span className="font-semibold">{ws.workspace.sortLabel}</span>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="scout-cand-caption rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-700"
                      >
                        <option value="match">{ws.workspace.sortMatch}</option>
                        <option value="newest">{ws.workspace.sortNewest}</option>
                        <option value="experience">{ws.workspace.sortExperience}</option>
                        <option value="jlpt">{ws.workspace.sortJlpt}</option>
                      </select>
                    </label>
                    <label className="scout-cand-caption flex items-center gap-1 text-slate-500">
                      <span className="font-semibold">{ws.workspace.perPage}</span>
                      <select
                        value={limit}
                        onChange={(e) => setLimit(Number(e.target.value))}
                        className="scout-cand-caption rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-700"
                      >
                        <option value={20}>{ws.workspace.perPageOption(20)}</option>
                        <option value={50}>{ws.workspace.perPageOption(50)}</option>
                      </select>
                    </label>
                  </div>
                </div>
                {selectedJobId && !matchLoading ? (
                  <p className="scout-cand-caption mt-0.5 text-slate-500">
                    {ws.workspace.aiSuggestFor(getLocalizedJobTitle(selectedJob, language) || `JD #${selectedJobId}`)}
                    {' · '}{ws.workspace.aiMatched(aiMatchedTotal, getDateLocale(language))}
                  </p>
                ) : null}
                {error ? <p className="scout-cand-caption mt-1 text-rose-600">{error}</p> : null}
              </div>

              {performanceDetail?.recommendations?.length > 0 && (
                <div className="border-b border-blue-100 bg-[#e8f4fa] px-3 py-2">
                  <p className="scout-cand-caption font-semibold text-[#006399]">
                    {ws.workspace.wsRecommendations(performanceDetail.recommendations.length)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {performanceDetail.recommendations.map((rec) => {
                      const c = rec.candidate
                      if (!c) return null
                      const url = getScoutCandidateDetailUrl(c.id, {
                        performanceRequestId,
                        jobId: selectedJobId,
                        search: searchQuery,
                        mode: 'performance',
                      })
                      return (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                          className="scout-cand-caption rounded-md border border-[#cce5f0] bg-white px-2 py-1 text-left text-slate-700 hover:border-[#0077B6]"
                        >
                          {c.name || c.code || `CV #${c.id}`}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="candidate-scrollbar min-h-0 flex-1 overflow-y-auto px-2 py-2">
                {listLoading ? (
                  <div className="scout-cand-meta flex items-center justify-center gap-2 py-10 text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {ws.workspace.loadingList}
                  </div>
                ) : listForRender.length === 0 ? (
                  <div className="scout-cand-meta px-3 py-8 text-center text-slate-500">
                    {selectedJobId ? ws.workspace.emptyJobMatch : hasActiveFilters ? ws.workspace.emptyFilters : ws.workspace.emptyScout}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {listForRender.map((c) => (
                      <ScoutCandidateListItem
                        key={c.id}
                        candidate={c}
                        matchScore={selectedJobId ? scoreByCvId[String(c.id)] : null}
                        matchPendingLabel={selectedJobId ? undefined : ws.workspace.matchNoJd}
                        scoutCreditCost={scoutCreditCost}
                        listActionLabel={variant === 'performance' ? ws.onboarding.managed.listRowCta : undefined}
                        highlightQuery={highlightQuery}
                        onOpenDetail={openCandidateDetail}
                        hl={hl}
                        language={language}
                      />
                    ))}
                  </div>
                )}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-1 border-t border-slate-100 bg-slate-50/80 px-2 py-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="scout-cand-meta flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                    aria-label={ws.workspace.prevPage}
                  >
                    ‹
                  </button>
                  {listPageNumbers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={`scout-cand-meta flex h-7 min-w-[28px] items-center justify-center rounded-md px-1 font-semibold ${
                        page === p
                          ? 'bg-[#0077B6] text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="scout-cand-meta flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                    aria-label={ws.workspace.nextPage}
                  >
                    ›
                  </button>
                </div>
              )}
              </div>
            </div>

          </div>
            </div>
          </BusinessQuickActionsPageLayout>
        </div>
      </div>

      {sharedModals}
    </>
  )
}

export default Scout

export {
  ScoutUnlockOptionCard,
  ScoutUnlockCompareTable,
  ScoutCreditConfirmModal,
  ScoutPerformanceConfirmModal,
  ScoutPerformanceSuccessModal,
  ScoutAttachJobModal,
  ScoutActionModal,
  ScoutMatchBadge,
  ScoutAlternatePromoLine,
  getLocalizedScoutDisplayName as getScoutDisplayName,
}

export const SCOUT_DETAIL_ICON_SM = ICON_SM
export const SCOUT_DETAIL_ICON_MD = ICON_MD
