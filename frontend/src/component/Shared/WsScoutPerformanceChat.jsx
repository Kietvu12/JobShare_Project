import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Send, Search, ExternalLink, Users, Loader2, X, Plus } from 'lucide-react'
import apiService from '../../services/api'
import AdminWsScoutCandidatePickerModal from '../Admin/AdminWsScoutCandidatePickerModal'
import {
  SCOUT_APPROACH_STATUS_OPTIONS,
  getScoutDisplayName,
  getScoutPipelineMeta,
} from '../../utils/scoutCandidateDisplay'
import { parseServiceRequestNote } from '../../utils/serviceRequestNoteDisplay'
import { wsChatTheme } from '../../utils/wsChatTheme'
import { getBusinessUnlockedCandidateDetailUrl } from '../../utils/businessUnlockedCandidateDetailUrl'
import { getScoutCandidateDetailUrl } from '../../utils/scoutCandidateDetailUrl'
import { useLanguage } from '../../context/LanguageContext'
import {
  getMessagesCopy,
  getCreditRequestStatusStyle,
  formatCreditPanelNumber,
  getWsChatLocale,
} from '../../i18n/businessApp/messages.js'
import { uiText } from '../../utils/uiText.js';

const ICON_SM = { width: 10, height: 10 }
const bd = '1px solid #e2e8f0'

function formatTime(value, locale = 'vi-VN') {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}

function formatListTime(value, locale = 'vi-VN') {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return formatTime(value, locale)
  return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
}

const WsLogo = ({ size = 28 }) => (
  <div style={{
    width: size, height: size, borderRadius: '50%', background: 'linear-gradient(135deg, #38bdf8, #0077B6)',
    color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: size * 0.32, fontWeight: 700, flexShrink: 0,
  }}>WS</div>
)

function CvAttachmentCard({ cv, mode, onOpen, kind = 'recommendation', wsCopy = null }) {
  const th = wsChatTheme(mode)
  const code = cv.code || (cv.cvId ? `CV #${cv.cvId}` : (wsCopy?.cvProfile || uiText('Hồ sơ', 'Profile', 'プロフィール')))
  const name = cv.name || null
  const sub = [
    name,
    cv.desiredPosition,
    cv.jobCategory?.name,
  ].filter(Boolean).join(' · ')
  const footer = mode === 'admin'
    ? (kind === 'request' ? (wsCopy?.cvClickDetail || uiText('Bấm để xem chi tiết hồ sơ →', 'Click to view profile details →', 'クリックしてプロフィール詳細を見る →')) : uiText('Đã gửi vào danh sách Scout DN', 'Added to the business Scout list', '企業のScoutリストに追加しました'))
    : (wsCopy?.cvClickDetail || uiText('Bấm để xem chi tiết hồ sơ →', 'Click to view profile details →', 'クリックしてプロフィール詳細を見る →'))
  const canOpen = !!onOpen && !!cv.cvId
  return (
    <button
      type="button"
      onClick={() => (canOpen ? onOpen?.(cv.cvId, { kind }) : undefined)}
      style={{
        width: '100%', textAlign: 'left', background: '#f8fafc', border: bd, borderRadius: 8,
        padding: th.pad.attach, cursor: canOpen ? 'pointer' : 'default',
      }}
    >
      <div style={{ fontSize: th.fs.body, fontWeight: 700, color: '#1e293b' }}>{code}</div>
      {sub && <div style={{ fontSize: th.fs.caption, color: '#64748b', marginTop: 2 }}>{sub}</div>}
      {canOpen ? (
        <div style={{ fontSize: th.fs.micro, color: '#0077B6', marginTop: 4, display: 'flex', alignItems: 'center', gap: 3 }}>
          <ExternalLink width={9} height={9} />
          {footer}
        </div>
      ) : null}
    </button>
  )
}

function JobAttachmentCard({ jobId, jobTitle, jobCode, mode, onOpen, wsCopy = null }) {
  const th = wsChatTheme(mode)
  if (!jobId) return null
  const title = jobTitle || `JD #${jobId}`
  const canOpen = !!onOpen
  return (
    <button
      type="button"
      onClick={() => (canOpen ? onOpen?.(jobId) : undefined)}
      style={{
        width: '100%', textAlign: 'left', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8,
        padding: th.pad.attach, cursor: canOpen ? 'pointer' : 'default',
      }}
    >
      <div style={{ fontSize: th.fs.caption, fontWeight: 600, color: '#64748b', marginBottom: 2 }}>{wsCopy?.jdHearing || 'JD hearing'}</div>
      <div style={{ fontSize: th.fs.body, fontWeight: 700, color: '#1e40af' }}>
        {title}{jobCode ? ` · ${jobCode}` : ''}
      </div>
      {canOpen ? (
        <div style={{ fontSize: th.fs.micro, color: '#0077B6', marginTop: 4, display: 'flex', alignItems: 'center', gap: 3 }}>
          <ExternalLink width={9} height={9} />
          {wsCopy?.jobClickDetail || uiText('Bấm để xem chi tiết JD →', 'Click to view JD details →', 'クリックしてJD詳細を見る →')}
        </div>
      ) : null}
    </button>
  )
}

function getRequestedCvFromMessage(message) {
  const attachment = (message.cvAttachments || [])[0]
  if (attachment?.cvId) return attachment
  const payload = message.requestPayload || {}
  if (!payload.cvId) return null
  return {
    cvId: payload.cvId,
    code: payload.cvCode || null,
    name: payload.cvName || null,
    desiredPosition: payload.desiredPosition || null,
    jobCategory: payload.jobCategory || null,
    collaboratorName: payload.collaboratorName || null,
  }
}

const PAYMENT_METHOD_LABELS = {
  get bank_transfer() { return uiText('Chuyển khoản ngân hàng', 'Bank transfer', '銀行振込'); },
  get other() { return uiText('Khác / Liên hệ WS', 'Other / Contact WS', 'その他 / WSへ連絡'); },
}

const CREDIT_STATUS_STYLES = {
  pending: { get label() { return uiText('Chờ WS duyệt', 'Awaiting WS approval', 'WS承認待ち'); }, color: '#2563eb', bg: '#dbeafe' },
  approved: { get label() { return uiText('Đã duyệt', 'Approved', '承認済み'); }, color: '#16a34a', bg: '#dcfce7' },
  rejected: { get label() { return uiText('Từ chối', 'Rejected', '却下'); }, color: '#dc2626', bg: '#fee2e2' },
  cancelled: { get label() { return uiText('Đã hủy', 'Cancelled', 'キャンセル済み'); }, color: '#64748b', bg: '#f1f5f9' },
}

const SERVICE_REQUEST_STATUS_STYLES = {
  pending: { get label() { return uiText('Chờ WS', 'Awaiting WS', 'WS対応待ち'); }, color: '#2563eb', bg: '#dbeafe' },
  approved: { get label() { return uiText('Hoàn thành', 'Completed', '完了'); }, color: '#16a34a', bg: '#dcfce7' },
  done: { get label() { return uiText('Hoàn thành', 'Completed', '完了'); }, color: '#16a34a', bg: '#dcfce7' },
  rejected: { get label() { return uiText('Từ chối', 'Rejected', '却下'); }, color: '#dc2626', bg: '#fee2e2' },
  cancelled: { get label() { return uiText('Đã hủy', 'Cancelled', 'キャンセル済み'); }, color: '#64748b', bg: '#f1f5f9' },
}

function StructuredServiceNoteBody({ note, mode = 'admin' }) {
  const th = wsChatTheme(mode)
  const { sectionTitle, fields, freeText } = parseServiceRequestNote(note)
  if (!sectionTitle && !fields.length && !freeText) return null

  return (
    <div style={{
      marginTop: 8, padding: th.pad.structured, background: '#f8fafc', borderRadius: 8,
      border: '1px solid #e2e8f0',
    }}>
      {sectionTitle ? (
        <div style={{
          fontSize: th.fs.caption, fontWeight: 700, color: '#0077B6', marginBottom: 6,
          paddingBottom: 5, borderBottom: '1px solid #e2e8f0',
        }}>
          {sectionTitle}
        </div>
      ) : null}
      {fields.map((field) => (
        <div key={`${field.label}-${field.value}`} style={{ marginBottom: 5 }}>
          {field.label ? (
            <div style={{ fontSize: th.fs.micro, fontWeight: 600, color: '#64748b', marginBottom: 1 }}>{field.label}</div>
          ) : null}
          <div style={{
            fontSize: th.fs.caption, color: '#1e293b', lineHeight: 1.55, whiteSpace: field.multiline ? 'pre-wrap' : 'normal',
          }}>
            {field.value || '—'}
          </div>
        </div>
      ))}
      {freeText ? (
        <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.55, whiteSpace: 'pre-wrap', marginTop: fields.length ? 4 : 0 }}>
          {freeText}
        </div>
      ) : null}
    </div>
  )
}

function ServiceRequestEventCard({ message, mode = 'admin', language = 'vi' }) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const wsCopy = mode === 'business' ? getMessagesCopy(language).wsChat : null
  const title = payload.serviceTitle || wsCopy?.serviceRequestDefault || uiText('Yêu cầu dịch vụ', 'Service request', 'サービスリクエスト')
  const status = payload.status || 'pending'
  const statusStyle = SERVICE_REQUEST_STATUS_STYLES[status] || SERVICE_REQUEST_STATUS_STYLES.pending

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#fff', border: '1.5px solid #bae6fd',
      borderRadius: 10, padding: th.pad.card, boxShadow: '0 2px 8px rgba(0,119,182,0.1)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
        <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#0077B6' }}>{uiText('Yêu cầu dịch vụ', 'Service request', 'サービス依頼')}</div>
        <span style={{
          fontSize: th.fs.micro, fontWeight: 600, padding: '2px 6px', borderRadius: 99,
          color: statusStyle.color, background: statusStyle.bg,
        }}>
          {statusStyle.label}
        </span>
      </div>
      <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.65 }}>
        {payload.requestCode ? <div style={{ marginBottom: 4 }}><strong>{uiText('Mã yêu cầu:', 'Request code:', '依頼コード:')}</strong> {payload.requestCode}</div> : null}
        <div><strong>{uiText('Dịch vụ:', 'Service:', 'サービス:')}</strong> {title}</div>
      </div>
      {payload.note ? <StructuredServiceNoteBody note={payload.note} mode={mode} /> : null}
    </div>
  )
}

