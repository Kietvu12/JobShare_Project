import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Send, Calendar, Clock, MessageCircle, Plus, Camera, X, DollarSign, RefreshCw, Paperclip, FileText, Archive, PanelRight } from 'lucide-react';
import apiService from '../../services/api';
import NominationChatContactBar from './NominationChatContactBar';
import { getJobApplicationStatus, getJobApplicationStatusOptionsByLanguage, JOB_APPLICATION_STATUS_MAX } from '../../utils/jobApplicationStatus';
import { resolveApplicationStatusLabel, getBusinessStatusOptions } from '../../utils/businessApplicationStatusFlow';
import { useLanguage } from '../../context/LanguageContext';
import { translations } from '../../translations/translations';
import StatusChangeMessageCard from './StatusChangeMessageCard';
import { parseStatusMessageContent } from '../../utils/statusChangeMessage';
import LinkifiedText from '../../utils/linkifyText.jsx';
import {
  filterNominationIntroMessagesForLocale,
  getNominationIntroDisplayContent,
  isNominationIntroMessage,
} from '../../utils/nominationIntroMessage.js';
import { textMayContainPhoneNumber } from '../../utils/chatPhoneDetect.js';
import { BUSINESS_HP_TEXT } from '../../utils/businessHomepageTypography';
import { uiText } from '../../utils/uiText.js';

/** Đồng bộ logic folder với NominationDetailContent (cvPath → snapshot gốc / template) */
function parseNominationCvPath(cvPath) {
  let usedCvKind = null;
  let usedTemplateName = null;
  if (cvPath) {
    const lower = String(cvPath).toLowerCase();
    if (lower.includes('cv_original') || lower.includes('original')) {
      usedCvKind = 'original';
    } else if (lower.includes('cv_template') || lower.includes('template')) {
      usedCvKind = 'template';
      if (lower.includes('common')) usedTemplateName = 'Common';
      else if (lower.includes('/it') || lower.includes('\\it') || /it$/i.test(lower)) usedTemplateName = 'IT';
      else if (lower.includes('technical')) usedTemplateName = 'Technical';
    }
  }
  return { usedCvKind, usedTemplateName };
}

function buildUsedCvFilesFromList(cvFileList, usedCvKind, usedTemplateName) {
  const originalsForUsedCv = cvFileList?.originals || [];
  const templatesForUsedCv = cvFileList?.templates || [];
  const templatesByName = { Common: [], IT: [], Technical: [] };
  templatesForUsedCv.forEach((tpl) => {
    if (tpl?.template && templatesByName[tpl.template]) {
      templatesByName[tpl.template].push(tpl);
    }
  });
  if (usedCvKind === 'original') return originalsForUsedCv;
  if (usedCvKind === 'template' && usedTemplateName && templatesByName[usedTemplateName]?.length) {
    return templatesByName[usedTemplateName];
  }
  return [];
}

function getAttachmentKind(message) {
  const mime = String(message?.attachmentMimeType || '').toLowerCase();
  const name = String(getAttachmentDisplayName(message?.attachmentName) || '').toLowerCase();
  const ext = name.includes('.') ? name.split('.').pop() : '';

  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv'].includes(ext)) {
    return 'video';
  }
  return 'document';
}

function getAttachmentDisplayName(rawName) {
  if (!rawName) return '';
  const original = String(rawName).trim();
  if (!original) return '';

  const hasEncodingHints = /%[0-9a-f]{2}/i.test(original) || original.includes('+');
  const decodeURIComponentSafe = (value) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };

  let decoded = original;
  if (hasEncodingHints) {
    decoded = decodeURIComponentSafe(original.replace(/\+/g, '%20'));
  }

  const repairMojibake = (value) => {
    try {
      const bytes = Uint8Array.from(value, (ch) => ch.charCodeAt(0) & 0xff);
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim();
    } catch {
      return value;
    }
  };

  const scoreText = (value) => {
    if (!value) return -999;
    const vietnameseMatches = value.match(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/gi) || [];
    const mojibakeMatches = value.match(/[ÃÂÆÐÑØŒƒ‰�]/g) || [];
    return vietnameseMatches.length * 3 - mojibakeMatches.length * 4;
  };

  const repaired = repairMojibake(decoded);
  if (scoreText(repaired) > scoreText(decoded)) {
    decoded = repaired;
  }

  return decoded || original;
}

const CARD_BORDER = '#f3f4f6';
const CARD_HEADER_BG = '#f9fafb';
const CARD_BG = '#ffffff';

/** Trạng thái bắt buộc nhập lý do từ chối (4, 6, 10, 13, 16) */
const STATUSES_REQUIRE_REJECTION = [4, 6, 10, 13, 16];
/** Trạng thái 8: Đang chờ phỏng vấn – cần nhập ngày phỏng vấn + tạo lịch calendar */
const STATUS_INTERVIEW_SCHEDULE = 8;

/** Nền khu vực tin nhắn (trắng; trước đây chia 2 nửa xanh/hồng) */
const CHAT_BG_LEFT = '#ffffff';
const CHAT_BG_RIGHT = '#ffffff';
const BUBBLE_LEFT_BG = '#f0f2f5';
const BUBBLE_LEFT_BORDER = '#f0f2f5';
const BUBBLE_RIGHT_BG = '#0084ff';
const BUBBLE_RIGHT_BORDER = '#0084ff';
const BUBBLE_SYSTEM_BG = '#ffedd5';
const BUBBLE_SYSTEM_BORDER = '#ea580c';

function isInterviewReminderContent(text) {
  const s = String(text || '').trim();
  return /^📅\s*(Nhắc phỏng vấn|Interview reminder|面接リマインダー)/i.test(s);
}

