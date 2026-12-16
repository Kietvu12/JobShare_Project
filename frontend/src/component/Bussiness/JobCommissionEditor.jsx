import React, { useEffect, useMemo, useState } from 'react';
import { isPersistableJobValue } from '../../utils/jobCommissionUi';
import {
  DIRECT_REFERRAL_LABEL,
  SIMPLE_FEE_MODES,
  parseJobCommissionToSimple,
  syncSimpleCommissionState,
} from '../../utils/businessSimpleCommission';
import {
  formatFixedAmountWithCurrency,
  getJobCurrencyShortLabel,
} from '../../utils/jobSalaryCurrency';
import { uiText } from '../../utils/uiText.js';

const FEE_MODE_SELECT_OPTIONS = [
  { value: SIMPLE_FEE_MODES.PERCENT_ANNUAL, get label() { return uiText('% thu nhập năm', '% of annual income', '年収の%'); } },
  { value: SIMPLE_FEE_MODES.FIXED, get label() { return uiText('Số tiền cố định', 'Fixed amount', '固定金額'); } },
  { value: SIMPLE_FEE_MODES.MONTHLY_SALARY, get label() { return uiText('Tháng lương', 'Months of salary', '月給の月数'); } },
];

const inputClass =
  'biz-ui-body w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-[#0077B6] focus:ring-2 focus:ring-[#0077B6]/25';

const compactInputClass =
  'w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] sm:text-[11px] text-slate-900 outline-none focus:border-[#0077B6] focus:ring-2 focus:ring-[#0077B6]/25';

/**
 * Cài đặt phí giới thiệu nhân sự (tối giản) — doanh nghiệp / đưa job lên sàn CTV.
 */