function SaiyoBrandingRequestEventCard({ message, mode = 'admin', language = 'vi' }) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const wsCopy = mode === 'business' ? getMessagesCopy(language).wsChat : null
  const title = payload.serviceTitle || uiText('Dịch vụ Saiyo Branding', 'Saiyo Branding service', 'Saiyo Brandingサービス')

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#fff', border: '1.5px solid #ddd6fe',
      borderRadius: 10, padding: th.pad.card, boxShadow: '0 2px 8px rgba(139,92,246,0.12)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
        <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#5b21b6' }}>{wsCopy?.brandingTitle || uiText('Yêu cầu Saiyo Branding', 'Saiyo Branding request', 'Saiyo Branding依頼')}</div>
        <span style={{ fontSize: th.fs.micro, fontWeight: 600, padding: '2px 6px', borderRadius: 99, color: '#7c3aed', background: '#ede9fe' }}>
          {uiText('Chờ WS', 'Waiting for WS', 'WS待ち')}
        </span>
      </div>
      <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.65 }}>
        <div><strong>{uiText('Dịch vụ:', 'Service:', 'サービス:')}</strong> {title}</div>
      </div>
      {payload.note ? <StructuredServiceNoteBody note={payload.note} mode={mode} /> : null}
    </div>
  )
}

function CreditRequestEventCard({
  message,
  mode,
  onApprove,
  onReject,
  actionRequestId,
  language = 'vi',
}) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const status = payload.status || 'pending'
  const msgCopy = getMessagesCopy(language)
  const wsCopy = mode === 'business' ? msgCopy.wsChat : null
  const cp = msgCopy.creditPanel
  const statusStyle = mode === 'business'
    ? getCreditRequestStatusStyle(status, language)
    : (CREDIT_STATUS_STYLES[status] || CREDIT_STATUS_STYLES.pending)
  const isPending = status === 'pending'
  const [rejectNote, setRejectNote] = useState('')
  const [showReject, setShowReject] = useState(false)
  const paymentLabels = wsCopy?.paymentMethod || PAYMENT_METHOD_LABELS

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#fff', border: '1.5px solid #fde68a',
      borderRadius: 10, padding: th.pad.card, boxShadow: '0 2px 8px rgba(234,179,8,0.12)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#92400e' }}>{wsCopy?.creditRequestTitle || uiText('Yêu cầu nạp credit', 'Credit top-up request', 'クレジットチャージ依頼')}</div>
        <span style={{ fontSize: th.fs.micro, fontWeight: 600, padding: '2px 6px', borderRadius: 99, color: statusStyle.color, background: statusStyle.bg }}>
          {statusStyle.label}
        </span>
      </div>

      <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.65, marginBottom: 8 }}>
        <div><strong>{cp.labelCode}</strong> {payload.requestCode || `#${payload.requestId}`}</div>
        <div><strong>{cp.labelCredits}</strong> {formatCreditPanelNumber(payload.amount, language)}</div>
        <div><strong>{wsCopy?.labelPayment || uiText('Thanh toán:', 'Payment:', '支払い:')}</strong> {paymentLabels[payload.paymentMethod] || payload.paymentMethod || '—'}</div>
        {payload.note && <div><strong>{wsCopy?.noteCompany || uiText('Ghi chú DN:', 'Business note:', '企業メモ:')}</strong> {payload.note}</div>}
        {payload.adminNote && <div><strong>{cp.labelAdminNote}</strong> {payload.adminNote}</div>}
      </div>

      {mode === 'admin' && isPending && onApprove && onReject && (
        <div style={{ borderTop: '1px solid #fef3c7', paddingTop: 8 }}>
          {!showReject ? (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                disabled={actionRequestId === payload.requestId}
                onClick={() => onApprove(payload.requestId)}
                style={{
                  flex: 1, border: 'none', borderRadius: 6, padding: '6px 8px', fontSize: 8, fontWeight: 700,
                  background: actionRequestId === payload.requestId ? '#bbf7d0' : '#16a34a', color: '#fff', cursor: 'pointer',
                }}
              >
                {actionRequestId === payload.requestId ? uiText('Đang duyệt...', 'Approving...', '承認中...') : uiText('Duyệt', 'Approve', '承認')}
              </button>
              <button
                type="button"
                disabled={actionRequestId === payload.requestId}
                onClick={() => setShowReject(true)}
                style={{
                  flex: 1, border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, fontWeight: 600,
                  background: '#fff', color: '#dc2626', cursor: 'pointer',
                }}
              >
                {uiText('Từ chối', 'Reject', '却下')}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <textarea
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                rows={2}
                placeholder={uiText('Lý do từ chối (tuỳ chọn)...', 'Reason for rejection (optional)...', '却下理由（任意）...')}
                style={{ border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, resize: 'none', outline: 'none' }}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => { setShowReject(false); setRejectNote('') }}
                  style={{ flex: 1, border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, background: '#fff', cursor: 'pointer' }}
                >
                  {uiText('Huỷ', 'Cancel', 'キャンセル')}
                </button>
                <button
                  type="button"
                  disabled={actionRequestId === payload.requestId}
                  onClick={() => onReject(payload.requestId, rejectNote)}
                  style={{
                    flex: 1, border: 'none', borderRadius: 6, padding: '6px 8px', fontSize: 8, fontWeight: 700,
                    background: '#dc2626', color: '#fff', cursor: 'pointer',
                  }}
                >
                  {uiText('Xác nhận từ chối', 'Confirm rejection', '却下を確定')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'business' && isPending && (
        <div style={{ fontSize: th.fs.caption, color: '#92400e', background: '#fffbeb', borderRadius: 6, padding: th.pad.cardSm }}>
          {wsCopy?.creditPendingHint || uiText('WS sẽ xem xét và phản hồi trong cuộc trò chuyện này.', 'WS will review and reply in this conversation.', 'WSが確認し、このチャットで返信します。')}
        </div>
      )}
    </div>
  )
}

function CreditDecisionEventCard({ message, mode = 'admin', language = 'vi' }) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const accepted = payload.decision === 'accepted' || payload.status === 'approved'
  const wsCopy = mode === 'business' ? getMessagesCopy(language).wsChat : null
  return (
    <div style={{
      width: '100%', maxWidth: 320, background: accepted ? '#ecfdf5' : '#fef2f2',
      border: `1.5px solid ${accepted ? '#bbf7d0' : '#fecaca'}`,
      borderRadius: 10, padding: th.pad.card,
    }}>
      <div style={{ fontSize: th.fs.section, fontWeight: 700, color: accepted ? '#166534' : '#991b1b', marginBottom: 4 }}>
        {accepted
          ? (wsCopy?.creditApproved || uiText('WS đã duyệt yêu cầu nạp credit', 'WS approved the credit top-up request', 'WSがクレジットチャージ依頼を承認しました'))
          : (wsCopy?.creditRejected || uiText('WS đã từ chối yêu cầu nạp credit', 'WS rejected the credit top-up request', 'WSがクレジットチャージ依頼を却下しました'))}
      </div>
      {message.content && (
        <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.55 }}>{message.content}</div>
      )}
    </div>
  )
}

function formatListingReferralFee(payload) {
  if (!payload) return '—'
  const type = payload.referralFeeType
  const value = Number(payload.referralFeeValue || 0)
  if (type === 'percent') return uiText(`${value}% thu nhập năm đầu`, `${value}% of first-year income`, `初年度年収の${value}%`)
  if (type === 'fixed') return uiText(`${value.toLocaleString('vi-VN')} (cố định)`, `${value.toLocaleString('vi-VN')} (fixed)`, `${value.toLocaleString('vi-VN')}（固定）`)
  if (type === 'monthly') return uiText(`${value} tháng lương`, `${value} month(s) of salary`, `月給${value}か月分`)
  return value ? String(value) : '—'
}

