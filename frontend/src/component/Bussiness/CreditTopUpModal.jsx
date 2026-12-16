import React, { useEffect, useState } from 'react'
import { Loader2, X, QrCode, MessageSquare } from 'lucide-react'
import apiService from '../../services/api'
import { uiText } from '../../utils/uiText.js';

const bd = '1px solid #e2e8f0'
const cardStyle = { background: '#fff', border: bd, borderRadius: 8, padding: '8px 10px' }
const FS = {
  section: 'var(--biz-fs-section)',
  body: 'var(--biz-fs-body)',
  caption: 'var(--biz-fs-caption)',
  micro: 'var(--biz-fs-micro)',
}

const BANK_INFO = {
  bank: 'Vietcombank',
  account: '0123456789',
  holder: 'WORKSTATION JSC',
  branch: 'Chi nhánh Hà Nội',
}

export default function CreditTopUpModal({
  open,
  onClose,
  onSuccess,
  currentCredit,
  mode = 'create',
  requestId,
  initialValues,
  defaultTab = 'quick',
}) {
  const isEdit = mode === 'edit'
  const [tab, setTab] = useState(defaultTab)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [transferRef, setTransferRef] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [quickSubmitted, setQuickSubmitted] = useState(false)

  useEffect(() => {
    if (!open) {
      setAmount('')
      setNote('')
      setTransferRef('')
      setFormError('')
      setQuickSubmitted(false)
      setTab(isEdit ? 'ws' : defaultTab)
      return
    }
    if (isEdit && initialValues) {
      setAmount(String(initialValues.amount || ''))
      setNote(initialValues.note || '')
      setTab('ws')
      setFormError('')
    } else if (!isEdit) {
      setAmount('')
      setNote('')
      setTab(defaultTab)
      setFormError('')
      setQuickSubmitted(false)
    }
  }, [open, isEdit, initialValues, defaultTab])

  if (!open) return null

  const creditAmount = Math.trunc(Number(amount))

  const handleWsSubmit = async (e) => {
    e.preventDefault()
    if (!creditAmount || creditAmount <= 0) {
      setFormError(uiText('Vui lòng nhập số credit cần nạp (lớn hơn 0).', 'Please enter the number of credits to top up (greater than 0).', 'チャージするクレジット数を入力してください（0より大きい値）。'))
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const payload = {
        amount: creditAmount,
        note: note.trim() || undefined,
      }
      const res = isEdit
        ? await apiService.updateBusinessCreditRequest(requestId, payload)
        : await apiService.createBusinessCreditRequest(payload)
      if (res?.success) {
        onSuccess?.(res.data)
        onClose()
      } else {
        setFormError(res?.message || (isEdit ? uiText('Không thể cập nhật yêu cầu', 'Could not update the request', '依頼を更新できません') : uiText('Không thể gửi yêu cầu', 'Could not submit the request', '依頼を送信できません')))
      }
    } catch (err) {
      setFormError(err?.message || (isEdit ? uiText('Không thể cập nhật yêu cầu', 'Could not update the request', '依頼を更新できません') : uiText('Không thể gửi yêu cầu nạp credit', 'Could not submit the credit top-up request', 'クレジットチャージ依頼を送信できません')))
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickSubmit = async (e) => {
    e.preventDefault()
    if (!creditAmount || creditAmount <= 0) {
      setFormError(uiText('Vui lòng nhập số credit cần nạp.', 'Please enter the number of credits to top up.', 'チャージするクレジット数を入力してください。'))
      return
    }
    if (!transferRef.trim()) {
      setFormError(uiText('Vui lòng nhập mã tham chiếu chuyển khoản.', 'Please enter the bank transfer reference code.', '銀行振込の参照コードを入力してください。'))
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const res = await apiService.createBusinessCreditRequest({
        amount: creditAmount,
        note: `[Nạp nhanh QR] Mã CK: ${transferRef.trim()}${note.trim() ? ` · ${note.trim()}` : ''}`,
      })
      if (res?.success) {
        setQuickSubmitted(true)
        onSuccess?.(res.data)
      } else {
        setFormError(res?.message || uiText('Không thể ghi nhận yêu cầu nạp credit', 'Could not record the credit top-up request', 'クレジットチャージ依頼を記録できません'))
      }
    } catch (err) {
      setFormError(err?.message || uiText('Không thể ghi nhận yêu cầu nạp credit', 'Could not record the credit top-up request', 'クレジットチャージ依頼を記録できません'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(15,23,42,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{ ...cardStyle, width: '100%', maxWidth: 400, padding: '14px 16px', boxShadow: '0 20px 40px rgba(0,0,0,0.12)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: FS.section, fontWeight: 700, color: '#1e293b' }}>
              {isEdit ? uiText('Sửa yêu cầu nạp credit', 'Edit credit top-up request', 'クレジットチャージ依頼を編集') : uiText('Nạp Scout Trực Tiếp', 'Top up Direct Scout', 'ダイレクトスカウトをチャージ')}
            </div>
            <div style={{ fontSize: FS.caption, color: '#64748b', marginTop: 2 }}>
              {uiText('Credit hiện tại:', 'Current credit:', '現在のクレジット:')} <strong>{Number(currentCredit || 0).toLocaleString('vi-VN')}</strong>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 4 }}>
            <X style={{ width: 14, height: 14, color: '#64748b' }} />
          </button>
        </div>

        {!isEdit && (
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            <button
              type="button"
              onClick={() => setTab('quick')}
              style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                padding: '8px 10px', borderRadius: 8, fontSize: FS.body, fontWeight: 600, cursor: 'pointer',
                border: tab === 'quick' ? '1px solid #0077B6' : bd,
                background: tab === 'quick' ? '#e8f4fa' : '#fff',
                color: tab === 'quick' ? '#0077B6' : '#64748b',
              }}
            >
              <QrCode style={{ width: 12, height: 12 }} /> {uiText('Nạp nhanh (QR)', 'Instant top-up (QR)', '即時チャージ（QR）')}
            </button>
            <button
              type="button"
              onClick={() => setTab('ws')}
              style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                padding: '8px 10px', borderRadius: 8, fontSize: FS.body, fontWeight: 600, cursor: 'pointer',
                border: tab === 'ws' ? '1px solid #64748b' : bd,
                background: tab === 'ws' ? '#f1f5f9' : '#fff',
                color: tab === 'ws' ? '#334155' : '#64748b',
              }}
            >
              <MessageSquare style={{ width: 12, height: 12 }} /> {uiText('Yêu cầu WS', 'WS request', 'WSへの依頼')}
            </button>
          </div>
        )}

        {quickSubmitted ? (
          <div style={{ textAlign: 'center', padding: '16px 8px' }}>
            <div style={{ fontSize: FS.section, fontWeight: 700, color: '#059669', marginBottom: 6 }}>{uiText('Đã ghi nhận chuyển khoản', 'Transfer recorded', '振込を記録しました')}</div>
            <p style={{ fontSize: FS.body, color: '#64748b', lineHeight: 1.5, margin: 0 }}>
              Credit sẽ được cộng trong vòng <strong>{uiText('15–30 phút', '15–30 minutes', '15〜30分')}</strong> sau khi xác nhận giao dịch.
              {uiText('Bạn có thể tiếp tục unlock ứng viên ngay khi credit được cộng.', 'You can continue unlocking candidates as soon as the credit is added.', 'クレジットが加算され次第、候補者のアンロックを続けられます。')}
            </p>
            <button
              type="button"
              onClick={onClose}
              style={{ marginTop: 14, border: 'none', borderRadius: 6, padding: '8px 16px', fontSize: FS.body, fontWeight: 700, background: '#0077B6', color: '#fff', cursor: 'pointer' }}
            >
              {uiText('Đóng', 'Close', '閉じる')}
            </button>
          </div>
        ) : tab === 'quick' && !isEdit ? (
          <form onSubmit={handleQuickSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ borderRadius: 8, border: bd, padding: 10, background: '#f8fafc', textAlign: 'center' }}>
              <div style={{ width: 120, height: 120, margin: '0 auto', background: '#fff', border: bd, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <QrCode style={{ width: 48, height: 48, color: '#94a3b8' }} />
              </div>
              <div style={{ marginTop: 8, fontSize: FS.caption, color: '#475569', lineHeight: 1.5 }}>
                <div><strong>{BANK_INFO.bank}</strong> · {BANK_INFO.branch}</div>
                <div>STK: <strong>{BANK_INFO.account}</strong></div>
                <div>{BANK_INFO.holder}</div>
                <div style={{ marginTop: 4, color: '#0077B6' }}>{uiText('Nội dung: SCOUT [Mã DN] [Số credit]', 'Content: SCOUT [Business code] [Credits]', '内容: SCOUT [企業コード] [クレジット数]')}</div>
              </div>
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: FS.caption, fontWeight: 600, color: '#475569' }}>{uiText('Số credit cần nạp *', 'Credits to top up *', 'チャージするクレジット数 *')}</span>
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="VD: 500, 1000"
                style={{ border: bd, borderRadius: 6, padding: '8px 10px', fontSize: FS.body, outline: 'none' }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: FS.caption, fontWeight: 600, color: '#475569' }}>{uiText('Mã tham chiếu chuyển khoản *', 'Bank transfer reference code *', '銀行振込の参照コード *')}</span>
              <input
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
                placeholder={uiText('Nội dung CK hoặc mã giao dịch', 'Transfer note or transaction code', '振込内容または取引コード')}
                style={{ border: bd, borderRadius: 6, padding: '8px 10px', fontSize: FS.body, outline: 'none' }}
              />
            </label>
            <p style={{ fontSize: FS.micro, color: '#94a3b8', lineHeight: 1.5, margin: 0 }}>
              {uiText('Nạp nhanh — không cần chờ WS duyệt thủ công. Hệ thống tự đối soát và cộng credit.', 'Instant top-up — no need to wait for manual WS approval. The system reconciles automatically and adds the credits.', '即時チャージ — WSの手動承認を待つ必要はありません。システムが自動で照合しクレジットを加算します。')}
            </p>
            {formError && (
              <div style={{ fontSize: FS.caption, color: '#dc2626', background: '#fef2f2', borderRadius: 6, padding: '6px 8px' }}>{formError}</div>
            )}
            <button
              type="submit"
              disabled={submitting}
              style={{
                border: 'none', borderRadius: 6, padding: '10px 14px', fontSize: FS.body, fontWeight: 700,
                background: submitting ? '#94a3b8' : '#0077B6', color: '#fff', cursor: submitting ? 'not-allowed' : 'pointer',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              {submitting && <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} />}
              {uiText('Xác nhận đã chuyển khoản', 'Confirm transfer completed', '振込完了を確認')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleWsSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: FS.caption, fontWeight: 600, color: '#475569' }}>{uiText('Số credit cần nạp *', 'Credits to top up *', 'チャージするクレジット数 *')}</span>
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="VD: 500, 1000, 2000"
                style={{ border: bd, borderRadius: 6, padding: '8px 10px', fontSize: FS.body, outline: 'none' }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: FS.caption, fontWeight: 600, color: '#475569' }}>{uiText('Ghi chú (tuỳ chọn)', 'Note (optional)', 'メモ（任意）')}</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder={uiText('VD: Cần nạp gấp để unlock ứng viên Scout tuần này', 'E.g.: Urgent top-up needed to unlock Scout candidates this week', '例: 今週Scout候補者をアンロックするため至急チャージが必要')}
                style={{ border: bd, borderRadius: 6, padding: '8px 10px', fontSize: FS.body, outline: 'none', resize: 'vertical' }}
              />
            </label>
            <p style={{ fontSize: FS.micro, color: '#94a3b8', lineHeight: 1.5, margin: 0 }}>
              {isEdit
                ? uiText('Chỉ có thể sửa yêu cầu đang chờ WS duyệt.', 'Only requests pending WS approval can be edited.', 'WSの承認待ちの依頼のみ編集できます。')
                : uiText('Dành cho giao dịch lớn hoặc hợp đồng B2B. WS xác nhận và cộng credit qua chat.', 'For large transactions or B2B contracts. WS confirms and adds credit via chat.', '大口取引やB2B契約向け。WSが確認し、チャットでクレジットを加算します。')}
            </p>
            {formError && (
              <div style={{ fontSize: FS.caption, color: '#dc2626', background: '#fef2f2', borderRadius: 6, padding: '6px 8px' }}>{formError}</div>
            )}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="button" onClick={onClose} style={{ border: bd, borderRadius: 6, padding: '8px 12px', fontSize: FS.body, background: '#fff', cursor: 'pointer' }}>
                {uiText('Huỷ', 'Cancel', 'キャンセル')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  border: 'none', borderRadius: 6, padding: '8px 14px', fontSize: FS.body, fontWeight: 700,
                  background: submitting ? '#94a3b8' : '#64748b', color: '#fff', cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                }}
              >
                {submitting && <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} />}
                {isEdit ? uiText('Lưu thay đổi', 'Save changes', '変更を保存') : uiText('Gửi yêu cầu WS', 'Send request to WS', 'WSに依頼を送信')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