export default function JobCommissionEditor({
  compact = false,
  jobCommissionType,
  onCommissionTypeChange,
  jobValues,
  onJobValuesChange,
  salaryCurrency = 'JPY',
  onSalaryCurrencyChange: _onSalaryCurrencyChange,
  commissionSeedJob = null,
}) {
  const seedKey = commissionSeedJob?.id ?? commissionSeedJob?.jobId ?? null;

  const initial = useMemo(
    () => parseJobCommissionToSimple(commissionSeedJob || { jobCommissionType, jobValues }),
    [seedKey, commissionSeedJob, jobCommissionType, jobValues],
  );

  const [feeMode, setFeeMode] = useState(initial.feeMode);
  const [amount, setAmount] = useState(initial.amount);

  useEffect(() => {
    if (!commissionSeedJob) return;
    const parsed = parseJobCommissionToSimple(commissionSeedJob);
    setFeeMode(parsed.feeMode);
    setAmount(parsed.amount);
    syncSimpleCommissionState(
      parsed.feeMode,
      parsed.amount,
      { viewOnCollaborator: parsed.viewOnCollaborator || '' },
      onCommissionTypeChange,
      onJobValuesChange,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedKey]);

  const applyPayload = (nextMode, nextAmount) => {
    syncSimpleCommissionState(
      nextMode,
      nextAmount,
      { viewOnCollaborator: '' },
      onCommissionTypeChange,
      onJobValuesChange,
    );
  };

  const handleModeChange = (mode) => {
    setFeeMode(mode);
    applyPayload(mode, amount);
  };

  const handleAmountChange = (value) => {
    setAmount(value);
    applyPayload(feeMode, value);
  };

  const valuePlaceholder = feeMode === SIMPLE_FEE_MODES.PERCENT_ANNUAL
    ? 'VD: 30'
    : feeMode === SIMPLE_FEE_MODES.MONTHLY_SALARY
      ? uiText('VD: 1 hoặc 1.5', 'E.g. 1 or 1.5', '例: 1 または 1.5')
      : 'VD: 500000';

  const valueHint = feeMode === SIMPLE_FEE_MODES.PERCENT_ANNUAL && amount
    ? uiText(`${amount}% thu nhập năm`, `${amount}% of annual income`, `年収の${amount}%`)
    : feeMode === SIMPLE_FEE_MODES.FIXED && amount
      ? formatFixedAmountWithCurrency(amount, salaryCurrency)
      : feeMode === SIMPLE_FEE_MODES.MONTHLY_SALARY && amount
        ? uiText(`≈ ${amount} tháng lương`, `≈ ${amount} months' salary`, `≈ 月給${amount}か月分`)
        : null;

  return (
    <div className={`w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 ${compact ? 'p-2.5 sm:p-3 space-y-2' : 'p-3 sm:p-4 space-y-3'}`}>
      <div className="min-w-0">
        <div className={compact ? 'text-[11px] font-bold text-slate-800 sm:text-xs' : 'biz-ui-section text-slate-800'}>
          {uiText('Phí giới thiệu nhân sự', 'Staffing referral fee', '人材紹介手数料')}
        </div>
        <p className={compact ? 'mt-0.5 text-[10px] leading-snug text-slate-500 sm:text-[11px]' : 'biz-ui-caption mt-0.5 leading-snug text-slate-500'}>
          {DIRECT_REFERRAL_LABEL}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 w-full min-w-0">
        <div className="min-w-0">
          <label className={compact ? 'mb-1 block text-[10px] font-semibold text-slate-700 sm:text-[11px]' : 'biz-ui-body mb-1.5 block font-semibold text-slate-700'}>
            {uiText('Giá trị phí', 'Fee value', '手数料の値')} <span className="text-red-500">*</span>
          </label>
          <input
            type={feeMode === SIMPLE_FEE_MODES.MONTHLY_SALARY ? 'text' : 'number'}
            step={feeMode === SIMPLE_FEE_MODES.PERCENT_ANNUAL ? '0.01' : feeMode === SIMPLE_FEE_MODES.FIXED ? '1' : '0.1'}
            min="0"
            max={feeMode === SIMPLE_FEE_MODES.PERCENT_ANNUAL ? '100' : undefined}
            value={amount}
            onChange={(e) => {
              const v = e.target.value;
              if (feeMode === SIMPLE_FEE_MODES.PERCENT_ANNUAL && v && parseFloat(v) > 100) {
                return;
              }
              handleAmountChange(v);
            }}
            placeholder={valuePlaceholder}
            className={compact ? compactInputClass : inputClass}
          />
          {feeMode === SIMPLE_FEE_MODES.FIXED ? (
            <p className={compact ? 'mt-1 text-[9px] text-slate-400 sm:text-[10px]' : 'biz-ui-caption mt-1 text-slate-400'}>
              {uiText('Đơn vị:', 'Unit:', '単位:')} {getJobCurrencyShortLabel(salaryCurrency)} (theo JD)
            </p>
          ) : null}
          {valueHint ? (
            <p className={compact ? 'mt-1 text-[9px] text-slate-500 sm:text-[10px]' : 'biz-ui-caption mt-1 text-slate-500'}>{valueHint}</p>
          ) : null}
        </div>

        <div className="min-w-0">
          <label className={compact ? 'mb-1 block text-[10px] font-semibold text-slate-700 sm:text-[11px]' : 'biz-ui-body mb-1.5 block font-semibold text-slate-700'}>
            {uiText('Kiểu phí', 'Fee type', '手数料タイプ')} <span className="text-red-500">*</span>
          </label>
          <select
            value={feeMode}
            onChange={(e) => handleModeChange(e.target.value)}
            className={compact ? compactInputClass : inputClass}
          >
            {FEE_MODE_SELECT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {!jobValues.some(isPersistableJobValue) && (
        <p className={compact ? 'text-[9px] text-amber-600 sm:text-[10px]' : 'biz-ui-caption text-amber-600'}>
          {uiText('Nhập mức phí để tiếp tục.', 'Enter the fee amount to continue.', '続行するには手数料を入力してください。')}
        </p>
      )}
    </div>
  );
}

export function validateCommissionForMarketplace(jobCommissionType, jobValues) {
  if (!jobCommissionType) return uiText('Chọn cách tính phí giới thiệu nhân sự', 'Select how the referral fee is calculated', '人材紹介手数料の計算方法を選択してください');
  const persistable = (jobValues || []).filter(isPersistableJobValue);
  if (!persistable.length) return uiText('Nhập mức phí giới thiệu nhân sự', 'Enter the referral fee amount', '人材紹介手数料の金額を入力してください');
  for (const jv of persistable) {
    if (jv.value != null && String(jv.value).trim() !== '') {
      const isMonthly = Number(jv.typeId) === 7 && Number(jv.valueId) === 34;
      if (isMonthly) continue;
      const n = parseFloat(String(jv.value).replace(',', '.'));
      if (Number.isFinite(n) && n < 0) return uiText('Mức phí phải ≥ 0', 'Fee must be ≥ 0', '手数料は0以上である必要があります');
      if (jobCommissionType === 'percent' && Number.isFinite(n) && n > 100) {
        return uiText('Phần trăm không được vượt quá 100%', 'Percentage cannot exceed 100%', 'パーセンテージは100%を超えられません');
      }
    }
  }
  return null;
}