function ListingRequestEventCard({
  message,
  mode,
  onApprove,
  onReject,
  actionListingId,
}) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const status = payload.status || 'pending'
  const statusStyle = CREDIT_STATUS_STYLES[status] || CREDIT_STATUS_STYLES.pending
  const isPending = status === 'pending'
  const listingId = payload.listingId
  const [platformFeePercent, setPlatformFeePercent] = useState(
    () => String(payload.platformFeePercent ?? 20),
  )
  const [adminNote, setAdminNote] = useState('')
  const [rejectNote, setRejectNote] = useState('')
  const [showReject, setShowReject] = useState(false)

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#fff', border: '1.5px solid #bae6fd',
      borderRadius: 10, padding: th.pad.card, boxShadow: '0 2px 8px rgba(0,119,182,0.12)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#0077B6' }}>{uiText('Đăng job lên Sàn CTV', 'Post job to CTV marketplace', '求人をCTVマーケットに掲載')}</div>
        <span style={{ fontSize: th.fs.micro, fontWeight: 600, padding: '2px 6px', borderRadius: 99, color: statusStyle.color, background: statusStyle.bg }}>
          {statusStyle.label}
        </span>
      </div>

      <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.65, marginBottom: 8 }}>
        <div><strong>Job:</strong> {payload.jobTitle || '—'}{payload.jobCode ? ` (${payload.jobCode})` : ''}</div>
        <div><strong>{uiText('Phí CTV:', 'CTV fee:', 'CTV手数料:')}</strong> {formatListingReferralFee(payload)}</div>
        {payload.platformFeePercent != null && status !== 'pending' && (
          <div><strong>{uiText('Phí dịch vụ WS:', 'WS service fee:', 'WSサービス手数料:')}</strong> {Number(payload.platformFeePercent)}%</div>
        )}
        {payload.adminNote && <div><strong>{uiText('Phản hồi WS:', 'WS response:', 'WSの返信:')}</strong> {payload.adminNote}</div>}
      </div>

      {mode === 'admin' && isPending && onApprove && onReject && (
        <div style={{ borderTop: '1px solid #e0f2fe', paddingTop: 8 }}>
          {!showReject ? (
            <>
              <label style={{ display: 'block', fontSize: 8, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                {uiText('Phí sử dụng dịch vụ (%)', 'Service usage fee (%)', 'サービス利用手数料（%）')}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={platformFeePercent}
                onChange={(e) => setPlatformFeePercent(e.target.value)}
                style={{ width: '100%', border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, marginBottom: 6, outline: 'none' }}
              />
              <input
                type="text"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder={uiText('Ghi chú cho DN (tuỳ chọn)...', 'Note for the business (optional)...', '企業へのメモ（任意）...')}
                style={{ width: '100%', border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, marginBottom: 8, outline: 'none' }}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  disabled={actionListingId === listingId}
                  onClick={() => onApprove(listingId, platformFeePercent, adminNote)}
                  style={{
                    flex: 1, border: 'none', borderRadius: 6, padding: '6px 8px', fontSize: 8, fontWeight: 700,
                    background: actionListingId === listingId ? '#7dd3fc' : '#0077B6', color: '#fff', cursor: 'pointer',
                  }}
                >
                  {actionListingId === listingId ? uiText('Đang duyệt...', 'Approving...', '承認中...') : uiText('Duyệt & publish', 'Approve & publish', '承認して公開')}
                </button>
                <button
                  type="button"
                  disabled={actionListingId === listingId}
                  onClick={() => setShowReject(true)}
                  style={{
                    flex: 1, border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, fontWeight: 600,
                    background: '#fff', color: '#dc2626', cursor: 'pointer',
                  }}
                >
                  {uiText('Từ chối', 'Reject', '却下')}
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <textarea
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                rows={2}
                placeholder={uiText('Lý do từ chối (tuỳ chọn)...', 'Reason for rejection (optional)...', '却下理由（任意）...')}
                style={{ border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, resize: 'none', outline: 'none' }}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => { setShowReject(false); setRejectNote('') }}
                  style={{ flex: 1, border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, background: '#fff', cursor: 'pointer' }}
                >
                  {uiText('Huỷ', 'Cancel', 'キャンセル')}
                </button>
                <button
                  type="button"
                  disabled={actionListingId === listingId}
                  onClick={() => onReject(listingId, rejectNote)}
                  style={{
                    flex: 1, border: 'none', borderRadius: 6, padding: '6px 8px', fontSize: 8, fontWeight: 700,
                    background: '#dc2626', color: '#fff', cursor: 'pointer',
                  }}
                >
                  {uiText('Xác nhận từ chối', 'Confirm rejection', '却下を確定')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'business' && isPending && (
        <div style={{ fontSize: th.fs.caption, color: '#0369a1', background: '#f0f9ff', borderRadius: 6, padding: th.pad.cardSm }}>
          {uiText('WS sẽ xem xét, thiết lập phí dịch vụ và phản hồi trong cuộc trò chuyện này.', 'WS will review, set the service fee and reply in this conversation.', 'WSが確認し、サービス手数料を設定して、このチャットで返信します。')}
        </div>
      )}
    </div>
  )
}

function ListingDecisionEventCard({ message, mode = 'admin' }) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const accepted = payload.decision === 'accepted' || payload.status === 'approved'
  return (
    <div style={{
      width: '100%', maxWidth: 320, background: accepted ? '#ecfdf5' : '#fef2f2',
      border: `1.5px solid ${accepted ? '#bbf7d0' : '#fecaca'}`,
      borderRadius: 10, padding: th.pad.card,
    }}>
      <div style={{ fontSize: th.fs.section, fontWeight: 700, color: accepted ? '#166534' : '#991b1b', marginBottom: 4 }}>
        {accepted ? uiText('WS đã duyệt đăng Sàn CTV', 'WS approved posting to the CTV marketplace', 'WSがCTVマーケットへの掲載を承認しました') : uiText('WS đã từ chối đăng Sàn CTV', 'WS rejected posting to the CTV marketplace', 'WSがCTVマーケットへの掲載を却下しました')}
      </div>
      {message.content && (
        <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.55 }}>{message.content}</div>
      )}
    </div>
  )
}

const REFERRAL_PAYMENT_STATUS_STYLES = {
  pending_amount: { get label() { return uiText('Chờ nhập số tiền', 'Awaiting amount', '金額入力待ち'); }, color: '#1d4ed8', bg: '#dbeafe' },
  submitted: { get label() { return uiText('Đã gửi yêu cầu TT', 'Payment request sent', '支払い依頼送信済み'); }, color: '#166534', bg: '#dcfce7' },
  unpaid: { get label() { return uiText('Chưa thanh toán', 'Unpaid', '未払い'); }, color: '#dc2626', bg: '#fee2e2' },
  processing: { get label() { return uiText('Đang xác nhận', 'Confirming', '確認中'); }, color: '#ea580c', bg: '#ffedd5' },
  paid: { get label() { return uiText('Đã thanh toán', 'Paid', '支払い済み'); }, color: '#166534', bg: '#dcfce7' },
}

function ReferralPaymentDraftEventCard({
  message,
  mode,
  onSubmit,
  actionJobApplicationId,
}) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const status = payload.status || 'pending_amount'
  const statusStyle = REFERRAL_PAYMENT_STATUS_STYLES[status] || REFERRAL_PAYMENT_STATUS_STYLES.pending_amount
  const isPending = status === 'pending_amount'
  const [amount, setAmount] = useState('')
  const jobApplicationId = payload.jobApplicationId

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#fff', border: '1.5px solid #bfdbfe',
      borderRadius: 10, padding: th.pad.card, boxShadow: '0 2px 8px rgba(37,99,235,0.12)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#1d4ed8' }}>{uiText('Yêu cầu thanh toán phí giới thiệu', 'Referral fee payment request', '紹介手数料の支払い依頼')}</div>
        <span style={{ fontSize: th.fs.micro, fontWeight: 600, padding: '2px 6px', borderRadius: 99, color: statusStyle.color, background: statusStyle.bg }}>
          {statusStyle.label}
        </span>
      </div>

      <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.65, marginBottom: 8 }}>
        <div><strong>{uiText('Doanh nghiệp:', 'Business:', '企業:')}</strong> {payload.businessName || '—'}</div>
        <div><strong>{uiText('Ứng viên:', 'Candidate:', '候補者:')}</strong> {payload.candidateName || '—'}</div>
        <div><strong>{uiText('Đơn tiến cử:', 'Nomination:', '推薦:')}</strong> {payload.jobCode || `#${jobApplicationId || '—'}`}</div>
        {!isPending && payload.amount != null && (
          <div><strong>{uiText('Số tiền:', 'Amount:', '金額:')}</strong> {Number(payload.amount).toLocaleString('vi-VN')} VNĐ</div>
        )}
        {!isPending && payload.invoiceCode && (
          <div><strong>{uiText('Mã hóa đơn:', 'Invoice code:', '請求書コード:')}</strong> {payload.invoiceCode}</div>
        )}
      </div>

      {mode === 'admin' && isPending && onSubmit && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit(jobApplicationId, amount)
          }}
          style={{ borderTop: '1px solid #dbeafe', paddingTop: 8 }}
        >
          <label style={{ display: 'block', fontSize: 8, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
            {uiText('Số tiền thanh toán (VNĐ)', 'Payment amount (VND)', '支払金額（VND）')}
          </label>
          <input
            type="number"
            min={1}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="5000000"
            style={{ width: '100%', border: bd, borderRadius: 6, padding: '6px 8px', fontSize: 8, marginBottom: 8, outline: 'none' }}
          />
          <button
            type="submit"
            disabled={actionJobApplicationId === jobApplicationId}
            style={{
              width: '100%', border: 'none', borderRadius: 6, padding: '7px 8px', fontSize: 8, fontWeight: 700,
              background: actionJobApplicationId === jobApplicationId ? '#93c5fd' : '#2563eb', color: '#fff', cursor: 'pointer',
            }}
          >
            {actionJobApplicationId === jobApplicationId ? uiText('Đang gửi...', 'Sending...', '送信中...') : uiText('Gửi yêu cầu TT cho DN', 'Send payment request to business', '企業に支払い依頼を送信')}
          </button>
        </form>
      )}
    </div>
  )
}

function ReferralPaymentInvoiceEventCard({ message, mode }) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const status = payload.status || 'unpaid'
  const statusStyle = REFERRAL_PAYMENT_STATUS_STYLES[status] || REFERRAL_PAYMENT_STATUS_STYLES.unpaid
  const billingPath = payload.invoiceId
    ? `/business/billing?invoiceId=${payload.invoiceId}`
    : '/business/billing'

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#fff', border: '1.5px solid #bfdbfe',
      borderRadius: 10, padding: th.pad.card, boxShadow: '0 2px 8px rgba(37,99,235,0.12)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#1d4ed8' }}>{uiText('Yêu cầu thanh toán phí giới thiệu', 'Referral fee payment request', '紹介手数料の支払い依頼')}</div>
        <span style={{ fontSize: th.fs.micro, fontWeight: 600, padding: '2px 6px', borderRadius: 99, color: statusStyle.color, background: statusStyle.bg }}>
          {statusStyle.label}
        </span>
      </div>
      <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.65, marginBottom: 8 }}>
        <div><strong>{uiText('Ứng viên:', 'Candidate:', '候補者:')}</strong> {payload.candidateName || '—'}</div>
        <div><strong>{uiText('Đơn tiến cử:', 'Nomination:', '推薦:')}</strong> {payload.jobCode || '—'}</div>
        <div><strong>{uiText('Mã hóa đơn:', 'Invoice code:', '請求書コード:')}</strong> {payload.invoiceCode || '—'}</div>
        <div><strong>{uiText('Số tiền:', 'Amount:', '金額:')}</strong> {Number(payload.amount || 0).toLocaleString('vi-VN')} VNĐ</div>
      </div>
      {mode === 'business' && (
        <a
          href={billingPath}
          style={{
            display: 'inline-block', width: '100%', textAlign: 'center', border: 'none', borderRadius: 6,
            padding: th.pad.cardSm, fontSize: th.fs.caption, fontWeight: 700, background: '#2563eb', color: '#fff', textDecoration: 'none',
          }}
        >
          Xem Billing
        </a>
      )}
    </div>
  )
}

