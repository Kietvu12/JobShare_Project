import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import deleteThreadIllustration from '../../assets/Gemini_Generated_Image_2cpmu42cpmu42cpm-Picsart-BackgroundRemover.png'
import { uiText } from '../../utils/uiText.js';

const BRAND = '#0077B6'

export default function DeleteJobBuilderThreadModal({
  open,
  threadTitle,
  linkedJobId,
  onClose,
  onConfirm,
  confirming = false,
}) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape' && !confirming) onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, confirming])

  if (!open) return null

  const title = (threadTitle || 'Phiên chat').trim()
  const hasJob = linkedJobId != null && linkedJobId !== ''

  return createPortal(
    <div
      className="fixed inset-0 z-[10050] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-job-thread-title"
    >
      <button
        type="button"
        aria-label={uiText('Đóng', 'Close', '閉じる')}
        className="absolute inset-0 bg-slate-900/45"
        onClick={() => !confirming && onClose?.()}
      />
      <div className="relative w-full max-w-[320px] rounded-2xl border border-slate-200 bg-white px-5 pb-5 pt-6 shadow-xl">
        <button
          type="button"
          onClick={() => !confirming && onClose?.()}
          disabled={confirming}
          className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          aria-label={uiText('Đóng hộp thoại', 'Close dialog', 'ダイアログを閉じる')}
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>

        <div className="flex flex-col items-center text-center">
          <img
            src={deleteThreadIllustration}
            alt=""
            className="mb-3 h-[72px] w-auto object-contain"
            draggable={false}
          />
          <h2
            id="delete-job-thread-title"
            className="biz-ui-section leading-snug text-slate-900"
          >
            {uiText('Bạn có chắc muốn xóa phiên chat này?', 'Are you sure you want to delete this chat session?', 'このチャットセッションを削除しますか？')}
          </h2>
          <p className="biz-ui-body mt-2 line-clamp-3 font-medium leading-relaxed text-slate-600">
            &ldquo;{title}&rdquo;
          </p>
          <p className="biz-ui-caption mt-2 leading-relaxed text-slate-500">
            {hasJob
              ? uiText('Phiên chat, bản nháp local và JD đã lưu trên hệ thống sẽ bị xóa. Không thể xóa JD đã có đơn ứng tuyển/tiến cử.', 'The chat session, local draft and the JD saved in the system will be deleted. A JD that already has applications/nominations cannot be deleted.', 'チャットセッション、ローカル下書き、システムに保存されたJDが削除されます。応募・推薦のあるJDは削除できません。')
              : uiText('Chat và bản nháp local sẽ bị xóa. Chưa có JD lưu trên hệ thống.', 'The chat and local draft will be deleted. There is no JD saved in the system yet.', 'チャットとローカル下書きが削除されます。システムに保存されたJDはまだありません。')}
          </p>

          <button
            type="button"
            disabled={confirming}
            onClick={() => onConfirm?.()}
            className="biz-ui-body mt-5 w-full rounded-full border-2 px-4 py-2 font-bold transition hover:bg-slate-50 disabled:opacity-60"
            style={{ borderColor: BRAND, color: BRAND }}
          >
            {confirming ? uiText('Đang xóa…', 'Deleting…', '削除中…') : uiText('Có, xóa phiên', 'Yes, delete session', 'はい、セッションを削除')}
          </button>
          <button
            type="button"
            disabled={confirming}
            onClick={() => onClose?.()}
            className="biz-ui-body mt-2.5 font-semibold disabled:opacity-50"
            style={{ color: BRAND }}
          >
            {uiText('Hủy', 'Cancel', 'キャンセル')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