function EmbeddedChatEvent({ icon: Icon, children, createdAt, formatDate }) {
  return (
    <div className="flex w-full justify-center py-1">
      <div className={`w-full max-w-[min(100%,320px)] rounded-lg border border-slate-200/90 bg-slate-50 px-3 py-2.5 ${BUSINESS_HP_TEXT.body}`}>
        <div className="flex items-start gap-2 leading-snug text-slate-700">
          {Icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#0077B6]" aria-hidden /> : null}
          <div className="min-w-0 flex-1 whitespace-pre-wrap text-left">{children}</div>
        </div>
        {createdAt && formatDate ? (
          <p className={`mt-1.5 text-right text-slate-400 ${BUSINESS_HP_TEXT.caption}`}>{formatDate(createdAt)}</p>
        ) : null}
      </div>
    </div>
  );
}

const NominationChat = ({
  jobApplicationId,
  userType = 'admin',
  /** Admin: đơn do ứng viên tạo (job_applications.applicant_id) — chat Admin ↔ ứng viên, không qua CTV */
  chatWithApplicant = false,
  onScheduleInterview,
  onScheduleNyusha,
  collaboratorId,
  /** { sourceType, job, businessId } — nhãn trạng thái Sàn CTV (không hiện WS screening) */
  statusLabelContext = null,
  currentStatus,
  onStatusUpdated,
  introCandidateName = '—',
  introJobTitle = '—',
  /** CV gắn đơn tiến cử — Admin & CTV: nút Xem CV + ZIP folder + chỉnh sửa */
  cvStorageId = null,
  cvPath = '',
  candidateEditPath = '',
  mobileHeaderName = '',
  mobileHeaderAvatar = '',
  onOpenInfoPanel,
  /** Nhúng trong panel cố định chiều cao (Sàn CTV) — không đẩy scroll trang */
  embeddedPanel = false,
  /** embeddedPanel: ẩn tiêu đề lặp (trang Tin nhắn DN đã có toolbar) */
  hideEmbeddedHeader = false,
  /** Doanh nghiệp: không đổi trạng thái tự do — dùng CTA theo bước trên màn quản lý ứng viên */
  disableBusinessFreeStatusChange = false,
  /** default | subtle | hidden — thanh SĐT WS */
  contactBarVariant,
}) => {
  const { language } = useLanguage();
  const t = translations[language] || translations.vi;
  const [messages, setMessages] = useState([]);
  const [responsibleContact, setResponsibleContact] = useState(null);
  const currentAdminId = Number(localStorage.getItem('adminId') || 0);
  const [newMessage, setNewMessage] = useState('');
  const [selectedAttachment, setSelectedAttachment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [showNyushaModal, setShowNyushaModal] = useState(false);
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewTime, setInterviewTime] = useState('');
  const [nyushaDate, setNyushaDate] = useState('');
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);

  const getInitials = (name = '') => {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    const initials = parts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
    return initials || 'U';
  };

  const getMessageAuthor = (message) => {
    if (message.senderType === 1) return message.admin?.name || message.readByAdmin?.name || 'Admin';
    if (message.senderType === 2) return message.collaborator?.name || 'CTV';
    if (message.senderType === 5) return message.business?.companyName || message.business?.contactName || uiText('Doanh nghiệp', 'Business', '企業');
    return 'System';
  };

  const getMessageAvatar = (message) => {
    if (message.senderType === 1) return message.admin?.avatar || '';
    return '';
  };
  const shouldAutoScrollRef = useRef(true);

  // Form tin nhắn đổi trạng thái (admin) – hiển thị trong phần chat
  const [showStatusMessageForm, setShowStatusMessageForm] = useState(false);
  const [statusFormStatus, setStatusFormStatus] = useState(() => (currentStatus != null && currentStatus >= 1 && currentStatus <= JOB_APPLICATION_STATUS_MAX) ? Number(currentStatus) : 2);
  const [statusFormReason, setStatusFormReason] = useState('');
  const [statusFormAttachReason, setStatusFormAttachReason] = useState(false);
  const [statusFormPaymentAmount, setStatusFormPaymentAmount] = useState('');
  const [statusFormTags, setStatusFormTags] = useState([]); // thẻ nhỏ: [{ text: '', subTags: [] }]

  const STATUS_PAID = 15;
  const STATUS_JOINED = 14;
  const [sendingStatusMessage, setSendingStatusMessage] = useState(false);

  // Yêu cầu thanh toán (CTV — chỉ sau khi đã vào công ty)
  const [paymentRequest, setPaymentRequest] = useState(null);
  const [paymentRequestLoading, setPaymentRequestLoading] = useState(false);
  const [showCtvPaymentForm, setShowCtvPaymentForm] = useState(false);
  const [ctvPaymentAmount, setCtvPaymentAmount] = useState('');
  const [ctvPaymentNote, setCtvPaymentNote] = useState('');
  const [ctvPaymentFile, setCtvPaymentFile] = useState(null);
  const [ctvPaymentSubmitting, setCtvPaymentSubmitting] = useState(false);
  const ctvPaymentFileRef = useRef(null);
  
  // Hover states
  const [hoveredInterviewButton, setHoveredInterviewButton] = useState(false);
  const [hoveredNyushaButton, setHoveredNyushaButton] = useState(false);
  const [hoveredSendButton, setHoveredSendButton] = useState(false);
  const [hoveredInterviewModalCancel, setHoveredInterviewModalCancel] = useState(false);
  const [hoveredInterviewModalConfirm, setHoveredInterviewModalConfirm] = useState(false);
  const [hoveredNyushaModalCancel, setHoveredNyushaModalCancel] = useState(false);
  const [hoveredNyushaModalConfirm, setHoveredNyushaModalConfirm] = useState(false);

  // Modal thay đổi trạng thái (admin) – trong header chat
  const [showChangeStatusModal, setShowChangeStatusModal] = useState(false);
  const [changeStatusSelected, setChangeStatusSelected] = useState(() => (currentStatus != null && currentStatus >= 1 && currentStatus <= JOB_APPLICATION_STATUS_MAX) ? Number(currentStatus) : 2);
  const [changeStatusReason, setChangeStatusReason] = useState('');
  const [changeStatusAttachReason, setChangeStatusAttachReason] = useState(false);
  const [changeStatusAmount, setChangeStatusAmount] = useState('');
  const [changeStatusInterviewDate, setChangeStatusInterviewDate] = useState('');
  const [changeStatusInterviewTime, setChangeStatusInterviewTime] = useState('');
  const [changeStatusNyushaDate, setChangeStatusNyushaDate] = useState('');
  const [changeStatusSubmitting, setChangeStatusSubmitting] = useState(false);
  /** Doanh nghiệp: 7 = Đang xếp lịch PV (set ngày), 11 = Đã gửi offer (set ngày vào dự kiến) */
  const interviewScheduleStatus = userType === 'business' ? 7 : STATUS_INTERVIEW_SCHEDULE;
  const changeStatusNeedsNyusha = userType === 'business' && Number(changeStatusSelected) === 11;
  const attachmentInputRef = useRef(null);

  const [showCvModal, setShowCvModal] = useState(false);
  const [cvModalFileList, setCvModalFileList] = useState({ originals: [], templates: [] });
  const [cvModalLoading, setCvModalLoading] = useState(false);
  const [downloadingCvZip, setDownloadingCvZip] = useState(false);
  const [activeCvTab, setActiveCvTab] = useState(0);

  const { usedCvKind, usedTemplateName } = useMemo(() => parseNominationCvPath(cvPath), [cvPath]);
  const usedCvFilesForModal = useMemo(
    () => buildUsedCvFilesFromList(cvModalFileList, usedCvKind, usedTemplateName),
    [cvModalFileList, usedCvKind, usedTemplateName]
  );
  const previewCvFiles = useMemo(() => {
    if (usedCvFilesForModal.length > 0) return usedCvFilesForModal;
    const o = cvModalFileList?.originals || [];
    const tpl = cvModalFileList?.templates || [];
    return [...o, ...tpl];
  }, [usedCvFilesForModal, cvModalFileList]);

  const showCvTools = cvStorageId && (userType === 'admin' || userType === 'ctv');

  const openCvModal = async () => {
    if (!cvStorageId) return;
    setShowCvModal(true);
    setActiveCvTab(0);
    setCvModalLoading(true);
    try {
      const data =
        userType === 'admin'
          ? await apiService.getAdminCVFileList(cvStorageId)
          : await apiService.getCtvCVFileList(cvStorageId);
      setCvModalFileList(data || { originals: [], templates: [] });
    } catch (e) {
      console.error(e);
      setCvModalFileList({ originals: [], templates: [] });
    } finally {
      setCvModalLoading(false);
    }
  };

  const handleDownloadCvFolderZip = async () => {
    if (!cvStorageId) return;
    const scope = usedCvKind === 'original' ? 'original' : 'template';
    const template = usedCvKind === 'original' ? 'all' : usedTemplateName || 'all';
    setDownloadingCvZip(true);
    try {
      const { blob, filename } =
        userType === 'admin'
          ? await apiService.downloadAdminCVZip(cvStorageId, scope, template)
          : await apiService.downloadCtvCVZip(cvStorageId, scope, template);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'cv-folder.zip';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert(t.errorDownloadZip || 'Không thể tải ZIP.');
    } finally {
      setDownloadingCvZip(false);
    }
  };

  useEffect(() => {
    loadMessages();
    // Poll for new messages every 3 seconds (pause when tab hidden)
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      loadMessages();
    }, 3000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadMessages();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [jobApplicationId, userType]);

  const loadPaymentRequest = async () => {
    if (userType !== 'ctv' || !jobApplicationId) return;
    try {
      setPaymentRequestLoading(true);
      const res = await apiService.getPaymentRequests({ jobApplicationId, limit: 1 });
      const rows = res.success
        ? (res.data?.paymentRequests || res.data?.items || [])
        : [];
      const pr = rows[0] || null;
      setPaymentRequest(pr);
    } catch {
      setPaymentRequest(null);
    } finally {
      setPaymentRequestLoading(false);
    }
  };

  useEffect(() => {
    if (userType === 'ctv' && jobApplicationId && Number(currentStatus) >= STATUS_JOINED) {
      loadPaymentRequest();
    }
  }, [jobApplicationId, userType, currentStatus]);

  const canCtvSendPaymentRequest =
    userType === 'ctv'
    && Number(currentStatus) >= STATUS_JOINED
    && Number(currentStatus) !== STATUS_PAID
    && (!paymentRequest || paymentRequest.status === 2);

  const handleCtvSubmitPaymentRequest = async (e) => {
    e?.preventDefault?.();
    if (!canCtvSendPaymentRequest || ctvPaymentSubmitting) return;
    const amount = parseFloat(ctvPaymentAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      alert(t.chatErrorPaymentAmountRequired);
      return;
    }
    try {
      setCtvPaymentSubmitting(true);
      const formData = new FormData();
      formData.append('jobApplicationId', String(jobApplicationId));
      formData.append('amount', String(amount));
      if (ctvPaymentNote.trim()) formData.append('note', ctvPaymentNote.trim());
      if (ctvPaymentFile) formData.append('file', ctvPaymentFile);
      const res = await apiService.createPaymentRequest(formData);
      if (res.success) {
        setShowCtvPaymentForm(false);
        setCtvPaymentAmount('');
        setCtvPaymentNote('');
        setCtvPaymentFile(null);
        if (ctvPaymentFileRef.current) ctvPaymentFileRef.current.value = '';
        await loadPaymentRequest();
        await loadMessages();
        if (onStatusUpdated) onStatusUpdated();
        alert(t.chatPaymentRequestSent || res.message || 'Đã gửi yêu cầu thanh toán.');
      } else {
        alert(res.message || t.chatErrorGeneric);
      }
    } catch (err) {
      alert(err?.message || t.chatErrorGeneric);
    } finally {
      setCtvPaymentSubmitting(false);
    }
  };

  const paymentStatusLabel = (s) => ({ 0: t.paymentStatusPending, 1: t.paymentStatusApproved, 2: t.paymentStatusRejected, 3: t.paymentStatusPaid }[s] || '—');

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      scrollToBottom();
    }
  }, [messages]);

  // Đồng bộ trạng thái form với trạng thái đơn hiện tại (khi mở form hoặc currentStatus đổi)
  useEffect(() => {
    const v = currentStatus != null && currentStatus !== '' ? Number(currentStatus) : 2;
    if (v >= 1 && v <= JOB_APPLICATION_STATUS_MAX) setStatusFormStatus(v);
  }, [currentStatus, showStatusMessageForm]);

  const scrollToBottom = () => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
  };

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceToBottom < 80;
  };

  const loadMessages = async () => {
    try {
      let response;
      if (userType === 'admin') {
        response = await apiService.getAdminMessagesByJobApplication(jobApplicationId);
      } else if (userType === 'applicant') {
        response = await apiService.getApplicantMessagesByJobApplication(jobApplicationId);
      } else if (userType === 'business') {
        response = await apiService.getBusinessMessagesByJobApplication(jobApplicationId);
      } else {
        response = await apiService.getCTVMessagesByJobApplication(jobApplicationId);
      }

      if (response.success && response.data?.messages) {
        setMessages(response.data.messages);
        if (response.data.responsibleContact) {
          setResponsibleContact(response.data.responsibleContact);
        }
        if (userType === 'admin') {
          const unreadIds = (response.data.messages || [])
            .filter((m) => [2, 5].includes(m.senderType) && !m.reads?.some((r) => r.readerType === 'admin' && Number(r.adminId) === currentAdminId))
            .map((m) => m.id);
          if (unreadIds.length > 0) {
            await Promise.all(unreadIds.map((id) => apiService.markMessageReadByAdmin(id).catch(() => null)));
            const refreshed = await apiService.getAdminMessagesByJobApplication(jobApplicationId);
            if (refreshed.success && refreshed.data?.messages) {
              setMessages(refreshed.data.messages);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!newMessage.trim() && !selectedAttachment) || sending) return;

    try {
      setSending(true);
      let messageData;
      if (selectedAttachment) {
        messageData = new FormData();
        messageData.append('jobApplicationId', String(parseInt(jobApplicationId, 10)));
        messageData.append('content', newMessage.trim());
        messageData.append('type', 'text');
        if (userType === 'applicant') {
          messageData.append('senderType', '4');
        }
        messageData.append('attachment', selectedAttachment);
      } else {
        messageData = {
          jobApplicationId: parseInt(jobApplicationId, 10),
          content: newMessage.trim(),
          type: 'text'
        };
      }

      let response;
      if (userType === 'admin') {
        response = await apiService.createAdminMessage(messageData);
      } else if (userType === 'applicant') {
        response = await apiService.createApplicantMessage(messageData);
      } else if (userType === 'business') {
        response = await apiService.createBusinessMessage(messageData);
      } else {
        response = await apiService.createCTVMessage(messageData);
      }

      if (response.success) {
        setNewMessage('');
        setSelectedAttachment(null);
        if (attachmentInputRef.current) attachmentInputRef.current.value = '';
        shouldAutoScrollRef.current = true;
        const created = response.data?.message;
        if (created?.id) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === created.id)) return prev;
            return [...prev, created];
          });
        }
        await loadMessages();
      } else {
        alert(response.message || t.chatErrorSendMessage);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert(error?.message || t.chatErrorSendMessage);
    } finally {
      setSending(false);
    }
  };

  const handleSelectAttachment = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedAttachment(file);
  };

  const removeSelectedAttachment = () => {
    setSelectedAttachment(null);
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
  };

  const handleScheduleInterview = async () => {
    console.log('[Frontend] handleScheduleInterview called', { interviewDate, interviewTime, userType, jobApplicationId });
    
    if (!interviewDate || !interviewTime) {
      alert(t.chatErrorInterviewRequired);
      return;
    }

    try {
      const dateTime = new Date(`${interviewDate}T${interviewTime}`);
      console.log('[Frontend] DateTime created:', dateTime.toISOString());
      console.log('[Frontend] userType:', userType, 'typeof:', typeof userType);
      
      // Create calendar event (for both admin and CTV)
      let calendarResponse = { success: true };
      const calendarData = {
        jobApplicationId: parseInt(jobApplicationId),
        eventType: 1, // Interview
        startAt: dateTime.toISOString(),
        title: 'Phỏng vấn ứng viên',
        description: `Lịch phỏng vấn cho đơn ứng tuyển #${jobApplicationId}`,
        ...(collaboratorId && userType === 'admin' && { collaboratorId: parseInt(collaboratorId) })
      };
      
      console.log('[Frontend] Creating calendar event with data:', calendarData);
      
      try {
        if (userType === 'admin') {
          console.log('[Frontend] User is admin, calling apiService.createAdminCalendar...');
          calendarResponse = await apiService.createAdminCalendar(calendarData);
        } else {
          console.log('[Frontend] User is CTV, calling apiService.createCTVCalendar...');
          calendarResponse = await apiService.createCTVCalendar(calendarData);
        }
        
        console.log('[Frontend] Calendar API called, response:', calendarResponse);
        
        if (!calendarResponse || !calendarResponse.success) {
          console.error('[Frontend] Calendar creation failed:', calendarResponse);
          alert(calendarResponse?.message || t.chatErrorCreateSchedule);
          return;
        }
      } catch (error) {
        console.error('[Frontend] Error creating calendar:', error);
        console.error('[Frontend] Error details:', {
          message: error.message,
          stack: error.stack,
          response: error.response
        });
        alert(`${t.chatErrorCreateSchedule}: ${error.message || ''}`);
        return;
      }

      console.log('[Frontend] Calendar response check:', calendarResponse);
      if (calendarResponse && calendarResponse.success) {
        let updateResponse;
        if (userType === 'admin') {
          const updateData = {
            interviewDate: dateTime.toISOString(),
            status: 3
          };
          updateResponse = await apiService.updateAdminJobApplication(jobApplicationId, updateData);
        } else {
          const updateData = {
            interviewDate: dateTime.toISOString(),
            status: 3
          };
          updateResponse = await apiService.updateJobApplication(jobApplicationId, updateData);
        }

        if (updateResponse.success) {
          const messageData = {
            jobApplicationId: parseInt(jobApplicationId),
            content: `Đã đặt lịch phỏng vấn: ${interviewDate} ${interviewTime}`,
            type: 'system'
          };

          await (userType === 'admin'
            ? apiService.createAdminMessage(messageData)
            : apiService.createCTVMessage(messageData));

          setShowInterviewModal(false);
          setInterviewDate('');
          setInterviewTime('');
          loadMessages();
          if (onScheduleInterview) onScheduleInterview();
          alert(t.chatSuccessInterviewScheduled);
        } else {
          alert(updateResponse.message || t.chatErrorUpdateApplication);
        }
      } else {
        alert(calendarResponse.message || t.chatErrorCreateSchedule);
      }
    } catch (error) {
      console.error('Error scheduling interview:', error);
      alert(t.chatErrorCreateSchedule);
    }
  };

  const handleScheduleNyusha = async () => {
    if (!nyushaDate) {
      alert(t.chatErrorNyushaRequired);
      return;
    }

    try {
      const date = new Date(nyushaDate);
      console.log('[Frontend] handleScheduleNyusha called', { nyushaDate, userType, jobApplicationId });
      console.log('[Frontend] userType:', userType, 'typeof:', typeof userType);
      
      // Create calendar event (for both admin and CTV)
      let calendarResponse = { success: true };
      const calendarData = {
        jobApplicationId: parseInt(jobApplicationId),
        eventType: 2, // Nyusha
        startAt: date.toISOString(),
        title: 'Ngày nhập công ty',
        description: `Ngày nhập công ty cho đơn ứng tuyển #${jobApplicationId}`,
        ...(collaboratorId && userType === 'admin' && { collaboratorId: parseInt(collaboratorId) })
      };
      
      console.log('[Frontend] Creating nyusha calendar event with data:', calendarData);
      
      try {
        if (userType === 'admin') {
          console.log('[Frontend] User is admin, calling apiService.createAdminCalendar...');
          calendarResponse = await apiService.createAdminCalendar(calendarData);
        } else {
          console.log('[Frontend] User is CTV, calling apiService.createCTVCalendar...');
          calendarResponse = await apiService.createCTVCalendar(calendarData);
        }
        
        console.log('[Frontend] Calendar API called, response:', calendarResponse);
        
        if (!calendarResponse || !calendarResponse.success) {
          console.error('[Frontend] Calendar creation failed:', calendarResponse);
          alert(calendarResponse?.message || t.chatErrorCreateSchedule);
          return;
        }
      } catch (error) {
        console.error('[Frontend] Error creating calendar:', error);
        console.error('[Frontend] Error details:', {
          message: error.message,
          stack: error.stack,
          response: error.response
        });
        alert(`${t.chatErrorCreateSchedule}: ${error.message || ''}`);
        return;
      }

      console.log('[Frontend] Calendar response check:', calendarResponse);
      if (calendarResponse && calendarResponse.success) {
        let updateResponse;
        if (userType === 'admin') {
          const updateData = {
            nyushaDate: date.toISOString().split('T')[0],
            status: 8
          };
          updateResponse = await apiService.updateAdminJobApplication(jobApplicationId, updateData);
        } else {
          const updateData = {
            nyushaDate: date.toISOString().split('T')[0],
            status: 8
          };
          updateResponse = await apiService.updateJobApplication(jobApplicationId, updateData);
        }

        if (updateResponse.success) {
          const messageData = {
            jobApplicationId: parseInt(jobApplicationId),
            content: `Đã đặt ngày nhập công ty: ${nyushaDate}`,
            type: 'system'
          };

          await (userType === 'admin'
            ? apiService.createAdminMessage(messageData)
            : apiService.createCTVMessage(messageData));

          setShowNyushaModal(false);
          setNyushaDate('');
          loadMessages();
          if (onScheduleNyusha) onScheduleNyusha();
          alert(t.chatSuccessNyushaScheduled);
        } else {
          alert(updateResponse.message || t.chatErrorUpdateApplication);
        }
      } else {
        alert(calendarResponse.message || t.chatErrorCreateSchedule);
      }
    } catch (error) {
      console.error('Error scheduling nyusha:', error);
      alert(t.chatErrorNyushaSchedule);
    }
  };

  const handleConfirmChangeStatus = async () => {
    if (!jobApplicationId || changeStatusSubmitting) return;
    const statusNum = Number(changeStatusSelected);
    if (Number.isNaN(statusNum) || statusNum < 1 || statusNum > JOB_APPLICATION_STATUS_MAX) {
      alert(t.selectValidStatus);
      return;
    }
    if (changeStatusAttachReason && !changeStatusReason.trim()) {
      alert(t.chatReasonRequired || uiText('Vui lòng nhập lý do.', 'Please enter a reason.', '理由を入力してください。'));
      return;
    }
    if (statusNum === interviewScheduleStatus) {
      if (!changeStatusInterviewDate || !changeStatusInterviewTime) {
        alert(t.chatErrorInterviewRequired);
        return;
      }
    }
    if (changeStatusNeedsNyusha && !changeStatusNyushaDate) {
      alert(t.chatErrorNyushaRequired);
      return;
    }
    if (statusNum === STATUS_PAID) {
      const amount = parseFloat(changeStatusAmount);
      if (Number.isNaN(amount) || amount < 0) {
        alert(t.chatErrorPaymentAmountRequired);
        return;
      }
    }

    try {
      setChangeStatusSubmitting(true);
      if (statusNum === STATUS_INTERVIEW_SCHEDULE && userType === 'admin') {
        const dateTime = new Date(`${changeStatusInterviewDate}T${changeStatusInterviewTime}`);
        const calendarData = {
          jobApplicationId: parseInt(jobApplicationId),
          eventType: 1,
          startAt: dateTime.toISOString(),
          title: 'Phỏng vấn ứng viên',
          description: `Lịch phỏng vấn cho đơn ứng tuyển #${jobApplicationId}`,
          ...(collaboratorId && { collaboratorId: parseInt(collaboratorId) })
        };
        const calendarResponse = await apiService.createAdminCalendar(calendarData);
        if (!calendarResponse?.success) {
          alert(calendarResponse?.message || t.chatErrorCreateSchedule);
          return;
        }
        const updateResponse = await apiService.updateAdminJobApplication(jobApplicationId, {
          interviewDate: dateTime.toISOString(),
          status: STATUS_INTERVIEW_SCHEDULE
        });
        if (!updateResponse.success) {
          alert(updateResponse.message || t.chatErrorUpdateApplication);
          return;
        }
        await apiService.createAdminMessage({
          jobApplicationId: parseInt(jobApplicationId),
          content: `Đã đặt lịch phỏng vấn: ${changeStatusInterviewDate} ${changeStatusInterviewTime}`,
          type: 'system'
        });
        setShowChangeStatusModal(false);
        setChangeStatusAttachReason(false);
        setChangeStatusReason('');
        setChangeStatusInterviewDate('');
        setChangeStatusInterviewTime('');
        loadMessages();
        if (onScheduleInterview) onScheduleInterview();
        if (onStatusUpdated) onStatusUpdated();
        alert(t.chatSuccessInterviewScheduled);
      } else if (statusNum === interviewScheduleStatus && userType === 'business') {
        const dateTime = new Date(`${changeStatusInterviewDate}T${changeStatusInterviewTime}`);
        const response = await apiService.updateBusinessApplicationStatus(jobApplicationId, {
          status: statusNum,
          interviewDate: dateTime.toISOString(),
          rejectNote: changeStatusAttachReason ? changeStatusReason.trim() : '',
          forceClearRejectNote: !changeStatusAttachReason,
        });
        if (response.success) {
          setShowChangeStatusModal(false);
          setChangeStatusAttachReason(false);
          setChangeStatusReason('');
          setChangeStatusInterviewDate('');
          setChangeStatusInterviewTime('');
          loadMessages();
          if (onScheduleInterview) onScheduleInterview();
          if (onStatusUpdated) onStatusUpdated();
          alert(response.message || t.chatSuccessInterviewScheduled);
        } else {
          alert(response.message || t.chatErrorStatusChangeFailed);
        }
      } else if (userType === 'business') {
        const rejectNote = changeStatusAttachReason ? changeStatusReason.trim() : '';
        const paymentAmount = statusNum === STATUS_PAID ? parseFloat(changeStatusAmount) : null;
        const response = await apiService.updateBusinessApplicationStatus(jobApplicationId, {
          status: statusNum,
          rejectNote,
          paymentAmount,
          ...(changeStatusNeedsNyusha ? { nyushaDate: changeStatusNyushaDate } : {}),
          forceClearRejectNote: !changeStatusAttachReason,
        });
        if (response.success) {
          setShowChangeStatusModal(false);
          setChangeStatusAttachReason(false);
          setChangeStatusReason('');
          setChangeStatusAmount('');
          setChangeStatusNyushaDate('');
          loadMessages();
          if (onStatusUpdated) onStatusUpdated();
          alert(response.message || (t.updateSuccess || uiText('Cập nhật trạng thái thành công.', 'Status updated successfully.', 'ステータスを更新しました。')));
        } else {
          alert(response.message || t.chatErrorStatusChangeFailed);
        }
      } else {
        const rejectNote = changeStatusAttachReason ? changeStatusReason.trim() : '';
        const paymentAmount = statusNum === STATUS_PAID ? parseFloat(changeStatusAmount) : null;
        const response = await apiService.updateJobApplicationStatus(
          parseInt(jobApplicationId),
          statusNum,
          rejectNote,
          paymentAmount,
          !changeStatusAttachReason
        );
        if (response.success) {
          setShowChangeStatusModal(false);
          setChangeStatusAttachReason(false);
          setChangeStatusReason('');
          setChangeStatusAmount('');
          loadMessages();
          if (onStatusUpdated) onStatusUpdated();
          alert(response.message || (t.updateSuccess || uiText('Cập nhật trạng thái thành công.', 'Status updated successfully.', 'ステータスを更新しました。')));
        } else {
          alert(response.message || t.chatErrorStatusChangeFailed);
        }
      }
    } catch (err) {
      const msg = err?.data?.message || err?.message || t.chatErrorStatusChangeFailed;
      alert(msg);
    } finally {
      setChangeStatusSubmitting(false);
    }
  };

  const handleSendStatusMessage = async (e) => {
    e.preventDefault();
    if (!jobApplicationId || sendingStatusMessage) return;
    if (statusFormStatus === STATUS_PAID) {
      const amount = parseFloat(statusFormPaymentAmount);
      if (Number.isNaN(amount) || amount < 0) {
        alert(t.chatErrorPaymentAmountRequired);
        return;
      }
    }
    const reason = statusFormAttachReason ? statusFormReason.trim() : '';
    const tagLines = statusFormAttachReason
      ? statusFormTags.map((t) => {
        const main = (t.text || '').trim();
        const sub = (t.subTags || []).filter((s) => String(s).trim()).map((s) => '  + ' + String(s).trim());
        return main ? ['+ ' + main, ...sub].join('\n') : sub.join('\n');
      }).filter(Boolean)
      : [];
    const rejectNote = reason + (tagLines.length ? '\n\n' + tagLines.join('\n') : '');
    try {
      setSendingStatusMessage(true);
      const response = await apiService.updateJobApplicationStatus(
        parseInt(jobApplicationId),
        statusFormStatus,
        rejectNote,
        statusFormStatus === STATUS_PAID ? parseFloat(statusFormPaymentAmount) : null,
        !statusFormAttachReason
      );
      if (response.success) {
        setShowStatusMessageForm(false);
        setStatusFormAttachReason(false);
        setStatusFormReason('');
        setStatusFormPaymentAmount('');
        setStatusFormTags([]);
        // Gọi lại tin nhắn ngay để hiển thị thẻ trạng thái vừa gửi (backend đã tạo message)
        await loadMessages();
        if (onStatusUpdated) onStatusUpdated();
      } else {
        alert(response.message || t.chatErrorStatusChangeFailed);
      }
    } catch (err) {
      const msg = err?.data?.message || err?.message || t.chatErrorStatusMessageFailed;
      alert(msg);
    } finally {
      setSendingStatusMessage(false);
    }
  };

  const addStatusFormTag = () => {
    setStatusFormTags((prev) => [...prev, { text: '', subTags: [] }]);
  };

  const addStatusFormSubTag = (tagIndex) => {
    setStatusFormTags((prev) => {
      const next = [...prev];
      const t = next[tagIndex] || { text: '', subTags: [] };
      next[tagIndex] = { ...t, subTags: [...(t.subTags || []), ''] };
      return next;
    });
  };

  const updateStatusFormTag = (tagIndex, text) => {
    setStatusFormTags((prev) => {
      const next = [...prev];
      const t = next[tagIndex] || { text: '', subTags: [] };
      next[tagIndex] = { ...t, text };
      return next;
    });
  };

  const updateStatusFormSubTag = (tagIndex, subIndex, text) => {
    setStatusFormTags((prev) => {
      const next = [...prev];
      const t = next[tagIndex] || { text: '', subTags: [] };
      const sub = [...(t.subTags || [])];
      sub[subIndex] = text;
      next[tagIndex] = { ...t, subTags: sub };
      return next;
    });
  };

  const removeStatusFormTag = (tagIndex) => {
    setStatusFormTags((prev) => prev.filter((_, i) => i !== tagIndex));
  };

  const dateLocale = language === 'ja' ? 'ja-JP' : language === 'en' ? 'en-US' : 'vi-VN';

  const visibleMessages = useMemo(
    () => filterNominationIntroMessagesForLocale(messages, language),
    [messages, language]
  );

  const resolvedContactBarVariant = contactBarVariant ?? (userType === 'business' ? 'subtle' : 'default');

  const showPhoneNotice = useMemo(() => {
    if (!['business', 'collaborator', 'applicant'].includes(userType)) return false;
    if (textMayContainPhoneNumber(newMessage)) return true;
    return visibleMessages.some((m) => {
      const c = m.content;
      if (!c || c === '[Attachment]') return false;
      return textMayContainPhoneNumber(String(c).replace(/<[^>]*>/g, ' '));
    });
  }, [userType, newMessage, visibleMessages]);

  const formatDate = (dateString) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return date.toLocaleString(dateLocale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return dateString;
    }
  };

  const isMarketplaceThread = Boolean(
    statusLabelContext?.businessId
    || statusLabelContext?.sourceType === 'ctv_marketplace'
    || statusLabelContext?.sourceType === 'ctv_nomination'
    || responsibleContact?.chatMode === 'marketplace'
  );

  const formatSenderLabel = (message, adminName) => {
    if (message.senderType === 1) {
      const adminLabel = isMarketplaceThread
        ? (t.chatSenderWs || uiText('Người gửi: WS ({name})', 'Sender: WS ({name})', '送信者: WS（{name}）'))
        : (t.chatSenderAdmin || 'Người gửi: {name}');
      return adminLabel.replace('{name}', adminName || 'Admin');
    }
    if (message.senderType === 2) return t.chatSenderCtv || 'Người gửi: CTV';
    if (message.senderType === 5) {
      const name = message.business?.companyName || responsibleContact?.businessName || uiText('Doanh nghiệp', 'Business', '企業');
      return (t.chatSenderBusiness || uiText('Người gửi: {name}', 'Sender: {name}', '送信者: {name}')).replace('{name}', name);
    }
    return t.chatSenderSystem || 'Người gửi: Hệ thống';
  };

  const formatAdminSeenLabel = (readAdmins, adminReadFlag) => {
    if (readAdmins.length) {
      const names = readAdmins.map((r) => r.name).join(', ');
      return (t.chatAdminsSeenList || 'Những admin đã xem: {names}').replace('{names}', names);
    }
    if (adminReadFlag) return t.chatAdminSeen || 'Admin đã xem';
    return t.chatNoAdminSeen || 'Chưa có admin nào xem';
  };

  const formatCtvSeenLabel = (seen) => (seen ? (t.chatCtvSeen || 'CTV đã xem') : (t.chatCtvNotSeen || 'CTV chưa xem'));
  const formatBusinessSeenLabel = (seen) => (
    seen
      ? (t.chatBusinessSeen || uiText('DN đã xem', 'Business has seen', '企業が既読'))
      : (t.chatBusinessNotSeen || uiText('DN chưa xem', 'Business has not seen', '企業未読'))
  );

  const statusLabel = resolveApplicationStatusLabel(statusFormStatus, language, {
    ...(statusLabelContext || {}),
    collaboratorId: statusLabelContext?.collaboratorId ?? collaboratorId,
  });

  const marketplaceHeaderFallback =
    responsibleContact?.businessName
    || uiText('Doanh nghiệp', 'Business', '企業');
  const resolvedMobileHeaderName = mobileHeaderName
    || (userType === 'ctv' && isMarketplaceThread ? marketplaceHeaderFallback : '')
    || t.chatTitle;

  const embeddedBusiness = embeddedPanel && userType === 'business';
  const bubbleRightBg = embeddedBusiness ? '#0077B6' : BUBBLE_RIGHT_BG;
  const bubbleRightBorder = embeddedBusiness ? '#0077B6' : BUBBLE_RIGHT_BORDER;

  return (
    <div
      className={`flex h-full min-h-0 flex-col overflow-hidden ${
        embeddedBusiness ? 'business-app-ui nomination-chat-embedded' : ''
      } ${
        embeddedPanel
          ? 'rounded-none border-0 shadow-none'
          : 'rounded-2xl border shadow-sm sm:rounded-lg'
      }`}
      style={{ backgroundColor: 'white', borderColor: embeddedPanel ? 'transparent' : CARD_BORDER }}
    >
      {embeddedPanel && !hideEmbeddedHeader ? (
        <div className={`shrink-0 border-b border-slate-100 bg-white ${embeddedBusiness ? 'px-3.5 py-2.5 sm:px-4' : 'px-3 py-2'}`}>
          <p className={`truncate font-semibold text-slate-900 ${embeddedBusiness ? BUSINESS_HP_TEXT.bodyLg : 'text-xs'}`}>{resolvedMobileHeaderName}</p>
          {introJobTitle && introJobTitle !== '—' ? (
            <p className={`truncate text-slate-500 ${embeddedBusiness ? BUSINESS_HP_TEXT.caption : 'text-[10px]'}`}>{introJobTitle}</p>
          ) : null}
        </div>
      ) : null}
      {/* Header */}
      {!embeddedPanel && (
      <div className="border-b px-3 py-2 sm:p-4" style={{ borderColor: CARD_BORDER, backgroundColor: CARD_HEADER_BG }}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h3
              className="hidden min-w-0 items-center gap-2 text-sm font-bold sm:flex"
              style={{ color: '#111827' }}
              title={userType === 'admin' && chatWithApplicant ? uiText('Trao đổi với ứng viên (đơn từ landing)', 'Chat with the candidate (application from landing page)', '候補者とのやり取り（ランディングページからの応募）') : undefined}
            >
              <span
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full sm:h-auto sm:w-auto sm:rounded-none"
                style={{ backgroundColor: '#e0e7ff' }}
              >
                <MessageCircle className="h-4 w-4 flex-shrink-0" style={{ color: '#4f46e5' }} />
              </span>
              <span className="truncate">{resolvedMobileHeaderName}</span>
            </h3>
            <div className="flex min-w-0 items-center gap-2 sm:hidden">
              <div
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase"
                style={{ backgroundColor: '#e0e7ff', color: '#4338ca' }}
              >
                {mobileHeaderAvatar || (userType === 'ctv' && isMarketplaceThread ? 'D' : 'C')}
              </div>
              <p className="truncate text-sm font-semibold" style={{ color: '#111827' }}>
                {resolvedMobileHeaderName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenInfoPanel?.()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-white text-neutral-700 sm:hidden"
            style={{ borderColor: '#e5e7eb' }}
            aria-label={t.nominationInfoBlock}
          >
            <PanelRight className="h-4 w-4" aria-hidden />
          </button>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            {showCvTools && (
              <button
                type="button"
                onClick={openCvModal}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1"
                style={{ color: '#1d4ed8', backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}
              >
                <FileText className="w-3.5 h-3.5" />
                {t.chatViewCv}
              </button>
            )}
            {(userType === 'admin' || (userType === 'business' && !disableBusinessFreeStatusChange)) && (
              <button
                type="button"
                onClick={() => {
                  setChangeStatusSelected((currentStatus != null && currentStatus >= 1 && currentStatus <= JOB_APPLICATION_STATUS_MAX) ? Number(currentStatus) : 2);
                  setChangeStatusReason('');
                  setChangeStatusAttachReason(false);
                  setChangeStatusAmount('');
                  setChangeStatusInterviewDate('');
                  setChangeStatusInterviewTime('');
                  setShowChangeStatusModal(true);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1"
                style={{ color: '#374151', backgroundColor: 'white', borderColor: '#e5e7eb' }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.chatChangeStatusSend}
              </button>
            )}
          </div>
        </div>
      </div>
      )}

      {!chatWithApplicant && userType !== 'applicant' ? (
        <NominationChatContactBar responsibleContact={responsibleContact} variant={resolvedContactBarVariant} />
      ) : null}

      {/* Yêu cầu thanh toán (CTV — sau khi đã vào công ty) */}
      {userType === 'ctv' && Number(currentStatus) >= STATUS_JOINED && Number(currentStatus) !== STATUS_PAID && (
        <div className="border-b px-3 py-2.5 sm:px-4" style={{ borderColor: CARD_BORDER, backgroundColor: '#f0fdf4' }}>
          {paymentRequestLoading ? (
            <p className="text-xs" style={{ color: '#6b7280' }}>{t.chatLoading}</p>
          ) : paymentRequest && paymentRequest.status !== 2 ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: '#166534' }}>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <DollarSign className="h-3.5 w-3.5" />
                {t.chatPaymentRequest}
              </span>
              <span>{t.chatAmount}: {(paymentRequest.amount ?? 0).toLocaleString(dateLocale)}{uiText('đ', 'VND', 'VND')}</span>
              <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ backgroundColor: '#dcfce7', color: '#166534' }}>
                {paymentStatusLabel(paymentRequest.status)}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {!showCtvPaymentForm ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs" style={{ color: '#166534' }}>{t.chatPaymentEligibleHint}</p>
                  {canCtvSendPaymentRequest && (
                    <button
                      type="button"
                      onClick={() => setShowCtvPaymentForm(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: '#16a34a' }}
                    >
                      <DollarSign className="h-3.5 w-3.5" />
                      {t.chatSendPaymentRequest}
                    </button>
                  )}
                </div>
              ) : (
                <form onSubmit={handleCtvSubmitPaymentRequest} className="space-y-2 rounded-lg border bg-white p-3" style={{ borderColor: '#bbf7d0' }}>
                  <p className="text-xs font-semibold" style={{ color: '#166534' }}>{t.chatSendPaymentRequest}</p>
                  <div>
                    <label className="mb-0.5 block text-[10px] font-semibold">{t.chatAmountToPay}</label>
                    <input
                      type="number"
                      value={ctvPaymentAmount}
                      onChange={(e) => setCtvPaymentAmount(e.target.value)}
                      placeholder="500000"
                      min="0"
                      required
                      className="w-full rounded border px-2 py-1.5 text-xs"
                      style={{ borderColor: '#d1d5db' }}
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] font-semibold">{t.chatNote}</label>
                    <input
                      type="text"
                      value={ctvPaymentNote}
                      onChange={(e) => setCtvPaymentNote(e.target.value)}
                      placeholder={t.chatNoteOptional}
                      className="w-full rounded border px-2 py-1.5 text-xs"
                      style={{ borderColor: '#d1d5db' }}
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] font-semibold">{t.chatPaymentAttachmentLabel}</label>
                    <input
                      ref={ctvPaymentFileRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xls,.xlsx"
                      onChange={(e) => setCtvPaymentFile(e.target.files?.[0] || null)}
                      className="w-full text-xs"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={ctvPaymentSubmitting}
                      className="rounded px-3 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: '#16a34a', opacity: ctvPaymentSubmitting ? 0.6 : 1 }}
                    >
                      {ctvPaymentSubmitting ? t.chatSending : t.chatSendPaymentRequest}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCtvPaymentForm(false);
                        setCtvPaymentAmount('');
                        setCtvPaymentNote('');
                        setCtvPaymentFile(null);
                        if (ctvPaymentFileRef.current) ctvPaymentFileRef.current.value = '';
                      }}
                      className="rounded px-3 py-1.5 text-xs font-semibold"
                      style={{ backgroundColor: '#e5e7eb', color: '#374151' }}
                    >
                      {t.cancel}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* Form tin nhắn đổi trạng thái (admin) */}
      {userType === 'admin' && showStatusMessageForm && (
        <form onSubmit={handleSendStatusMessage} className="mx-4 mt-3 mb-2 rounded-xl overflow-hidden flex-shrink-0 border shadow-sm" style={{ borderColor: CARD_BORDER, backgroundColor: CARD_BG }}>
          <div className="px-4 py-3 text-center font-bold text-sm border-b" style={{ backgroundColor: CARD_HEADER_BG, color: '#111827', borderColor: CARD_BORDER }}>
            {statusLabel}
          </div>
          <div className="p-4 space-y-4" style={{ backgroundColor: CARD_BG }}>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                {t.chatStatusLabel}
              </label>
              <select
                value={statusFormStatus}
                onChange={(e) => {
                  const nextStatus = parseInt(e.target.value, 10);
                  setStatusFormStatus(nextStatus);
                  setStatusFormPaymentAmount('');
                  setStatusFormAttachReason(false);
                  setStatusFormReason('');
                  setStatusFormTags([]);
                }}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                style={{ borderColor: '#e5e7eb', backgroundColor: '#fff' }}
              >
                {getJobApplicationStatusOptionsByLanguage(language).map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            {statusFormStatus === STATUS_PAID && (
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                  {t.chatPaymentAmount} <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={statusFormPaymentAmount}
                  onChange={(e) => setStatusFormPaymentAmount(e.target.value)}
                  placeholder={t.chatPaymentAmountPlaceholder}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  style={{ borderColor: '#e5e7eb', backgroundColor: '#fff' }}
                />
              </div>
            )}

            <div className="space-y-2">
              <label className="flex items-start gap-2 text-sm font-medium" style={{ color: '#374151' }}>
                <input
                  type="checkbox"
                  checked={statusFormAttachReason}
                  onChange={(e) => {
                    const checked = !!e.target.checked;
                    setStatusFormAttachReason(checked);
                    if (!checked) {
                      setStatusFormReason('');
                      setStatusFormTags([]);
                    }
                  }}
                  style={{ marginTop: 3, width: 16, height: 16, accentColor: '#2563eb', flexShrink: 0 }}
                />
                <span>{t.reasonNoteOptional || 'Lý do / Ghi chú (tùy chọn)'}</span>
              </label>

              {statusFormAttachReason && (
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                    {uiText('Lý do:', 'Reason:', '理由:')}
                  </label>
                  <textarea
                    value={statusFormReason}
                    onChange={(e) => setStatusFormReason(e.target.value)}
                    placeholder={t.chatReasonPlaceholder}
                    rows={3}
                    className="w-full px-3 py-2 border rounded-lg text-sm resize-y"
                    style={{ borderColor: '#e5e7eb', backgroundColor: '#fff' }}
                  />
                </div>
              )}

              {statusFormStatus !== STATUS_PAID && statusFormAttachReason && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={addStatusFormTag}
                    className="flex items-center gap-1 text-sm font-bold"
                    style={{ color: '#374151' }}
                  >
                    <Plus className="w-4 h-4" /> {t.chatAddTag}
                  </button>
                  {statusFormTags.map((tag, tagIndex) => (
                    <div key={tagIndex} className="pl-4 space-y-1 border-l-2" style={{ borderColor: '#e5e7eb' }}>
                      <div className="flex gap-2 items-center">
                        <input
                          type="text"
                          value={tag.text || ''}
                          onChange={(e) => updateStatusFormTag(tagIndex, e.target.value)}
                          placeholder={t.chatTagPlaceholder}
                          className="flex-1 px-2 py-1 border rounded text-xs"
                          style={{ borderColor: '#e5e7eb' }}
                        />
                        <button
                          type="button"
                          onClick={() => addStatusFormSubTag(tagIndex)}
                          className="text-xs font-bold flex items-center gap-0.5"
                          style={{ color: '#6b7280' }}
                        >
                          <Plus className="w-3 h-3" /> {t.chatSubTag}
                        </button>
                        <button type="button" onClick={() => removeStatusFormTag(tagIndex)} className="p-0.5" style={{ color: '#9ca3af' }}>
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {(tag.subTags || []).map((sub, subIndex) => (
                        <div key={subIndex} className="pl-3 flex gap-2 items-center">
                          <span className="text-xs" style={{ color: '#6b7280' }}>+</span>
                          <input
                            type="text"
                            value={sub}
                            onChange={(e) => updateStatusFormSubTag(tagIndex, subIndex, e.target.value)}
                            placeholder={t.chatSubTagPlaceholder}
                            className="flex-1 px-2 py-1 border rounded text-xs"
                            style={{ borderColor: '#e5e7eb' }}
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowStatusMessageForm(false);
                  setStatusFormAttachReason(false);
                  setStatusFormReason('');
                  setStatusFormPaymentAmount('');
                  setStatusFormTags([]);
                }}
                className="px-4 py-2 border rounded-lg text-sm font-medium"
                style={{ borderColor: '#d1d5db', color: '#374151' }}
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={sendingStatusMessage || (statusFormStatus === STATUS_PAID && !statusFormPaymentAmount.trim())}
                className="px-4 py-2 rounded-lg text-sm font-medium"
                style={{ backgroundColor: '#2563eb', color: '#fff', opacity: sendingStatusMessage ? 0.7 : 1 }}
              >
                {sendingStatusMessage ? t.chatSending : t.chatSendToCtv}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Messages: 2 block nền trái/phải + thẻ màu */}
      <div
        className={`mx-0 my-0 flex min-h-0 flex-1 flex-col overflow-hidden ${
          embeddedPanel ? 'rounded-none border-0' : 'rounded-2xl border sm:mx-3 sm:my-2 sm:rounded-xl'
        }`}
        style={{ borderColor: embeddedPanel ? 'transparent' : '#cbd5e1' }}
      >
        <div className="relative flex-1 min-h-0 flex">
          <div className="absolute inset-0 flex pointer-events-none" aria-hidden>
            <div className="w-1/2" style={{ backgroundColor: CHAT_BG_LEFT }} />
            <div className="w-1/2" style={{ backgroundColor: CHAT_BG_RIGHT }} />
          </div>
          <div
            ref={messagesContainerRef}
            onScroll={handleMessagesScroll}
            className={`relative z-[1] min-h-0 flex-1 overflow-y-auto overscroll-contain ${
              embeddedBusiness ? 'space-y-2.5 bg-slate-50/40 p-3 sm:p-3.5' : embeddedPanel ? 'space-y-2 bg-slate-50/40 p-2.5 sm:p-3' : 'space-y-3 min-h-[220px] sm:min-h-[200px] p-2.5 sm:p-3'
            }`}
          >
            {loading ? (
              <div className="flex items-center justify-center min-h-[160px]">
                <div className="animate-spin rounded-full h-6 w-6 border-2 border-transparent border-t-gray-400" style={{ borderTopColor: '#6b7280' }} />
              </div>
            ) : (
              <>
                {visibleMessages.length === 0 && (
                  <p className={`py-10 text-center text-slate-500 ${embeddedBusiness ? BUSINESS_HP_TEXT.body : 'text-sm'}`}>
                    {userType === 'business' && embeddedPanel
                      ? (t.chatEmptyNominationBusiness || t.chatNoMessages)
                      : t.chatNoMessages}
                  </p>
                )}
                {visibleMessages.map((message) => {
                  const statusParsed = parseStatusMessageContent(message.content);
                  const nominationIntro = isNominationIntroMessage(message.content);
                  const messageDisplayContent = nominationIntro
                    ? getNominationIntroDisplayContent(message.content)
                    : message.content;
                  // Intro is platform system copy — don't frame it as Admin on marketplace CTV↔DN threads
                  const effectiveSenderType = nominationIntro
                    ? (isMarketplaceThread ? 3 : 1)
                    : message.senderType;
                  const isSender =
                    userType === 'admin'
                      ? effectiveSenderType === 1
                      : userType === 'applicant'
                        ? effectiveSenderType === 4
                        : userType === 'business'
                          ? effectiveSenderType === 5
                          : effectiveSenderType === 2;
                  const senderAdminName = getMessageAuthor(message);
                  const sentAtLabel = formatDate(message.createdAt || message.created_at);
                  const senderLabel = formatSenderLabel(message, senderAdminName);
                  const readAdmins = Array.from(
                    new Map(
                      (message.reads || [])
                        .filter((r) => r.readerType === 'admin' && (r.admin || r.adminId))
                        .map((r) => {
                          const adminName = r.admin?.name || r.adminName || `Admin #${r.adminId || ''}`;
                          const adminId = r.admin?.id || r.adminId || adminName;
                          return [adminId, { name: adminName, readAt: r.readAt ? formatDate(r.readAt) : '' }];
                        })
                    ).values()
                  );
                  const adminReadFlag = Boolean(message.isReadByAdmin || message.readByAdmin || readAdmins.length > 0);
                  const adminSeenByLabel = formatAdminSeenLabel(readAdmins, adminReadFlag);
                  const ctvSeenBy = (message.reads || []).some((r) => r.readerType === 'collaborator');
                  const ctvSeenLabel = formatCtvSeenLabel(ctvSeenBy || message.isReadByCollaborator);
                  const isAdminMessage = message.senderType === 1;
                  const isCTVMessage = message.senderType === 2;
                  const isBusinessMessage = message.senderType === 5;
                  const showSenderForAdmin = userType === 'admin';
                  const showSenderForCTV = userType === 'ctv';
                  if (message.senderType === 3 && statusParsed.isStatusChange) {
                    const statusVariant = embeddedBusiness
                      ? 'compact'
                      : (userType === 'admin' ? 'adminSide' : userType === 'business' ? 'adminSide' : 'ctvSide');
                    return (
                      <div
                        key={message.id}
                        className={`flex w-full ${
                          embeddedBusiness || userType === 'ctv'
                            ? 'justify-center'
                            : userType === 'admin' || userType === 'business'
                              ? 'justify-end'
                              : 'justify-start'
                        }`}
                      >
                        <StatusChangeMessageCard
                          statusName={statusParsed.statusName}
                          statusCode={statusParsed.statusCode}
                          reason={statusParsed.reason}
                          tags={statusParsed.tags}
                          paymentAmount={statusParsed.paymentAmount}
                          createdAt={message.createdAt}
                          formatDate={formatDate}
                          variant={statusVariant}
                        />
                      </div>
                    );
                  }

                  const isSystem = (message.senderType === 3 || message.type === 'system') && !nominationIntro;
                  if (isSystem && !statusParsed.isStatusChange) {
                    const displayContent = messageDisplayContent === '[Attachment]' ? '' : messageDisplayContent;
                    if (embeddedBusiness) {
                      return (
                        <EmbeddedChatEvent key={message.id} createdAt={message.createdAt} formatDate={formatDate}>
                          {displayContent || '—'}
                        </EmbeddedChatEvent>
                      );
                    }
                    return (
                      <div key={message.id} className="flex justify-center w-full">
                        <div
                          className="max-w-[90%] rounded-xl px-3 py-2 border-2 shadow-sm"
                          style={{
                            backgroundColor: BUBBLE_SYSTEM_BG,
                            borderColor: BUBBLE_SYSTEM_BORDER,
                          }}
                        >
                          {!!displayContent && (
                            <LinkifiedText
                              text={displayContent}
                              className="text-xs whitespace-pre-wrap font-medium"
                              style={{ color: '#9a3412' }}
                              linkStyle={{ color: '#c2410c', textDecoration: 'underline', wordBreak: 'break-all' }}
                            />
                          )}
                          {message.attachmentUrl && (
                            (() => {
                              const kind = getAttachmentKind(message);
                              if (kind === 'image') {
                                return (
                                  <a href={message.attachmentUrl} target="_blank" rel="noreferrer" className="block mt-1">
                                    <img
                                      src={message.attachmentUrl}
                                      alt={message.attachmentName || 'attachment'}
                                      className="max-w-[220px] max-h-[220px] rounded-lg border"
                                      style={{ borderColor: 'rgba(154,52,18,0.35)' }}
                                    />
                                  </a>
                                );
                              }
                              if (kind === 'video') {
                                return (
                                  <video
                                    controls
                                    className="mt-1 max-w-[220px] max-h-[220px] rounded-lg border"
                                    style={{ borderColor: 'rgba(154,52,18,0.35)' }}
                                    src={message.attachmentUrl}
                                  />
                                );
                              }
                              return (
                                <a
                                  href={message.attachmentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold underline mt-1"
                                  style={{ color: '#9a3412' }}
                                >
                                  <Paperclip className="w-3 h-3" />
                                  {getAttachmentDisplayName(message.attachmentName) || 'attachment'}
                                </a>
                              );
                            })()
                          )}
                          <div className="mt-1 space-y-0.5 text-[10px]" style={{ color: '#c2410c' }}>
                            <p>{sentAtLabel}</p>
                            {showSenderForAdmin && <p>{senderLabel}</p>}
                            {showSenderForAdmin && isAdminMessage && <p>{ctvSeenLabel}</p>}
                            {showSenderForAdmin && isCTVMessage && <p>{adminSeenByLabel}</p>}
                            {showSenderForCTV && isAdminMessage && <p>{senderLabel}</p>}
                            {showSenderForCTV && isSender && (
                              <p>
                                {isMarketplaceThread
                                  ? formatBusinessSeenLabel(Boolean(message.isReadByBusiness))
                                  : (adminSeenByLabel || (t.chatAdminsSeenListEmpty || 'Những admin đã xem'))}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  if (embeddedBusiness && isInterviewReminderContent(messageDisplayContent)) {
                    return (
                      <EmbeddedChatEvent
                        key={message.id}
                        icon={Calendar}
                        createdAt={message.createdAt}
                        formatDate={formatDate}
                      >
                        {messageDisplayContent}
                      </EmbeddedChatEvent>
                    );
                  }

                  const cardStyle = isSender
                    ? {
                        backgroundColor: bubbleRightBg,
                        border: `1px solid ${bubbleRightBorder}`,
                        boxShadow: embeddedBusiness ? 'none' : '0 1px 4px rgba(0, 132, 255, 0.25)',
                      }
                    : {
                        backgroundColor: BUBBLE_LEFT_BG,
                        border: `1px solid ${BUBBLE_LEFT_BORDER}`,
                        boxShadow: embeddedBusiness ? 'none' : '0 1px 3px rgba(0, 0, 0, 0.08)',
                      };

                  return (
                    <div
                      key={message.id}
                      className={`flex w-full items-end gap-1.5 ${isSender ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isSender && (
                        <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-200 font-bold text-slate-700 ring-2 ring-white ${embeddedBusiness ? `h-9 w-9 ${BUSINESS_HP_TEXT.caption}` : 'h-8 w-8 text-[10px]'}`}>
                          {getMessageAvatar(message) ? (
                            <img src={getMessageAvatar(message)} alt={senderAdminName} className="h-full w-full object-cover" />
                          ) : (
                            <span>{getInitials(senderAdminName)}</span>
                          )}
                        </div>
                      )}
                      <div
                        className={`rounded-2xl ${
                          embeddedBusiness ? `max-w-[88%] px-3.5 py-2.5 ${BUSINESS_HP_TEXT.body}` : 'max-w-[78%] px-3 py-2 sm:max-w-[72%]'
                        }`}
                        style={cardStyle}
                      >
                        {messageDisplayContent !== '[Attachment]' && (
                          <LinkifiedText
                            text={messageDisplayContent}
                            className={`whitespace-pre-wrap font-medium ${embeddedBusiness ? BUSINESS_HP_TEXT.body : 'text-xs'}`}
                            style={{ color: isSender ? '#ffffff' : '#050505' }}
                            linkStyle={{
                              color: isSender ? '#dbeafe' : '#2563eb',
                              textDecoration: 'underline',
                              wordBreak: 'break-all',
                            }}
                          />
                        )}
                        {message.attachmentUrl && (
                          (() => {
                            const kind = getAttachmentKind(message);
                            if (kind === 'image') {
                              return (
                                <a href={message.attachmentUrl} target="_blank" rel="noreferrer" className="block mt-1">
                                  <img
                                    src={message.attachmentUrl}
                                    alt={message.attachmentName || 'attachment'}
                                    className="max-w-[240px] max-h-[240px] rounded-lg border"
                                    style={{ borderColor: isSender ? 'rgba(255,255,255,0.45)' : '#d1d5db' }}
                                  />
                                </a>
                              );
                            }
                            if (kind === 'video') {
                              return (
                                <video
                                  controls
                                  className="mt-1 max-w-[240px] max-h-[240px] rounded-lg border"
                                  style={{ borderColor: isSender ? 'rgba(255,255,255,0.45)' : '#d1d5db' }}
                                  src={message.attachmentUrl}
                                />
                              );
                            }
                            return (
                              <a
                                href={message.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold underline mt-1"
                                style={{ color: isSender ? '#ffffff' : '#111827' }}
                              >
                                <Paperclip className="w-3 h-3" />
                                {getAttachmentDisplayName(message.attachmentName) || 'attachment'}
                              </a>
                            );
                          })()
                        )}
                        <div className={`mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 leading-tight opacity-80 ${embeddedBusiness ? BUSINESS_HP_TEXT.caption : 'text-[10px]'}`} style={{ color: isSender ? 'rgba(255,255,255,0.85)' : '#65676b' }}>
                          <span className="whitespace-nowrap">{sentAtLabel}</span>
                          {userType === 'admin' && <span className="whitespace-nowrap">{senderLabel}</span>}
                          {userType === 'admin' && isAdminMessage && <span className="whitespace-nowrap">{formatCtvSeenLabel(message.isReadByCollaborator)}</span>}
                          {userType === 'admin' && isCTVMessage && <span className="inline-flex max-w-full items-center gap-1 whitespace-nowrap overflow-hidden text-ellipsis">{adminSeenByLabel}</span>}
                          {userType === 'admin' && isBusinessMessage && <span className="whitespace-nowrap">{senderLabel}</span>}
                          {userType === 'ctv' && isAdminMessage && <span className="whitespace-nowrap">{senderLabel}</span>}
                          {userType === 'ctv' && isBusinessMessage && <span className="whitespace-nowrap">{senderLabel}</span>}
                          {userType === 'ctv' && isSender && (
                            <span className="inline-flex max-w-full items-center gap-1 whitespace-nowrap overflow-hidden text-ellipsis">
                              {isMarketplaceThread
                                ? formatBusinessSeenLabel(Boolean(message.isReadByBusiness))
                                : (adminSeenByLabel || (t.chatAdminsSeenListEmpty || 'Những admin đã xem'))}
                            </span>
                          )}
                          {userType === 'business' && !isSender && <span className="whitespace-nowrap">{senderLabel}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>

      {/* Input */}
      {showPhoneNotice ? (
        <div
          className={`shrink-0 rounded-lg border px-2.5 py-1.5 leading-snug text-amber-900 ${
            embeddedBusiness ? `mx-3 mb-2 border-amber-100 bg-amber-50/90 px-3 py-2 ${BUSINESS_HP_TEXT.caption}` : embeddedPanel ? 'mx-2.5 mb-1.5 border-amber-100 bg-amber-50/90 text-[10px]' : 'mx-2 mb-1 px-3 py-2 text-xs sm:mx-4'
          }`}
        >
          {t.chatContactInfoNotice}
        </div>
      ) : null}
      <form
        onSubmit={handleSendMessage}
        className={`shrink-0 border-t bg-white ${embeddedBusiness ? 'sticky bottom-0 z-10 px-3 py-2.5 shadow-[0_-2px_8px_rgba(15,23,42,0.04)] sm:px-3.5 sm:py-3' : embeddedPanel ? 'sticky bottom-0 z-10 px-2.5 py-2 shadow-[0_-2px_8px_rgba(15,23,42,0.04)] sm:px-3' : 'px-2 py-1.5 sm:p-4'}`}
        style={{ borderColor: CARD_BORDER }}
      >
        {selectedAttachment && (
          <div className="mb-2 flex items-center justify-between rounded-lg border px-3 py-1.5" style={{ borderColor: '#d1d5db', backgroundColor: '#f9fafb' }}>
            <div className="flex items-center gap-2 min-w-0">
              <Paperclip className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-xs truncate" style={{ color: '#111827' }}>{selectedAttachment.name}</span>
            </div>
            <button type="button" onClick={removeSelectedAttachment} className="p-1" style={{ color: '#6b7280' }}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <div className={`flex gap-1.5 sm:gap-2 ${embeddedPanel ? 'items-center' : 'items-end'}`}>
          <input
            ref={attachmentInputRef}
            type="file"
            onChange={handleSelectAttachment}
            className="hidden"
            disabled={sending}
          />
          <button
            type="button"
            onClick={() => attachmentInputRef.current?.click()}
            className={`flex shrink-0 items-center justify-center rounded-lg border ${
              embeddedBusiness ? 'h-11 w-11' : embeddedPanel ? 'h-10 w-10' : 'h-8 w-8 rounded-full sm:h-auto sm:w-auto sm:rounded-xl sm:px-3 sm:py-2'
            }`}
            style={{ borderColor: '#e5e7eb', color: '#64748b', backgroundColor: '#fff' }}
            disabled={sending}
            aria-label={uiText('Đính kèm', 'Attach', '添付')}
          >
            {embeddedPanel ? <Paperclip className="h-4 w-4" /> : (
              <>
                <Plus className="h-4 w-4 sm:hidden" />
                <Paperclip className="hidden h-4 w-4 sm:block" />
              </>
            )}
          </button>
          {!embeddedPanel ? (
            <button
              type="button"
              onClick={() => attachmentInputRef.current?.click()}
              className="flex h-8 w-8 items-center justify-center rounded-full border text-sm sm:hidden"
              style={{ borderColor: '#e5e7eb', color: '#64748b', backgroundColor: '#fff' }}
              disabled={sending}
            >
              <Camera className="h-4 w-4" />
            </button>
          ) : null}
          <textarea
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              if (embeddedPanel) return;
              const el = e.target;
              el.style.height = 'auto';
              el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
            }}
            onKeyDown={(e) => {
              if (embeddedPanel) return;
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const textarea = e.currentTarget;
                const start = textarea.selectionStart ?? textarea.value.length;
                const end = textarea.selectionEnd ?? textarea.value.length;
                const nextValue = `${textarea.value.slice(0, start)}\n${textarea.value.slice(end)}`;
                setNewMessage(nextValue);
                requestAnimationFrame(() => {
                  textarea.style.height = 'auto';
                  textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
                  const nextPos = start + 1;
                  textarea.selectionStart = nextPos;
                  textarea.selectionEnd = nextPos;
                });
              }
            }}
            placeholder={t.chatMessagePlaceholder}
            rows={1}
            className={`flex-1 resize-none box-border focus:outline-none focus:ring-2 focus:ring-[#0077B6]/20 ${
              embeddedBusiness
                ? `h-11 min-h-11 max-h-11 rounded-lg px-3.5 py-0 leading-[2.75rem] ${BUSINESS_HP_TEXT.body}`
                : embeddedPanel
                  ? 'h-10 min-h-10 max-h-10 rounded-lg px-3 py-0 text-[13px] leading-10'
                  : 'min-h-8 rounded-full px-3 py-2.5 text-sm sm:rounded-xl'
            }`}
            style={{
              backgroundColor: embeddedPanel ? '#fff' : '#f8fafc',
              border: '1px solid #e5e7eb',
              color: '#111827',
              height: embeddedBusiness ? '2.75rem' : embeddedPanel ? '2.5rem' : '32px',
              overflowY: embeddedPanel ? 'hidden' : 'hidden',
            }}
            disabled={sending}
          />
          <button
            type="submit"
            disabled={(!newMessage.trim() && !selectedAttachment) || sending}
            onMouseEnter={() => setHoveredSendButton(true)}
            onMouseLeave={() => setHoveredSendButton(false)}
            className={`flex shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              embeddedBusiness ? 'h-11 w-11' : embeddedPanel ? 'h-10 w-10' : 'h-8 w-8 rounded-xl sm:h-auto sm:w-auto sm:px-4 sm:py-2'
            }`}
            style={{
              backgroundColor: hoveredSendButton ? '#006399' : '#0077B6',
              color: 'white',
              opacity: ((!newMessage.trim() && !selectedAttachment) || sending) ? 0.5 : 1,
              cursor: ((!newMessage.trim() && !selectedAttachment) || sending) ? 'not-allowed' : 'pointer'
            }}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>

      {/* Modal Xem CV — tải ZIP toàn bộ folder snapshot + link chỉnh sửa (Admin & CTV) */}
      {showCvModal && showCvTools && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(15,23,42,0.45)' }}>
          <div
            className="bg-white rounded-xl shadow-xl border max-w-5xl w-full max-h-[90vh] flex flex-col"
            style={{ borderColor: CARD_BORDER }}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0" style={{ borderColor: CARD_BORDER }}>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold" style={{ color: '#111827' }}>
                  {t.chatCvModalTitle}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: '#6b7280' }}>
                  {t.chatCvModalFolderHint}{' '}
                  {usedCvKind === 'original'
                    ? 'CV_original'
                    : usedCvKind === 'template'
                      ? `CV_Template / ${usedTemplateName || '—'}`
                      : '—'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                {candidateEditPath ? (
                  <Link
                    to={candidateEditPath}
                    className="px-3 py-1.5 text-xs rounded-lg border font-medium inline-flex items-center gap-1"
                    style={{ borderColor: '#2563eb', color: '#2563eb', backgroundColor: 'white' }}
                  >
                    {t.chatEditCandidateCv}
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleDownloadCvFolderZip}
                  disabled={downloadingCvZip}
                  className="px-3 py-1.5 text-xs rounded-lg border inline-flex items-center gap-1 font-medium"
                  style={{ borderColor: '#059669', color: '#059669', backgroundColor: '#ecfdf5' }}
                >
                  <Archive className="w-3.5 h-3.5" />
                  {downloadingCvZip ? t.chatLoading : t.chatDownloadFolderZip}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCvModal(false)}
                  className="px-3 py-1.5 text-xs rounded-lg border"
                  style={{ borderColor: '#e5e7eb', color: '#374151', backgroundColor: 'white' }}
                >
                  {t.cancel}
                </button>
              </div>
            </div>
            {cvModalLoading ? (
              <div className="flex-1 flex items-center justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-transparent border-t-blue-600" />
              </div>
            ) : previewCvFiles.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs" style={{ color: '#6b7280' }}>
                {t.chatCvNoFilesInFolder}
              </div>
            ) : (
              <>
                <div className="px-4 pt-3 border-b overflow-x-auto shrink-0" style={{ borderColor: CARD_BORDER }}>
                  <div className="flex gap-2">
                    {previewCvFiles.map((file, idx) => {
                      const title = file.name || file.label || `File ${idx + 1}`;
                      const isActive = idx === activeCvTab;
                      return (
                        <button
                          key={`cv-tab-${idx}`}
                          type="button"
                          onClick={() => setActiveCvTab(idx)}
                          className="px-3 py-1.5 text-xs border-b-2 transition-colors whitespace-nowrap"
                          style={{
                            color: isActive ? '#2563eb' : '#6b7280',
                            borderColor: isActive ? '#2563eb' : 'transparent',
                          }}
                        >
                          {title}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex-1 min-h-0 p-4 overflow-hidden flex flex-col">
                  {previewCvFiles[activeCvTab]?.viewUrl ? (
                    <div className="flex-1 min-h-[min(500px,50vh)] flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                        <span style={{ color: '#6b7280' }}>
                          {previewCvFiles[activeCvTab].name || previewCvFiles[activeCvTab].label || `File ${activeCvTab + 1}`}
                        </span>
                        {previewCvFiles[activeCvTab].downloadUrl && (
                          <a
                            href={previewCvFiles[activeCvTab].downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold underline"
                            style={{ color: '#2563eb' }}
                          >
                            Download
                          </a>
                        )}
                      </div>
                      <div className="flex-1 border rounded-lg min-h-[200px] overflow-hidden" style={{ borderColor: CARD_BORDER }}>
                        <iframe
                          title="CV preview"
                          src={previewCvFiles[activeCvTab].viewUrl}
                          className="w-full h-full min-h-[420px]"
                          style={{ border: 'none' }}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs" style={{ color: '#6b7280' }}>
                      {t.chatCvNoFilesInFolder}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal thay đổi trạng thái */}
      {showChangeStatusModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="rounded-xl shadow-lg border w-full max-w-md mx-4 p-5 bg-white" style={{ borderColor: CARD_BORDER }}>
            <h3 className="text-lg font-bold mb-4" style={{ color: '#111827' }}>{t.changeStatusModalTitle || 'Thay đổi trạng thái'}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>{t.newStatusLabel || 'Trạng thái mới'}</label>
                <select
                  value={changeStatusSelected}
                  onChange={(e) => {
                    setChangeStatusSelected(parseInt(e.target.value, 10));
                    setChangeStatusReason('');
                    setChangeStatusAttachReason(false);
                    setChangeStatusAmount('');
                    setChangeStatusInterviewDate('');
                    setChangeStatusInterviewTime('');
                  }}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  style={{ borderColor: '#e5e7eb' }}
                >
                  {(userType === 'business'
                    ? getBusinessStatusOptions(currentStatus, 'ctv_marketplace', language)
                    : getJobApplicationStatusOptionsByLanguage(language)
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="flex items-start gap-2 text-sm font-medium" style={{ color: '#374151' }}>
                  <input
                    type="checkbox"
                    checked={changeStatusAttachReason}
                    onChange={(e) => {
                      const checked = !!e.target.checked;
                      setChangeStatusAttachReason(checked);
                      if (!checked) setChangeStatusReason('');
                    }}
                    style={{ marginTop: 3, width: 16, height: 16, accentColor: '#2563eb', flexShrink: 0 }}
                  />
                  <span>{t.reasonNoteOptional || 'Lý do / Ghi chú (tùy chọn)'}</span>
                </label>
                {changeStatusAttachReason && (
                  <div className="mt-2">
                    <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                      {uiText('Lý do:', 'Reason:', '理由:')}
                    </label>
                    <textarea
                      value={changeStatusReason}
                      onChange={(e) => setChangeStatusReason(e.target.value)}
                      placeholder={t.placeholderReasonStatus || 'Nhập lý do...'}
                      rows={3}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                )}
              </div>
              {changeStatusNeedsNyusha && (
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                    {t.nyushaDate} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={changeStatusNyushaDate}
                    onChange={(e) => setChangeStatusNyushaDate(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
              )}
              {changeStatusSelected === interviewScheduleStatus && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>{t.chatDate || 'Ngày'}</label>
                    <input
                      type="date"
                      value={changeStatusInterviewDate}
                      onChange={(e) => setChangeStatusInterviewDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>{t.chatTime || 'Giờ'}</label>
                    <input
                      type="time"
                      value={changeStatusInterviewTime}
                      onChange={(e) => setChangeStatusInterviewTime(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </>
              )}
              {changeStatusSelected === STATUS_PAID && (
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                    {t.chatPaymentAmount || 'Số tiền thanh toán'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={changeStatusAmount}
                    onChange={(e) => setChangeStatusAmount(e.target.value)}
                    placeholder={t.chatPaymentAmountPlaceholder || 'VD: 500000'}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                  <p className="text-xs mt-1" style={{ color: '#6b7280' }}>
                    {t.chatPaymentRequestCreatedPaid || uiText('Sẽ tạo đơn thanh toán với trạng thái Đã thanh toán.', 'A payment request will be created with the status Paid.', '支払い済みステータスで支払い依頼が作成されます。')}
                  </p>
                </div>
              )}
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowChangeStatusModal(false);
                  setChangeStatusAttachReason(false);
                  setChangeStatusReason('');
                  setChangeStatusAmount('');
                  setChangeStatusInterviewDate('');
                  setChangeStatusInterviewTime('');
                }}
                className="px-4 py-2 rounded-lg border text-sm font-medium"
                style={{ borderColor: '#e5e7eb', color: '#374151', backgroundColor: 'white' }}
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmChangeStatus}
                disabled={changeStatusSubmitting ||
                  (changeStatusAttachReason && !changeStatusReason.trim()) ||
                  (changeStatusSelected === interviewScheduleStatus && (!changeStatusInterviewDate || !changeStatusInterviewTime)) ||
                  (changeStatusNeedsNyusha && !changeStatusNyushaDate) ||
                  (changeStatusSelected === STATUS_PAID && (Number.isNaN(parseFloat(changeStatusAmount)) || parseFloat(changeStatusAmount) < 0))}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
                style={{ backgroundColor: '#2563eb' }}
              >
                {changeStatusSubmitting ? (t.updating || 'Đang cập nhật...') : (t.updateButton || 'Cập nhật')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interview Modal */}
      {showInterviewModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="rounded-lg p-6 w-96" style={{ backgroundColor: 'white' }}>
            <h3 className="text-lg font-bold mb-4" style={{ color: '#111827' }}>{t.chatScheduleInterviewTitle}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>{t.chatDate}</label>
                <input
                  type="date"
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>{t.chatTime}</label>
                <input
                  type="time"
                  value={interviewTime}
                  onChange={(e) => setInterviewTime(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={() => {
                  setShowInterviewModal(false);
                  setInterviewDate('');
                  setInterviewTime('');
                }}
                onMouseEnter={() => setHoveredInterviewModalCancel(true)}
                onMouseLeave={() => setHoveredInterviewModalCancel(false)}
                className="flex-1 px-4 py-2 border rounded-lg text-sm font-medium transition-colors"
                style={{
                  borderColor: '#d1d5db',
                  color: '#374151',
                  backgroundColor: hoveredInterviewModalCancel ? '#f9fafb' : 'transparent'
                }}
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleScheduleInterview}
                onMouseEnter={() => setHoveredInterviewModalConfirm(true)}
                onMouseLeave={() => setHoveredInterviewModalConfirm(false)}
                className="flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{
                  backgroundColor: hoveredInterviewModalConfirm ? '#2563eb' : '#2563eb',
                  color: 'white'
                }}
              >
                {t.confirm}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Nyusha Modal */}
      {showNyushaModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="rounded-lg p-6 w-96" style={{ backgroundColor: 'white' }}>
            <h3 className="text-lg font-bold mb-4" style={{ color: '#111827' }}>{t.chatScheduleNyushaTitle}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>{t.nyushaDate}</label>
                <input
                  type="date"
                  value={nyushaDate}
                  onChange={(e) => setNyushaDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={() => {
                  setShowNyushaModal(false);
                  setNyushaDate('');
                }}
                onMouseEnter={() => setHoveredNyushaModalCancel(true)}
                onMouseLeave={() => setHoveredNyushaModalCancel(false)}
                className="flex-1 px-4 py-2 border rounded-lg text-sm font-medium transition-colors"
                style={{
                  borderColor: '#d1d5db',
                  color: '#374151',
                  backgroundColor: hoveredNyushaModalCancel ? '#f9fafb' : 'transparent'
                }}
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleScheduleNyusha}
                onMouseEnter={() => setHoveredNyushaModalConfirm(true)}
                onMouseLeave={() => setHoveredNyushaModalConfirm(false)}
                className="flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{
                  backgroundColor: hoveredNyushaModalConfirm ? '#16a34a' : '#16a34a',
                  color: 'white'
                }}
              >
                {t.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NominationChat;