function ApproachStatusUpdateEventCard({ message, mode, onOpenCv }) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const statusLabel = payload.pipelineStatusLabel || payload.pipelineStatus || '—'
  const cvFromAttachment = (message.cvAttachments || [])[0]
  const cv = cvFromAttachment?.cvId
    ? cvFromAttachment
    : (payload.cvId ? { cvId: payload.cvId, code: payload.cvCode } : null)

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#f0fdf4', border: '1.5px solid #bbf7d0',
      borderRadius: 10, padding: th.pad.card,
    }}>
      <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#166534', marginBottom: 6 }}>
        {uiText('Cập nhật trạng thái tiếp cận', 'Update outreach status', 'アプローチ状況を更新')}
      </div>
      {message.content && (
        <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.55, marginBottom: 8 }}>
          {message.content}
        </div>
      )}
      <div style={{
        fontSize: th.fs.body, fontWeight: 700, color: '#15803d', background: '#dcfce7',
        borderRadius: 6, padding: th.pad.cardSm, marginBottom: cv ? 8 : 0,
      }}
      >
        {statusLabel}
      </div>
      {cv && (
        <CvAttachmentCard
          cv={cv}
          mode={mode}
          kind="recommendation"
          onOpen={mode === 'business' ? onOpenCv : undefined}
        />
      )}
    </div>
  )
}

function WsAdminScoutPerformanceCandidatesPanel({
  open,
  embedded = false,
  sessionId,
  onClose,
  onStatusUpdated,
  onCandidatesAdded,
}) {
  const [loading, setLoading] = useState(false)
  const [candidates, setCandidates] = useState([])
  const [error, setError] = useState('')
  const [updatingCvId, setUpdatingCvId] = useState(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  const load = useCallback(async () => {
    if (!sessionId) return
    setLoading(true)
    setError('')
    try {
      const res = await apiService.getAdminWsChatScoutPerformanceCandidates(sessionId)
      if (res?.success) {
        setCandidates(res.data?.candidates || [])
      } else {
        setCandidates([])
        setError(res?.message || uiText('Không tải được danh sách', 'Could not load the list', '一覧を読み込めませんでした'))
      }
    } catch (e) {
      console.error(e)
      setCandidates([])
      setError(uiText('Không tải được danh sách Scout Performance', 'Failed to load the Scout Performance list', 'Scout Performance一覧の読み込みに失敗しました'))
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    if (!sessionId) {
      setCandidates([])
      setError('')
      return
    }
    if (embedded || open) load()
  }, [open, embedded, sessionId, load])

  const handleChangeStatus = async (cvId, pipelineStatus) => {
    if (!sessionId || !cvId) return
    setUpdatingCvId(cvId)
    try {
      const res = await apiService.updateAdminWsChatScoutPerformanceApproachStatus(
        sessionId,
        cvId,
        pipelineStatus,
      )
      if (res?.success) {
        setCandidates((prev) => prev.map((c) => (
          c.id === cvId
            ? { ...c, pipelineStatus, pipelineStatusLabel: res.data?.candidate?.pipelineStatusLabel }
            : c
        )))
        onStatusUpdated?.(res.data?.message)
      } else {
        alert(res?.message || uiText('Cập nhật thất bại', 'Update failed', '更新に失敗しました'))
      }
    } catch (e) {
      console.error(e)
      alert(uiText('Cập nhật thất bại', 'Update failed', '更新に失敗しました'))
    } finally {
      setUpdatingCvId(null)
    }
  }

  if (!embedded && !open) return null

  const panelBody = (
    <>
        <div style={{
          padding: embedded ? '8px 10px' : '10px 12px',
          borderBottom: bd,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexShrink: 0,
        }}
        >
          <Users style={{ width: 14, height: 14, color: '#0077B6' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#1e293b' }}>{uiText('Ứng viên Scout Performance', 'Scout Performance candidates', 'Scout Performance候補者')}</div>
            {!embedded && (
              <div style={{ fontSize: 8, color: '#64748b' }}>{uiText('Cập nhật trạng thái tiếp cận — DN nhận tin nhắn tự động', 'Update outreach status — the business receives an automatic message', 'アプローチ状況を更新 — 企業に自動メッセージが届きます')}</div>
            )}
          </div>
          {!embedded && onClose && (
            <button type="button" onClick={onClose} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 4 }}>
              <X style={{ width: 14, height: 14, color: '#64748b' }} />
            </button>
          )}
          {sessionId && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 3, border: bd, borderRadius: 6,
                padding: '3px 7px', fontSize: 8, fontWeight: 600, background: '#0077B6',
                color: '#fff', cursor: 'pointer', whiteSpace: 'nowrap',
              }}
            >
              <Plus style={{ width: 10, height: 10 }} />
              {uiText('Thêm', 'Add', '追加')}
            </button>
          )}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px', minHeight: 0 }}>
          {!sessionId && (
            <div style={{ fontSize: 9, color: '#94a3b8', padding: 12, lineHeight: 1.5 }}>
              {uiText('Chọn cuộc trò chuyện để xem ứng viên Scout Performance.', 'Select a conversation to view Scout Performance candidates.', '会話を選択してScout Performance候補者を表示します。')}
            </div>
          )}
          {sessionId && loading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 9, color: '#64748b', padding: 12 }}>
              <Loader2 style={{ width: 12, height: 12 }} className="animate-spin" />
              {uiText('Đang tải...', 'Loading...', '読み込み中...')}
            </div>
          )}
          {sessionId && error && !loading && (
            <div style={{ fontSize: 9, color: '#b91c1c', padding: 8 }}>{error}</div>
          )}
          {sessionId && !loading && !error && candidates.length === 0 && (
            <div style={{ fontSize: 9, color: '#94a3b8', padding: 12, lineHeight: 1.5 }}>
              {uiText('Doanh nghiệp chưa có ứng viên Scout Performance nào.', 'This business has no Scout Performance candidates yet.', 'この企業にはまだScout Performance候補者がいません。')}
            </div>
          )}
          {sessionId && !loading && candidates.map((c) => {
            const approach = getScoutPipelineMeta(c.pipelineStatus)
            return (
              <div
                key={c.id}
                style={{
                  border: bd, borderRadius: 8, padding: '8px 10px', marginBottom: 8, background: '#f8fafc',
                }}
              >
                <div style={{ fontSize: 9, fontWeight: 700, color: '#1e293b' }}>
                  {getScoutDisplayName(c)}
                </div>
                <div style={{ fontSize: 8, color: '#64748b', marginTop: 2 }}>
                  {c.code || `CV #${c.id}`}
                  {c.desiredPosition ? ` · ${c.desiredPosition}` : ''}
                </div>
                <div style={{ marginTop: 6 }}>
                  <label style={{ fontSize: 7, color: '#94a3b8', display: 'block', marginBottom: 3 }}>
                    {uiText('Trạng thái tiếp cận', 'Outreach status', 'アプローチ状況')}
                  </label>
                  <select
                    value={c.pipelineStatus || 'new'}
                    disabled={updatingCvId === c.id}
                    onChange={(e) => handleChangeStatus(c.id, e.target.value)}
                    style={{
                      width: '100%', fontSize: 9, fontWeight: 600, color: approach.color,
                      background: approach.bg, border: '1px solid #e2e8f0', borderRadius: 6,
                      padding: '5px 6px',
                    }}
                  >
                    {SCOUT_APPROACH_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })}
        </div>
      <AdminWsScoutCandidatePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        sessionId={sessionId}
        excludeCvIds={candidates.map((c) => c.id).filter(Boolean)}
        onAdded={() => {
          load()
          onCandidatesAdded?.()
        }}
      />
    </>
  )

  if (embedded) {
    return (
      <div
        className="admin-ws-perf-sidebar hidden min-h-0 flex-col overflow-hidden lg:flex"
        style={{ display: 'flex', flexDirection: 'column', minHeight: 0, background: '#fff' }}
      >
        {panelBody}
      </div>
    )
  }

  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 30, background: 'rgba(15,23,42,0.35)',
      display: 'flex', alignItems: 'stretch', justifyContent: 'flex-end',
    }}
    >
      <div style={{
        width: 'min(100%, 320px)', background: '#fff', borderLeft: bd,
        display: 'flex', flexDirection: 'column', minHeight: 0, boxShadow: '-4px 0 24px rgba(0,0,0,0.08)',
      }}
      >
        {panelBody}
      </div>
    </div>
  )
}

