import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiService from '../services/api';
import { uiText } from '../utils/uiText.js';

const ALERT_INITIAL = {
  open: false,
  kind: 'notice',
  title: '',
  message: '',
  variant: 'info',
  confirmLabel: 'OK',
  cancelLabel: 'Hủy',
  hideCancel: false,
  onConfirm: null,
};

/** Map billing service key → key dùng trong BrandingServiceIntakeModal */
export function getIntakeModalServiceKey(billingServiceKey) {
  if (billingServiceKey === 'seminar_campaign') return 'recruitment_event';
  return billingServiceKey;
}

export { getBillingServiceKeyFromIntake } from '../utils/serviceRequestNoteDisplay.js';

export function useServiceRequestIntakeFlow({
  serviceKey,
  serviceTitle,
  onSubmitted,
  defaultNote = '',
  useIntakeModal = true,
}) {
  const navigate = useNavigate();
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [alertModal, setAlertModal] = useState(ALERT_INITIAL);

  const closeAlertModal = useCallback(() => {
    setAlertModal((prev) => ({ ...prev, open: false }));
  }, []);

  const openNoticeModal = useCallback((title, message, variant = 'info', confirmLabel = 'OK') => {
    setAlertModal({
      open: true,
      kind: 'notice',
      title,
      message,
      variant,
      confirmLabel,
      cancelLabel: uiText('Hủy', 'Cancel', 'キャンセル'),
      hideCancel: true,
      onConfirm: null,
    });
  }, []);

  const openConfirmModal = useCallback(({ title, message, onConfirm, variant = 'success', confirmLabel = 'OK' }) => {
    setAlertModal({
      open: true,
      kind: 'confirm',
      title,
      message,
      variant,
      confirmLabel,
      cancelLabel: uiText('Đóng', 'Close', '閉じる'),
      hideCancel: false,
      onConfirm,
    });
  }, []);

  const submitRequest = useCallback(async (note) => {
    if (!serviceKey) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiService.createBusinessServiceRequest({
        serviceKey,
        serviceTitle,
        note: note || defaultNote || undefined,
      });
      if (res?.success) {
        setIntakeOpen(false);
        openConfirmModal({
          title: uiText('Đã gửi yêu cầu', 'Request sent', 'リクエストを送信しました'),
          message: `${res.message || uiText('Đã gửi yêu cầu tới JobShare WS.', 'Request sent to JobShare WS.', 'JobShare WSにリクエストを送信しました。')}\n\n${uiText('Mở mục Tin nhắn để theo dõi?', 'Open Messages to follow up?', 'メッセージを開いて確認しますか？')}`,
          variant: 'success',
          confirmLabel: uiText('Mở Tin nhắn', 'Open Messages', 'メッセージを開く'),
          onConfirm: () => navigate('/business/messages?tab=ws'),
        });
        await onSubmitted?.(res?.data);
      } else {
        const message = res?.message || uiText('Không gửi được yêu cầu. Vui lòng thử lại.', 'Unable to send the request. Please try again.', 'リクエストを送信できませんでした。もう一度お試しください。');
        setError(message);
        openNoticeModal(uiText('Gửi yêu cầu thất bại', 'Failed to send request', 'リクエストの送信に失敗しました'), message, 'error');
      }
    } catch (err) {
      const message = err?.message || uiText('Không gửi được yêu cầu. Vui lòng thử lại.', 'Unable to send the request. Please try again.', 'リクエストを送信できませんでした。もう一度お試しください。');
      setError(message);
      openNoticeModal(uiText('Gửi yêu cầu thất bại', 'Failed to send request', 'リクエストの送信に失敗しました'), message, 'error');
    } finally {
      setSubmitting(false);
    }
  }, [serviceKey, serviceTitle, defaultNote, onSubmitted, openConfirmModal, openNoticeModal, navigate]);

  const openIntake = useCallback(() => {
    setError('');
    if (useIntakeModal) {
      setIntakeOpen(true);
      return;
    }
    submitRequest(defaultNote);
  }, [useIntakeModal, defaultNote, submitRequest]);

  const closeIntake = useCallback(() => {
    if (!submitting) setIntakeOpen(false);
  }, [submitting]);

  const handleIntakeSubmit = useCallback(async ({ note }) => {
    await submitRequest(note);
  }, [submitRequest]);

  return {
    intakeOpen,
    intakeModalServiceKey: getIntakeModalServiceKey(serviceKey),
    openIntake,
    closeIntake,
    handleIntakeSubmit,
    submitting,
    error,
    alertModal,
    closeAlertModal,
    useIntakeModal,
  };
}
