import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search, Loader2, CheckCircle, XCircle, Building2, Coins, Clock,
  Pencil, Trash2,
} from 'lucide-react';
import apiService from '../../services/api';
import { uiText } from '../../utils/uiText.js';

const STATUS_META = {
  pending: { get label() { return uiText('Chờ duyệt', 'Pending', '承認待ち'); }, color: '#d97706', bg: '#fef3c7' },
  approved: { get label() { return uiText('Đã duyệt', 'Approved', '承認済み'); }, color: '#059669', bg: '#d1fae5' },
  rejected: { get label() { return uiText('Từ chối', 'Rejected', '却下'); }, color: '#dc2626', bg: '#fee2e2' },
  cancelled: { get label() { return uiText('Đã hủy', 'Cancelled', 'キャンセル済み'); }, color: '#64748b', bg: '#f1f5f9' },
};

const PAYMENT_LABELS = {
  bank_transfer: 'Chuyển khoản',
  other: 'Khác',
};

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return '—';
  }
}

function CreditEditModal({ open, request, onClose, onSaved }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && request) {
      setAmount(String(request.amount || ''));
      setNote(request.note || '');
      setPaymentMethod(request.paymentMethod || 'bank_transfer');
      setError('');
    }
  }, [open, request]);

  if (!open || !request) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const creditAmount = Math.trunc(Number(amount));
    if (!creditAmount || creditAmount <= 0) {
      setError(uiText('Số credit phải lớn hơn 0', 'Credit amount must be greater than 0', 'クレジット数は0より大きい必要があります'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await apiService.updateAdminCreditRequest(request.id, {
        amount: creditAmount,
        note: note.trim() || undefined,
        paymentMethod,
      });
      if (res?.success) {
        onSaved?.();
        onClose();
      } else {
        setError(res?.message || uiText('Cập nhật thất bại', 'Update failed', '更新に失敗しました'));
      }
    } catch (err) {
      setError(err?.message || uiText('Cập nhật thất bại', 'Update failed', '更新に失敗しました'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl p-4 w-full max-w-md shadow-xl">
        <h3 className="text-sm font-bold text-slate-800 mb-1">{uiText('Sửa yêu cầu', 'Edit request', '依頼を編集')} {request.requestCode}</h3>
        <p className="text-xs text-slate-500 mb-3">{request.business?.companyName || '—'}</p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">{uiText('Số credit *', 'Credits *', 'クレジット数 *')}</span>
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg p-2 outline-none focus:border-blue-400"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">{uiText('Phương thức thanh toán', 'Payment method', '支払い方法')}</span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg p-2 outline-none"
            >
              <option value="bank_transfer">{uiText('Chuyển khoản ngân hàng', 'Bank transfer', '銀行振込')}</option>
              <option value="other">{uiText('Khác', 'Other', 'その他')}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">{uiText('Ghi chú DN', 'Business note', '企業メモ')}</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              className="text-xs border border-slate-200 rounded-lg p-2 outline-none focus:border-blue-400 resize-y"
            />
          </label>
          {error && <div className="text-xs text-red-600 bg-red-50 rounded p-2">{error}</div>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="text-xs px-3 py-1.5 border rounded-lg">{uiText('Hủy', 'Cancel', 'キャンセル')}</button>
            <button
              type="submit"
              disabled={submitting}
              className="text-xs px-3 py-1.5 rounded-lg text-white bg-blue-600 disabled:opacity-50 inline-flex items-center gap-1"
            >
              {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
              {uiText('Lưu', 'Save', '保存')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const AdminCreditRequestsPage = () => {
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get('requestId');

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });
  const [actionId, setActionId] = useState(null);
  const [noteModal, setNoteModal] = useState({ open: false, id: null, action: null, note: '' });
  const [editModal, setEditModal] = useState({ open: false, request: null });

  const loadList = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await apiService.getAdminCreditRequests({
        page,
        limit: 20,
        status: statusFilter || undefined,
        search: searchQuery || undefined,
      });
      if (res?.success && res.data) {
        setRequests(res.data.requests || []);
        setPagination(res.data.pagination || { total: 0, totalPages: 0 });
      } else {
        setRequests([]);
        setError(res?.message || uiText('Không tải được danh sách', 'Could not load the list', '一覧を読み込めませんでした'));
      }
    } catch (e) {
      console.error(e);
      setRequests([]);
      setError(uiText('Không tải được danh sách yêu cầu nạp credit', 'Failed to load the credit top-up request list', 'クレジットチャージのリクエスト一覧の読み込みに失敗しました'));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, searchQuery]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const runAction = async (id, action, note) => {
    setActionId(id);
    try {
      const res = action === 'approve'
        ? await apiService.approveAdminCreditRequest(id, { adminNote: note })
        : await apiService.rejectAdminCreditRequest(id, { adminNote: note });

      if (res?.success) {
        alert(res.message || uiText('Đã xử lý yêu cầu', 'Request processed', '依頼を処理しました'));
        setNoteModal({ open: false, id: null, action: null, note: '' });
        loadList();
      } else {
        alert(res?.message || uiText('Xử lý thất bại', 'Processing failed', '処理に失敗しました'));
      }
    } catch (e) {
      console.error(e);
      alert(uiText('Xử lý thất bại', 'Processing failed', '処理に失敗しました'));
    } finally {
      setActionId(null);
    }
  };

  const handleCancel = async (req) => {
    if (!window.confirm(uiText(`Hủy yêu cầu ${req.requestCode}?`, `Cancel request ${req.requestCode}?`, `依頼${req.requestCode}をキャンセルしますか？`))) return;
    setActionId(req.id);
    try {
      const res = await apiService.deleteAdminCreditRequest(req.id);
      if (res?.success) {
        alert(res.message || uiText('Đã hủy yêu cầu', 'Request cancelled', '依頼をキャンセルしました'));
        loadList();
      } else {
        alert(res?.message || uiText('Hủy thất bại', 'Cancellation failed', 'キャンセルに失敗しました'));
      }
    } catch (e) {
      console.error(e);
      alert(uiText('Hủy thất bại', 'Cancellation failed', 'キャンセルに失敗しました'));
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="p-3 md:p-4 max-w-6xl mx-auto">
      <div className="mb-4">
        <h1 className="text-lg font-bold text-slate-800">{uiText('Yêu cầu nạp credit (Doanh nghiệp)', 'Credit top-up requests (Businesses)', 'クレジットチャージ依頼（企業）')}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {uiText('Doanh nghiệp gửi yêu cầu nạp credit qua portal Business. Duyệt để cộng credit vào tài khoản.', 'Businesses submit credit top-up requests via the Business portal. Approve to add credit to their account.', '企業はBusinessポータルからクレジットチャージを依頼します。承認するとアカウントにクレジットが加算されます。')}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3 mb-3 flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-2 py-1.5 flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={uiText('Tìm doanh nghiệp, email...', 'Search businesses, email...', '企業、メールを検索...')}
            className="bg-transparent outline-none text-xs w-full text-slate-700"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700"
        >
          <option value="">{uiText('Tất cả trạng thái', 'All statuses', 'すべてのステータス')}</option>
          <option value="pending">{uiText('Chờ duyệt', 'Pending approval', '承認待ち')}</option>
          <option value="approved">{uiText('Đã duyệt', 'Approved', '承認済み')}</option>
          <option value="rejected">{uiText('Từ chối', 'Rejected', '却下')}</option>
          <option value="cancelled">{uiText('Đã hủy', 'Cancelled', 'キャンセル済み')}</option>
        </select>
        {statusFilter === 'pending' && pagination.total > 0 && (
          <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded-full">
            {pagination.total} {uiText('chờ duyệt', 'pending approval', '承認待ち')}
          </span>
        )}
      </div>

      {error && (
        <div className="mb-3 p-2 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          {uiText('Đang tải...', 'Loading...', '読み込み中...')}
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
          {uiText('Không có yêu cầu nạp credit', 'No credit top-up requests', 'クレジットチャージ依頼はありません')}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {requests.map((req) => {
            const st = STATUS_META[req.status] || STATUS_META.pending;
            const isHighlighted = highlightId && String(req.id) === String(highlightId);
            return (
              <div
                key={req.id}
                className={`bg-white rounded-xl border p-3 ${isHighlighted ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs font-bold text-slate-800">{req.requestCode}</span>
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ color: st.color, background: st.bg }}
                      >
                        {st.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-700 mb-1">
                      <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="font-semibold">{req.business?.companyName || '—'}</span>
                      {req.business?.email ? (
                        <span className="text-slate-400">· {req.business.email}</span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-700 mb-1">
                      <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="font-semibold">
                        {Number(req.amount || 0).toLocaleString('vi-VN')} credit
                      </span>
                      <span className="text-slate-400">
                        · {PAYMENT_LABELS[req.paymentMethod] || req.paymentMethod || '—'}
                      </span>
                      {req.business?.credit != null && (
                        <span className="text-slate-400">
                          {uiText('· Hiện có:', '· Current:', '· 現在:')} {Number(req.business.credit).toLocaleString('vi-VN')} credit
                        </span>
                      )}
                    </div>
                    {req.note && (
                      <div className="text-[11px] text-slate-500 mt-1 bg-slate-50 rounded px-2 py-1">
                        {uiText('Ghi chú DN:', 'Business note:', '企業メモ:')} {req.note}
                      </div>
                    )}
                    {req.adminNote && (
                      <div className="text-[11px] text-slate-500 mt-1">
                        {uiText('Phản hồi admin:', 'Admin reply:', '管理者の返信:')} {req.adminNote}
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-2">
                      <Clock className="w-3 h-3" />
                      {uiText('Gửi:', 'Sent:', '送信:')} {formatDate(req.requestedAt)}
                      {req.handledAt ? uiText(` · Xử lý: ${formatDate(req.handledAt)}`, ` · Processed: ${formatDate(req.handledAt)}`, ` · 処理日: ${formatDate(req.handledAt)}`) : ''}
                      {req.handledByAdmin?.name ? ` · ${req.handledByAdmin.name}` : ''}
                    </div>
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={actionId === req.id}
                        onClick={() => setEditModal({ open: true, request: req })}
                        className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 px-2.5 py-1.5 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {uiText('Sửa', 'Edit', '編集')}
                      </button>
                      <button
                        type="button"
                        disabled={actionId === req.id}
                        onClick={() => handleCancel(req)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 px-2.5 py-1.5 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {uiText('Hủy', 'Cancel', 'キャンセル')}
                      </button>
                      <button
                        type="button"
                        disabled={actionId === req.id}
                        onClick={() => setNoteModal({ open: true, id: req.id, action: 'approve', note: '' })}
                        className="flex items-center gap-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-2.5 py-1.5 rounded-lg"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        {uiText('Duyệt', 'Approve', '承認')}
                      </button>
                      <button
                        type="button"
                        disabled={actionId === req.id}
                        onClick={() => setNoteModal({ open: true, id: req.id, action: 'reject', note: '' })}
                        className="flex items-center gap-1 text-[11px] font-semibold text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-50 px-2.5 py-1.5 rounded-lg"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {uiText('Từ chối', 'Reject', '却下')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="text-xs px-2 py-1 border rounded disabled:opacity-40"
          >
            {uiText('Trước', 'Previous', '前へ')}
          </button>
          <span className="text-xs text-slate-500">{page}/{pagination.totalPages}</span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="text-xs px-2 py-1 border rounded disabled:opacity-40"
          >
            {uiText('Sau', 'Next', '次へ')}
          </button>
        </div>
      )}

      {noteModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl p-4 w-full max-w-md shadow-xl">
            <h3 className="text-sm font-bold text-slate-800 mb-2">
              {noteModal.action === 'approve' ? uiText('Duyệt yêu cầu nạp credit', 'Approve credit top-up request', 'クレジットチャージ依頼を承認') : uiText('Từ chối yêu cầu', 'Reject request', '依頼を却下')}
            </h3>
            <textarea
              value={noteModal.note}
              onChange={(e) => setNoteModal((m) => ({ ...m, note: e.target.value }))}
              placeholder={uiText('Ghi chú admin (tuỳ chọn)', 'Admin note (optional)', '管理者メモ（任意）')}
              rows={3}
              className="w-full text-xs border border-slate-200 rounded-lg p-2 mb-3 outline-none focus:border-blue-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModal({ open: false, id: null, action: null, note: '' })}
                className="text-xs px-3 py-1.5 border rounded-lg"
              >
                {uiText('Đóng', 'Close', '閉じる')}
              </button>
              <button
                type="button"
                disabled={actionId != null}
                onClick={() => runAction(noteModal.id, noteModal.action, noteModal.note)}
                className="text-xs px-3 py-1.5 rounded-lg text-white bg-blue-600 disabled:opacity-50"
              >
                {uiText('Xác nhận', 'Confirm', '確認')}
              </button>
            </div>
          </div>
        </div>
      )}

      <CreditEditModal
        open={editModal.open}
        request={editModal.request}
        onClose={() => setEditModal({ open: false, request: null })}
        onSaved={loadList}
      />
    </div>
  );
};

export default AdminCreditRequestsPage;