function ScoutPerformanceEventCard({ message, mode, onOpenCv, onOpenJob, language = 'vi' }) {
  const th = wsChatTheme(mode)
  const payload = message.requestPayload || {}
  const requestedCv = getRequestedCvFromMessage(message)
  const type = message.messageType
  const wsCopy = mode === 'business' ? getMessagesCopy(language).wsChat : null

  const meta = type === 'similar_candidates_request'
    ? {
      label: wsCopy?.perfSimilarLabel || uiText('Tìm tương tự', 'Find similar', '類似を検索'),
      color: '#4338ca',
      bg: '#e8f4fa',
      title: wsCopy?.perfSimilarTitle || uiText('Yêu cầu tìm thêm ứng viên tương tự', 'Request to find more similar candidates', '類似候補者の追加検索を依頼'),
    }
    : type === 'performance_opened'
      ? {
        label: wsCopy?.perfOpenedLabel || uiText('Scout Ủy Thác', 'Entrusted Scout', '委託スカウト'),
        color: '#059669',
        bg: '#d1fae5',
        title: wsCopy?.perfOpenedTitle || uiText('Mở hồ sơ & hearing JD', 'Open profile & JD hearing', 'プロフィールを開く＆JDヒアリング'),
      }
      : {
        label: wsCopy?.scoutPerformance || 'Scout Performance',
        color: '#64748b',
        bg: '#f1f5f9',
        title: message.content || wsCopy?.scoutPerformance || 'Scout Performance',
      }

  const note = payload.businessNote || (type !== 'performance_opened' ? payload.businessNote : null)

  return (
    <div style={{
      width: '100%', maxWidth: 320, background: '#fff', border: '1.5px solid #c7d2fe',
      borderRadius: 10, padding: th.pad.card, boxShadow: '0 2px 8px rgba(79,70,229,0.08)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: th.fs.section, fontWeight: 700, color: '#312e81' }}>{meta.title}</div>
        <span style={{ fontSize: th.fs.micro, fontWeight: 600, padding: '2px 6px', borderRadius: 99, color: meta.color, background: meta.bg }}>
          {meta.label}
        </span>
      </div>

      {type === 'performance_opened' ? (
        <div style={{ fontSize: th.fs.caption, color: '#475569', lineHeight: 1.65, marginBottom: 8 }}>
          {payload.businessCompanyName ? (
            <div><strong>{wsCopy?.labelCompany || uiText('Doanh nghiệp:', 'Business:', '企業:')}</strong> {payload.businessCompanyName}</div>
          ) : null}
          <div>
            <strong>{wsCopy?.labelCandidate || uiText('Ứng viên:', 'Candidate:', '候補者:')}</strong>{' '}
            {payload.cvCode || (payload.cvId ? `CV #${payload.cvId}` : '—')}
            {payload.cvName ? ` · ${payload.cvName}` : ''}
          </div>
          {payload.desiredPosition ? (
            <div><strong>{wsCopy?.labelDesiredRole || uiText('Vị trí mong muốn:', 'Desired position:', '希望職種:')}</strong> {payload.desiredPosition}</div>
          ) : null}
          {payload.collaboratorName ? (
            <div><strong>{wsCopy?.labelCtvOwner || uiText('Thuộc CTV:', 'Belongs to collaborator:', '所属協力者:')}</strong> {payload.collaboratorName}</div>
          ) : null}
          {!payload.jobId ? (
            <div style={{ color: '#b45309' }}>
              <strong>{wsCopy?.jdHearing || 'JD hearing'}:</strong> {wsCopy?.jdHearingMissing || uiText('Chưa chọn — WS cần hearing yêu cầu tuyển dụng', 'Not selected — WS needs to hear the recruitment requirements', '未選択 — WSが採用要件をヒアリングする必要があります')}
            </div>
          ) : null}
        </div>
      ) : null}

      {requestedCv && (
        <div style={{ marginBottom: 8 }}>
          <CvAttachmentCard
            cv={requestedCv}
            mode={mode}
            kind="request"
            onOpen={onOpenCv}
            wsCopy={wsCopy}
          />
        </div>
      )}

      {type === 'performance_opened' && payload.jobId ? (
        <div style={{ marginBottom: 8 }}>
          <JobAttachmentCard
            jobId={payload.jobId}
            jobTitle={payload.jobTitle}
            jobCode={payload.jobCode}
            mode={mode}
            onOpen={onOpenJob}
            wsCopy={wsCopy}
          />
        </div>
      ) : null}

      {note ? (
        <div style={{ fontSize: th.fs.caption, color: '#475569', padding: th.pad.cardSm, background: '#f8fafc', borderRadius: 6, marginTop: note ? 0 : undefined }}>
          <strong>{wsCopy?.noteCompany || uiText('Ghi chú DN:', 'Business note:', '企業メモ:')}</strong> {note}
        </div>
      ) : null}
    </div>
  )
}

function ChatBubble({ message, mode, onOpenCv, onOpenJob, onApproveCredit, onRejectCredit, creditActionId, onApproveListing, onRejectListing, listingActionId, onSubmitReferralPayment, referralPaymentActionId, language = 'vi' }) {
  const th = wsChatTheme(mode)
  const timeLocale = mode === 'business' ? getWsChatLocale(language) : 'vi-VN'
  const wsCopy = mode === 'business' ? getMessagesCopy(language).wsChat : null
  const isPerformanceEvent = [
    'performance_opened',
    'similar_candidates_request',
    'performance_request',
  ].includes(message.messageType)
  const isCreditRequest = message.messageType === 'credit_request'
  const isListingRequest = message.messageType === 'listing_request'
  const isServiceRequest = message.messageType === 'service_request'
  const isSaiyoBrandingRequest = message.messageType === 'saiyo_branding_request'
  const isCreditDecision = message.messageType === 'credit_decision'
  const isListingDecision = message.messageType === 'listing_decision'
  const isReferralPaymentDraft = message.messageType === 'referral_payment_draft'
  const isReferralPaymentInvoice = message.messageType === 'referral_payment_invoice'
  const isApproachUpdate = message.messageType === 'approach_status_update'
  const isOutgoing = mode === 'admin'
    ? message.senderType === 'admin'
    : message.senderType === 'business'
  const isSystem = message.senderType === 'system'

  if (isReferralPaymentDraft) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: 'flex-start',
        flexDirection: 'row', alignItems: 'flex-end',
      }}>
        <WsLogo size={th.logoBubble} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <ReferralPaymentDraftEventCard
            message={message}
            mode={mode}
            onSubmit={mode === 'admin' ? onSubmitReferralPayment : undefined}
            actionJobApplicationId={referralPaymentActionId}
          />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: 'left' }}>
            {formatTime(message.createdAt, timeLocale)}
          </div>
        </div>
      </div>
    )
  }

  if (isReferralPaymentInvoice) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-start' : 'flex-end',
        flexDirection: mode === 'business' ? 'row' : 'row-reverse', alignItems: 'flex-end',
      }}>
        {mode === 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <ReferralPaymentInvoiceEventCard message={message} mode={mode} />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'left' : 'right' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isCreditRequest) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-end' : 'flex-start',
        flexDirection: mode === 'business' ? 'row-reverse' : 'row', alignItems: 'flex-end',
      }}>
        {mode !== 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <CreditRequestEventCard
            message={message}
            mode={mode}
            onApprove={onApproveCredit}
            onReject={onRejectCredit}
            actionRequestId={creditActionId}
          />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'right' : 'left' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isListingRequest) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-end' : 'flex-start',
        flexDirection: mode === 'business' ? 'row-reverse' : 'row', alignItems: 'flex-end',
      }}>
        {mode !== 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <ListingRequestEventCard
            message={message}
            mode={mode}
            onApprove={onApproveListing}
            onReject={onRejectListing}
            actionListingId={listingActionId}
          />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'right' : 'left' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isServiceRequest) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-end' : 'flex-start',
        flexDirection: mode === 'business' ? 'row-reverse' : 'row', alignItems: 'flex-end',
      }}>
        {mode !== 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <ServiceRequestEventCard message={message} mode={mode} />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'right' : 'left' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isSaiyoBrandingRequest) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-end' : 'flex-start',
        flexDirection: mode === 'business' ? 'row-reverse' : 'row', alignItems: 'flex-end',
      }}>
        {mode !== 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <SaiyoBrandingRequestEventCard message={message} mode={mode} />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'right' : 'left' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isCreditDecision) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-start' : 'flex-end',
        flexDirection: mode === 'business' ? 'row' : 'row-reverse', alignItems: 'flex-end',
      }}>
        {mode === 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <CreditDecisionEventCard message={message} mode={mode} />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'left' : 'right' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isListingDecision) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-start' : 'flex-end',
        flexDirection: mode === 'business' ? 'row' : 'row-reverse', alignItems: 'flex-end',
      }}>
        {mode === 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <ListingDecisionEventCard message={message} mode={mode} />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'left' : 'right' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isApproachUpdate) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-start' : 'flex-end',
        flexDirection: mode === 'business' ? 'row' : 'row-reverse', alignItems: 'flex-end',
      }}>
        {mode === 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <ApproachStatusUpdateEventCard message={message} mode={mode} onOpenCv={onOpenCv} />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'left' : 'right' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  if (isPerformanceEvent) {
    return (
      <div style={{
        maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: mode === 'business' ? 'flex-end' : 'flex-start',
        flexDirection: mode === 'business' ? 'row-reverse' : 'row', alignItems: 'flex-end',
      }}>
        {mode !== 'business' && <WsLogo size={th.logoBubble} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <ScoutPerformanceEventCard message={message} mode={mode} onOpenCv={onOpenCv} onOpenJob={onOpenJob} />
          <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: mode === 'business' ? 'right' : 'left' }}>
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      maxWidth: th.maxBubbleWidth, display: 'flex', gap: th.gap, alignSelf: isOutgoing ? 'flex-end' : 'flex-start',
      flexDirection: isOutgoing ? 'row-reverse' : 'row', alignItems: 'flex-end',
    }}>
      {!isOutgoing && <WsLogo size={th.logoBubble} />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
        {message.content && (
          <div style={{
            padding: th.pad.bubble, borderRadius: 8, fontSize: th.fs.body, lineHeight: 1.45, whiteSpace: 'pre-line',
            background: isOutgoing ? '#0077B6' : isSystem ? '#e8f4fa' : '#fff',
            color: isOutgoing ? '#fff' : '#1e293b',
            border: isOutgoing ? 'none' : bd,
          }}>
            {message.content}
          </div>
        )}
        {(message.cvAttachments || []).map((cv) => (
          <CvAttachmentCard key={cv.cvId} cv={cv} mode={mode} onOpen={onOpenCv} />
        ))}
        <div style={{ fontSize: th.fs.micro, color: '#94a3b8', textAlign: isOutgoing ? 'right' : 'left' }}>
          {formatTime(message.createdAt)}
        </div>
      </div>
    </div>
  )
}

