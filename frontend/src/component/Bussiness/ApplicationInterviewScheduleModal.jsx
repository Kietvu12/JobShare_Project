import React, { useEffect, useState } from 'react'
import { Loader2, X } from 'lucide-react'
import {
  BUSINESS_HP_TEXT,
  BUSINESS_UI_FONT,
} from '../../utils/businessHomepageTypography.js'
import { uiText } from '../../utils/uiText.js';

export default function ApplicationInterviewScheduleModal({
  open,
  onClose,
  onSubmit,
  loading = false,
  candidateName = '',
}) {
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')

  useEffect(() => {
    if (!open) {
      setDate('')
      setTime('')
    }
  }, [open])

  if (!open) return null

  const handleSubmit = () => {
    if (!date || !time) return
    onSubmit?.({ date, time })
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4"
      style={{ fontFamily: BUSINESS_UI_FONT }}
      onClick={onClose}
    >
      <div
        className="business-app-ui relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-600"
          aria-label={uiText('Đóng', 'Close', '閉じる')}
        >
          <X className="h-4 w-4" />
        </button>

        <h3 className={`pr-8 font-bold text-slate-900 ${BUSINESS_HP_TEXT.section}`}>{uiText('Tạo lịch phỏng vấn', 'Create interview schedule', '面接スケジュールを作成')}</h3>
        {candidateName ? (
          <p className={`mt-1 text-slate-500 ${BUSINESS_HP_TEXT.caption}`}>{uiText('Ứng viên:', 'Candidate:', '候補者:')} {candidateName}</p>
        ) : null}
        <p className={`mt-2 leading-relaxed text-slate-600 ${BUSINESS_HP_TEXT.body}`}>
          Bắt buộc tạo lịch phỏng vấn để đánh giá hồ sơ là <span className="font-semibold text-emerald-700">{uiText('Đạt', 'Passed', '合格')}</span>.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className={`font-semibold text-slate-700 ${BUSINESS_HP_TEXT.caption}`}>{uiText('Ngày phỏng vấn *', 'Interview date *', '面接日 *')}</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#0077B6] ${BUSINESS_HP_TEXT.body}`}
            />
          </label>
          <label className="block">
            <span className={`font-semibold text-slate-700 ${BUSINESS_HP_TEXT.caption}`}>{uiText('Giờ phỏng vấn *', 'Interview time *', '面接時間 *')}</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#0077B6] ${BUSINESS_HP_TEXT.body}`}
            />
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className={`rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 ${BUSINESS_HP_TEXT.button}`}
          >
            {uiText('Hủy', 'Cancel', 'キャンセル')}
          </button>
          <button
            type="button"
            disabled={loading || !date || !time}
            onClick={handleSubmit}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-[#0077B6] px-3 py-2 text-white hover:bg-[#006399] disabled:cursor-not-allowed disabled:opacity-50 ${BUSINESS_HP_TEXT.buttonPrimary}`}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {loading ? uiText('Đang lưu...', 'Saving...', '保存中...') : uiText('Tạo lịch', 'Create schedule', 'スケジュールを作成')}
          </button>
        </div>
      </div>
    </div>
  )
}