export function WsSessionListItem({ session, active, onClick, mode = 'business' }) {
  const th = wsChatTheme(mode)
  const title = mode === 'admin'
    ? (session.business?.companyName || session.title || uiText('Doanh nghiệp', 'Business', '企業'))
    : uiText('WS Team – Tuyển dụng', 'WS Team – Recruitment', 'WSチーム – 採用')
  const subtitle = mode === 'admin'
    ? 'Scout Performance'
    : (session.lastMessagePreview || 'Scout Performance')
  return (
    <div onClick={onClick} style={{
      display: 'flex', alignItems: 'flex-start', gap: th.gap, padding: th.pad.listItem,
      cursor: 'pointer', borderBottom: '1px solid #f1f5f9',
      background: active ? '#e8f4fa' : 'transparent',
      borderLeft: active ? '3px solid #0077B6' : '3px solid transparent',
    }}>
      <WsLogo size={th.logoList} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{ fontSize: wsChatTheme(mode).fs.body, fontWeight: 600, color: '#1e293b', lineHeight: 1.4 }}>{title}</div>
        <div style={{ fontSize: wsChatTheme(mode).fs.caption, color: '#64748b', lineHeight: 1.45 }}>{subtitle}</div>
        <div style={{ fontSize: wsChatTheme(mode).fs.caption, color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {session.lastMessagePreview || uiText('Chưa có tin nhắn', 'No messages yet', 'メッセージはまだありません')}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 0 }}>
        <span style={{ fontSize: wsChatTheme(mode).fs.caption, color: '#94a3b8' }}>{formatListTime(session.lastMessageAt)}</span>
        {session.unreadCount > 0 && (
          <span style={{ background: '#0077B6', color: '#fff', borderRadius: 99, fontSize: wsChatTheme(mode).fs.micro, fontWeight: 600, padding: '0 4px', minWidth: 14, textAlign: 'center' }}>
            {session.unreadCount}
          </span>
        )}
        {mode === 'admin' && session.performanceRequest?.wantsSimilarCandidates && (
          <span style={{ background: '#e8f4fa', color: '#4338ca', borderRadius: 99, fontSize: 7, fontWeight: 700, padding: '2px 6px', whiteSpace: 'nowrap' }}>
            {uiText('Tìm tương tự', 'Find similar', '類似を検索')}
          </span>
        )}
      </div>
    </div>
  )
}

export function WsMentionInput({
  value,
  onChange,
  onSubmit,
  sending,
  placeholder = uiText('Nhập tin nhắn... Gõ @ để gắn hồ sơ ứng viên', 'Type a message... Type @ to tag a candidate profile', 'メッセージを入力... @で候補者プロフィールをタグ付け'),
  searchCandidates,
}) {
  const [mentions, setMentions] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionStart, setMentionStart] = useState(-1)
  const inputRef = useRef(null)

  const runSearch = useCallback(async (q) => {
    if (!searchCandidates) return
    try {
      const res = await searchCandidates(q)
      setSuggestions(res?.data?.candidates || [])
    } catch {
      setSuggestions([])
    }
  }, [searchCandidates])

  const handleChange = (e) => {
    const next = e.target.value
    onChange(next)
    const cursor = e.target.selectionStart || next.length
    const before = next.slice(0, cursor)
    const atIndex = before.lastIndexOf('@')
    if (atIndex >= 0) {
      const fragment = before.slice(atIndex + 1)
      if (!fragment.includes(' ') && !fragment.includes('\n')) {
        setMentionStart(atIndex)
        setMentionQuery(fragment)
        setShowSuggestions(true)
        runSearch(fragment)
        return
      }
    }
    setShowSuggestions(false)
    setMentionQuery('')
    setMentionStart(-1)
  }

  const pickSuggestion = (item) => {
    if (mentionStart < 0) return
    const before = value.slice(0, mentionStart)
    const after = value.slice(inputRef.current?.selectionStart || value.length)
    const token = `@${item.code || item.name || item.label}`
    const spacer = after.startsWith(' ') || !after ? '' : ' '
    const nextValue = `${before}${token}${spacer}${after}`
    onChange(nextValue)
    setMentions((prev) => (prev.some((m) => m.id === item.id) ? prev : [...prev, item]))
    setShowSuggestions(false)
    setMentionQuery('')
    setMentionStart(-1)
    inputRef.current?.focus()
  }

  const handleSubmit = () => {
    const cvIds = mentions.map((m) => m.id)
    onSubmit({ content: value, cvIds })
    onChange('')
    setMentions([])
    setShowSuggestions(false)
  }

  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ position: 'relative', flex: 1 }}>
        {mentions.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 4 }}>
            {mentions.map((m) => (
              <span key={m.id} style={{ fontSize: 7, background: '#e8f4fa', color: '#4338ca', borderRadius: 99, padding: '2px 6px' }}>
                @{m.code || m.name || m.label}
              </span>
            ))}
          </div>
        )}
        <input
          ref={inputRef}
          value={value}
          onChange={handleChange}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSubmit()
            }
          }}
          placeholder={placeholder}
          style={{ width: '100%', border: bd, borderRadius: 99, padding: '6px 12px', fontSize: 9, background: '#f8fafc', outline: 'none', boxSizing: 'border-box' }}
        />
        {showSuggestions && suggestions.length > 0 && (
          <div style={{
            position: 'absolute', left: 0, right: 0, bottom: 'calc(100% + 4px)', background: '#fff',
            border: bd, borderRadius: 8, boxShadow: '0 8px 24px rgba(15,23,42,0.12)', maxHeight: 180, overflowY: 'auto', zIndex: 20,
          }}>
            {suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => pickSuggestion(item)}
                style={{ width: '100%', textAlign: 'left', border: 'none', background: 'transparent', padding: '8px 10px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9' }}
              >
                <div style={{ fontSize: 9, fontWeight: 600, color: '#1e293b' }}>{item.label}</div>
                {item.desiredPosition && <div style={{ fontSize: 8, color: '#64748b' }}>{item.desiredPosition}</div>}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        disabled={sending || (!value.trim() && mentions.length === 0)}
        onClick={handleSubmit}
        style={{ width: 28, height: 28, borderRadius: '50%', background: '#0077B6', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
      >
        <Send {...ICON_SM} color="#fff" />
      </button>
    </div>
  )
}

export function useWsScoutChat({ mode = 'business', initialSessionId = null, enabled = true }) {
  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(initialSessionId ? Number(initialSessionId) : null)
  const [messages, setMessages] = useState([])
  const [loadingSessions, setLoadingSessions] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [search, setSearch] = useState('')

  const api = useMemo(() => ({
    listSessions: mode === 'admin' ? apiService.getAdminWsChatSessions : apiService.getBusinessWsChatSessions,
    listMessages: mode === 'admin' ? apiService.getAdminWsChatMessages : apiService.getBusinessWsChatMessages,
    sendMessage: mode === 'admin' ? apiService.sendAdminWsChatMessage : apiService.sendBusinessWsChatMessage,
    searchCandidates: mode === 'admin' ? apiService.searchAdminWsChatCandidates : null,
  }), [mode])

  const loadSessions = useCallback(async () => {
    if (!enabled) return
    setLoadingSessions(true)
    try {
      const res = await api.listSessions({ search: search || undefined, limit: 50 })
      const list = res?.data?.sessions || []
      setSessions(list)
      setActiveSessionId((current) => {
        if (initialSessionId) return Number(initialSessionId)
        if (current && list.some((s) => s.id === current)) return current
        return list[0]?.id || null
      })
    } catch (e) {
      console.error(e)
      setSessions([])
    } finally {
      setLoadingSessions(false)
    }
  }, [api, search, enabled, initialSessionId])

  const loadMessages = useCallback(async (sessionId) => {
    if (!sessionId) {
      setMessages([])
      return
    }
    setLoadingMessages(true)
    try {
      const res = await api.listMessages(sessionId)
      setMessages(res?.data?.messages || [])
    } catch (e) {
      console.error(e)
      setMessages([])
    } finally {
      setLoadingMessages(false)
    }
  }, [api])

  useEffect(() => {
    if (!enabled) return
    loadSessions()
  }, [loadSessions, enabled])

  useEffect(() => {
    if (!enabled) return
    if (initialSessionId) {
      setActiveSessionId(Number(initialSessionId))
    }
  }, [initialSessionId, enabled])

  useEffect(() => {
    if (!enabled) return
    if (activeSessionId) loadMessages(activeSessionId)
  }, [activeSessionId, loadMessages, enabled])

  const sendMessage = async ({ content, cvIds = [] }) => {
    if (!activeSessionId) return
    setSending(true)
    try {
      const res = await api.sendMessage(activeSessionId, { content, cvIds })
      if (res?.data?.message) {
        setMessages((prev) => [...prev, res.data.message])
        await loadSessions()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setSending(false)
    }
  }

  const reloadMessages = useCallback(async (sessionIdOverride) => {
    const sid = sessionIdOverride ?? activeSessionId
    if (!sid) return
    await loadMessages(sid)
    await loadSessions()
  }, [activeSessionId, loadMessages, loadSessions])

  const syncCreditRequestsToChat = useCallback(async () => {
    if (mode !== 'business') return null
    try {
      const res = await apiService.syncBusinessWsChatCreditRequests()
      const sessionId = res?.data?.sessionId
      if (sessionId) {
        setActiveSessionId(Number(sessionId))
        await loadMessages(Number(sessionId))
        await loadSessions()
      } else if (activeSessionId) {
        await loadMessages(activeSessionId)
      }
      return res?.data || null
    } catch (e) {
      console.error(e)
      return null
    }
  }, [mode, activeSessionId, loadMessages, loadSessions])

  const appendMessage = useCallback((message) => {
    if (!message?.id) return
    setMessages((prev) => {
      if (prev.some((m) => m.id === message.id)) return prev
      return [...prev, message]
    })
  }, [])

  const activeSession = sessions.find((s) => s.id === activeSessionId) || null

  return {
    sessions,
    activeSessionId,
    setActiveSessionId,
    activeSession,
    messages,
    loadingSessions,
    loadingMessages,
    sending,
    search,
    setSearch,
    sendMessage,
    reloadMessages,
    syncCreditRequestsToChat,
    appendMessage,
    searchCandidates: api.searchCandidates,
  }
}

export function WsChatThread({
  mode = 'business',
  chat,
  showHeader = true,
  hidePerfPanelTrigger = false,
}) {
  const navigate = useNavigate()
  const {
    activeSessionId,
    activeSession,
    messages,
    loadingMessages,
    sending,
    sendMessage,
    searchCandidates,
  } = chat

  const [input, setInput] = useState('')
  const [creditActionId, setCreditActionId] = useState(null)
  const [listingActionId, setListingActionId] = useState(null)
  const [referralPaymentActionId, setReferralPaymentActionId] = useState(null)
  const [perfListOpen, setPerfListOpen] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const openCv = (cvId, { kind } = {}) => {
    if (!cvId) return
    let path
    if (mode === 'admin') {
      path = `/admin/candidates/${cvId}`
    } else if (kind === 'request') {
      path = getScoutCandidateDetailUrl(cvId, { mode: 'performance' })
    } else {
      path = getBusinessUnlockedCandidateDetailUrl(cvId, { list: 'scout_performance' })
    }
    window.open(path, '_blank', 'noopener,noreferrer')
  }

  const openJob = (jobId) => {
    if (!jobId) return
    const path = mode === 'admin'
      ? `/admin/jobs/${jobId}/edit`
      : `/business/jobs/${jobId}/edit`
    window.open(path, '_blank', 'noopener,noreferrer')
  }

  const handleApproveCredit = async (requestId) => {
    if (!activeSessionId || !requestId) return
    if (!window.confirm(uiText('Duyệt yêu cầu nạp credit này? Credit sẽ được cộng vào tài khoản doanh nghiệp.', 'Approve this credit top-up request? The credit will be added to the business account.', 'このクレジットチャージ依頼を承認しますか？クレジットは企業アカウントに加算されます。'))) return
    setCreditActionId(requestId)
    try {
      const res = await apiService.acceptAdminWsChatCreditRequest(activeSessionId, { requestId })
      if (res?.success) {
        await chat.reloadMessages?.()
      } else {
        alert(res?.message || uiText('Không thể duyệt yêu cầu', 'Could not approve the request', '依頼を承認できませんでした'))
      }
    } catch (e) {
      alert(e?.message || uiText('Không thể duyệt yêu cầu', 'Could not approve the request', '依頼を承認できませんでした'))
    } finally {
      setCreditActionId(null)
    }
  }

  const handleRejectCredit = async (requestId, note) => {
    if (!activeSessionId || !requestId) return
    setCreditActionId(requestId)
    try {
      const res = await apiService.rejectAdminWsChatCreditRequest(activeSessionId, {
        requestId,
        note: note?.trim() || undefined,
      })
      if (res?.success) {
        await chat.reloadMessages?.()
      } else {
        alert(res?.message || uiText('Không thể từ chối yêu cầu', 'Could not reject the request', '依頼を却下できませんでした'))
      }
    } catch (e) {
      alert(e?.message || uiText('Không thể từ chối yêu cầu', 'Could not reject the request', '依頼を却下できませんでした'))
    } finally {
      setCreditActionId(null)
    }
  }

  const handleApproveListing = async (listingId, platformFeePercent, note) => {
    if (!activeSessionId || !listingId) return
    const fee = parseFloat(String(platformFeePercent).replace(',', '.'))
    if (!Number.isFinite(fee) || fee < 0 || fee > 100) {
      alert(uiText('Phí dịch vụ phải từ 0 đến 100%', 'The service fee must be between 0 and 100%', 'サービス手数料は0〜100%で指定してください'))
      return
    }
    if (!window.confirm(uiText(`Duyệt và publish job lên Sàn CTV với phí dịch vụ ${fee}%?`, `Approve and publish the job to the CTV marketplace with a ${fee}% service fee?`, `サービス手数料${fee}%でCTVマーケットに求人を承認・公開しますか？`))) return
    setListingActionId(listingId)
    try {
      const res = await apiService.acceptAdminWsChatListingRequest(activeSessionId, {
        listingId,
        platformFeePercent: fee,
        note: note?.trim() || undefined,
      })
      if (res?.success) {
        await chat.reloadMessages?.()
      } else {
        alert(res?.message || uiText('Không thể duyệt listing', 'Could not approve the listing', '掲載を承認できませんでした'))
      }
    } catch (e) {
      alert(e?.message || uiText('Không thể duyệt listing', 'Could not approve the listing', '掲載を承認できませんでした'))
    } finally {
      setListingActionId(null)
    }
  }

  const handleRejectListing = async (listingId, note) => {
    if (!activeSessionId || !listingId) return
    setListingActionId(listingId)
    try {
      const res = await apiService.rejectAdminWsChatListingRequest(activeSessionId, {
        listingId,
        note: note?.trim() || undefined,
        rejectionReason: note?.trim() || undefined,
      })
      if (res?.success) {
        await chat.reloadMessages?.()
      } else {
        alert(res?.message || uiText('Không thể từ chối yêu cầu', 'Could not reject the request', '依頼を却下できませんでした'))
      }
    } catch (e) {
      alert(e?.message || uiText('Không thể từ chối yêu cầu', 'Could not reject the request', '依頼を却下できませんでした'))
    } finally {
      setListingActionId(null)
    }
  }

  const handleSubmitReferralPayment = async (jobApplicationId, amountRaw) => {
    if (!activeSessionId || !jobApplicationId) return
    const amount = parseFloat(amountRaw)
    if (!Number.isFinite(amount) || amount <= 0) {
      alert(uiText('Vui lòng nhập số tiền hợp lệ', 'Please enter a valid amount', '有効な金額を入力してください'))
      return
    }
    if (!window.confirm(uiText(`Gửi yêu cầu thanh toán ${amount.toLocaleString('vi-VN')} VNĐ cho doanh nghiệp?`, `Send a payment request of ${amount.toLocaleString('vi-VN')} VND to the business?`, `企業に${amount.toLocaleString('vi-VN')} VNDの支払い依頼を送信しますか？`))) return
    setReferralPaymentActionId(jobApplicationId)
    try {
      const res = await apiService.submitAdminWsChatReferralPayment(activeSessionId, {
        jobApplicationId,
        amount,
      })
      if (res?.success) {
        await chat.reloadMessages?.()
      } else {
        alert(res?.message || uiText('Không thể gửi yêu cầu thanh toán', 'Could not send the payment request', '支払い依頼を送信できませんでした'))
      }
    } catch (e) {
      alert(e?.message || uiText('Không thể gửi yêu cầu thanh toán', 'Could not send the payment request', '支払い依頼を送信できませんでした'))
    } finally {
      setReferralPaymentActionId(null)
    }
  }

  const headerTitle = mode === 'admin'
    ? (activeSession?.business?.companyName || uiText('Doanh nghiệp', 'Business', '企業'))
    : uiText('WS Team – Tuyển dụng', 'WS Team – Recruitment', 'WSチーム – 採用')

  const requestStatusLabel = activeSession?.performanceRequest?.wantsSimilarCandidates
    ? uiText('Đang tìm ứng viên tương tự', 'Finding similar candidates', '類似候補者を検索中')
    : 'Scout Performance'

  const biz = mode === 'business'
  const th = wsChatTheme(mode)

  return (
    <div
      className={biz ? 'business-app-ui flex min-h-0 h-full flex-col bg-[#f8fafc] relative' : undefined}
      style={biz ? undefined : { display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%', background: '#f8fafc', position: 'relative' }}
    >
      <WsAdminScoutPerformanceCandidatesPanel
        open={mode === 'admin' && perfListOpen}
        sessionId={activeSessionId}
        onClose={() => setPerfListOpen(false)}
        onStatusUpdated={() => chat.reloadMessages?.()}
      />
      {showHeader && (
        <div
          className={biz ? 'flex min-h-[3.25rem] shrink-0 items-center border-b border-slate-200 bg-white px-4 py-3 sm:px-5' : undefined}
          style={biz ? undefined : { background: '#fff', borderBottom: bd, padding: th.pad.header }}
        >
          <div className={biz ? 'flex w-full items-center gap-3' : undefined} style={biz ? undefined : { display: 'flex', alignItems: 'center', gap: 8 }}>
            <WsLogo size={biz ? 34 : 30} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: wsChatTheme(mode).fs.section, fontWeight: 700, color: '#1e293b' }}>{headerTitle}</div>
              <div style={{ fontSize: wsChatTheme(mode).fs.caption, color: '#64748b', marginTop: biz ? 2 : 0 }}>
                Scout Performance · {requestStatusLabel}
              </div>
            </div>
            {mode === 'admin' && activeSessionId && !hidePerfPanelTrigger && (
              <button
                type="button"
                onClick={() => setPerfListOpen(true)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4, border: bd, borderRadius: 6,
                  padding: '4px 8px', fontSize: 8, fontWeight: 600, background: '#e8f4fa',
                  color: '#4338ca', cursor: 'pointer', whiteSpace: 'nowrap',
                }}
              >
                <Users style={{ width: 10, height: 10 }} />
                UV Scout Performance
              </button>
            )}
            {mode === 'business' && (
              <button
                type="button"
                onClick={() => navigate('/business/candidates?list=scout_performance')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-[#0077B6] hover:bg-slate-50"
                style={{ fontSize: th.fs.body }}
              >
                <Users style={{ width: 14, height: 14 }} />
                {uiText('Danh sách UV', 'Candidate list', '候補者一覧')}
              </button>
            )}
            {mode === 'business' && activeSession?.triggerCv?.id && (
              <button
                type="button"
                onClick={() => openCv(activeSession.triggerCv.id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
                style={{ fontSize: th.fs.body }}
              >
                <ExternalLink width={14} height={14} /> {uiText('Hồ sơ tham chiếu', 'Reference profile', '参照プロフィール')}
              </button>
            )}
          </div>
        </div>
      )}

      <div style={{ flex: 1, overflowY: 'auto', padding: th.pad.thread, display: 'flex', flexDirection: 'column', gap: th.gap }}>
        {!activeSessionId && mode === 'admin' && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: '#94a3b8' }}>
            {uiText('Chọn một cuộc trò chuyện để bắt đầu', 'Select a conversation to get started', '会話を選択して開始してください')}
          </div>
        )}
        {!activeSessionId && mode === 'business' && !loadingMessages && messages.length === 0 && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: wsChatTheme(mode).fs.body, color: '#94a3b8', textAlign: 'center', padding: '0 16px' }}>
            {uiText('Nhắn tin cho WS Team — chúng tôi sẽ phản hồi sớm nhất có thể.', 'Message the WS Team — we will reply as soon as possible.', 'WSチームにメッセージを送ってください。できるだけ早く返信します。')}
          </div>
        )}
        {loadingMessages && <div style={{ fontSize: wsChatTheme(mode).fs.caption, color: '#94a3b8' }}>{uiText('Đang tải tin nhắn...', 'Loading messages...', 'メッセージを読み込み中...')}</div>}
        {messages.map((msg) => (
          <ChatBubble
            key={msg.id}
            message={msg}
            mode={mode}
            onOpenCv={openCv}
            onOpenJob={openJob}
            onApproveCredit={mode === 'admin' ? handleApproveCredit : undefined}
            onRejectCredit={mode === 'admin' ? handleRejectCredit : undefined}
            creditActionId={creditActionId}
            onApproveListing={mode === 'admin' ? handleApproveListing : undefined}
            onRejectListing={mode === 'admin' ? handleRejectListing : undefined}
            listingActionId={listingActionId}
            onSubmitReferralPayment={mode === 'admin' ? handleSubmitReferralPayment : undefined}
            referralPaymentActionId={referralPaymentActionId}
          />
        ))}
        <div ref={endRef} />
      </div>

      {(activeSessionId || mode === 'business') && (
        <div
          className={biz ? 'shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-5' : undefined}
          style={biz ? undefined : { background: '#fff', borderTop: bd, padding: th.pad.header }}
        >
          {mode === 'admin' && (
            <div style={{ fontSize: 8, color: '#64748b', marginBottom: 6 }}>
              {uiText('Gõ @ + tên/mã/kỹ năng để gợi ý hồ sơ phù hợp cho doanh nghiệp.', 'Type @ + name/code/skill to suggest suitable profiles to the business.', '@ + 名前/コード/スキルを入力すると、企業に適したプロフィールを提案できます。')}
            </div>
          )}
          <div className={biz ? 'flex items-center gap-3' : undefined} style={biz ? undefined : { display: 'flex', alignItems: 'center', gap: 8 }}>
            {mode === 'admin' ? (
              <WsMentionInput
                value={input}
                onChange={setInput}
                sending={sending}
                searchCandidates={searchCandidates}
                placeholder={uiText('Nhập tin nhắn... Gõ @ để gợi ý thêm ứng viên phù hợp', 'Type a message... Type @ to suggest more suitable candidates', 'メッセージを入力... @で適した候補者を追加提案')}
                onSubmit={sendMessage}
              />
            ) : (
              <>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !sending && activeSessionId && input.trim() && sendMessage({ content: input }).then(() => setInput(''))}
                  placeholder={activeSessionId ? uiText('Nhập tin nhắn...', 'Type a message...', 'メッセージを入力...') : uiText('Đang kết nối với WS...', 'Connecting to WS...', 'WSに接続中...')}
                  disabled={!activeSessionId || sending}
                  style={{ flex: 1, border: bd, borderRadius: 99, padding: th.pad.input, fontSize: th.fs.body, background: '#f8fafc', outline: 'none', opacity: activeSessionId ? 1 : 0.7, minHeight: biz ? 40 : undefined }}
                />
                <button
                  type="button"
                  disabled={sending || !activeSessionId || !input.trim()}
                  onClick={() => sendMessage({ content: input }).then(() => setInput(''))}
                  style={{ width: biz ? 36 : 28, height: biz ? 36 : 28, borderRadius: '50%', background: '#0077B6', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: activeSessionId ? 1 : 0.5, flexShrink: 0 }}
                >
                  <Send {...ICON_SM} color="#fff" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function WsChatPanel({
  mode = 'business',
  initialSessionId = null,
  compact = false,
  hideSidebar = false,
  showHeader = true,
  enabled = true,
}) {
  const chat = useWsScoutChat({ mode, initialSessionId, enabled })

  if (hideSidebar) {
    return (
      <WsChatThread mode={mode} chat={chat} showHeader={showHeader} />
    )
  }

  const {
    sessions,
    activeSessionId,
    setActiveSessionId,
    loadingSessions,
    search,
    setSearch,
  } = chat

  return (
    <div style={{ display: 'grid', gridTemplateColumns: compact ? '210px 1fr' : '240px 1fr', height: '100%', minHeight: 0, overflow: 'hidden' }}>
      <div style={{ borderRight: bd, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ padding: '6px 8px', borderBottom: bd }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, border: bd, borderRadius: 6, padding: '4px 8px', background: '#f8fafc' }}>
            <Search width={12} height={12} color="#94a3b8" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={uiText('Tìm theo tên, nội dung...', 'Search by name, content...', '名前、内容で検索...')}
              style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 8, outline: 'none' }}
            />
          </div>
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {loadingSessions && <div style={{ padding: 12, fontSize: 8, color: '#94a3b8' }}>{uiText('Đang tải...', 'Loading...', '読み込み中...')}</div>}
          {!loadingSessions && sessions.length === 0 && (
            <div style={{ padding: 12, fontSize: 8, color: '#94a3b8', lineHeight: 1.5 }}>
              {mode === 'admin' ? uiText('Chưa có cuộc trò chuyện với doanh nghiệp.', 'No conversations with businesses yet.', '企業との会話はまだありません。') : uiText('Chưa có cuộc trò chuyện Scout Performance.', 'No Scout Performance conversations yet.', 'Scout Performanceの会話はまだありません。')}
            </div>
          )}
          {sessions.map((session) => (
            <WsSessionListItem
              key={session.id}
              session={session}
              mode={mode}
              active={session.id === activeSessionId}
              onClick={() => setActiveSessionId(session.id)}
            />
          ))}
        </div>
      </div>

      <WsChatThread mode={mode} chat={chat} showHeader={showHeader} />
    </div>
  )
}

export default WsChatPanel

const ADMIN_WS_LAYOUT_FONT = "'Plus Jakarta Sans', 'Inter', ui-sans-serif, system-ui, sans-serif"

const adminWsLayoutStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap');
`

export function AdminBusinessWsChatLayout({
  initialSessionId = null,
  onSessionChange,
}) {
  const chat = useWsScoutChat({
    mode: 'admin',
    initialSessionId,
    enabled: true,
  })

  const onSessionChangeRef = useRef(onSessionChange)
  onSessionChangeRef.current = onSessionChange

  useEffect(() => {
    if (!chat.activeSessionId) return
    onSessionChangeRef.current?.(chat.activeSessionId)
  }, [chat.activeSessionId])

  const handleSelectSession = (sessionId) => {
    chat.setActiveSessionId(sessionId)
    onSessionChangeRef.current?.(sessionId)
  }

  const searchWrapClass = 'flex items-center gap-2 rounded-lg border border-slate-200 bg-[#f8fafc] px-2.5 py-1.5'
  const searchInputClass = 'min-w-0 flex-1 border-none bg-transparent text-[10px] outline-none placeholder:text-slate-400'

  return (
    <>
      <style>{adminWsLayoutStyles}</style>
      <div
        className="admin-ws-chat-layout grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(200px,34vh)_minmax(0,1fr)] overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm md:grid-cols-[minmax(200px,240px)_minmax(0,1fr)] md:grid-rows-1 lg:grid-cols-[minmax(200px,240px)_minmax(0,1fr)_minmax(200px,240px)]"
        style={{ fontFamily: ADMIN_WS_LAYOUT_FONT }}
      >
        <div className="flex min-h-0 flex-col overflow-hidden border-slate-200 lg:border-r">
          <div className="shrink-0 border-b border-slate-100 px-3 py-2">
            <div className="text-xs font-bold text-slate-900">{uiText('Danh sách phiên', 'Session list', 'セッション一覧')}</div>
          </div>
          <div className="shrink-0 border-b border-slate-100 p-2">
            <div className={searchWrapClass}>
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                value={chat.search}
                onChange={(e) => chat.setSearch(e.target.value)}
                placeholder={uiText('Tìm doanh nghiệp, nội dung chat...', 'Search businesses, chat content...', '企業、チャット内容を検索...')}
                className={searchInputClass}
              />
            </div>
          </div>
          <div className="msg-scrollbar min-h-0 flex-1 overflow-y-auto">
            {chat.loadingSessions && (
              <p className="p-3 text-[11px] text-slate-400">{uiText('Đang tải...', 'Loading...', '読み込み中...')}</p>
            )}
            {!chat.loadingSessions && chat.sessions.length === 0 && (
              <p className="p-3 text-[11px] leading-relaxed text-slate-400">{uiText('Chưa có cuộc trò chuyện với doanh nghiệp.', 'No conversations with businesses yet.', '企業との会話はまだありません。')}</p>
            )}
            {chat.sessions.map((session) => (
              <WsSessionListItem
                key={session.id}
                session={session}
                mode="admin"
                active={session.id === chat.activeSessionId}
                onClick={() => handleSelectSession(session.id)}
              />
            ))}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden border-slate-200 lg:border-r">
          <WsChatThread
            mode="admin"
            chat={chat}
            showHeader
            hidePerfPanelTrigger
          />
        </div>

        <WsAdminScoutPerformanceCandidatesPanel
          embedded
          sessionId={chat.activeSessionId}
          onStatusUpdated={() => chat.reloadMessages?.()}
          onCandidatesAdded={() => chat.reloadMessages?.()}
        />
      </div>
    </>
  )
}
