import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search, Loader2, CheckCircle, XCircle, Building2, FileText, Clock, Plus, Trash2, MessageSquare,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import apiService from '../../services/api';
import { uiText } from '../../utils/uiText.js';

const STATUS_META = {
  pending: { label: 'Chờ duyệt', color: '#d97706', bg: '#fef3c7' },
  approved: { label: 'Đã gửi gợi ý', color: '#059669', bg: '#d1fae5' },
  rejected: { label: 'Từ chối', color: '#dc2626', bg: '#fee2e2' },
  cancelled: { label: 'Đã hủy', color: '#64748b', bg: '#f1f5f9' },
};

const SOURCE_LABEL = { scout: 'Scout', ctv: 'CTV', system: 'Hệ thống' };

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return '—';
  }
}

const ScoutPerformanceRequestsPage = ({ variant = 'admin' }) => {
  const isAdmin = variant === 'admin';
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
  const [noteModal, setNoteModal] = useState({
    open: false,
    id: null,
    action: null,
    note: '',
    triggerCvId: null,
    selectedCvIds: [],
  });
  const [cvSearchInput, setCvSearchInput] = useState('');
  const [cvSearchResults, setCvSearchResults] = useState([]);
  const [cvSearchLoading, setCvSearchLoading] = useState(false);

  const loadList = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = { page, limit: 20, status: statusFilter || undefined, search: searchQuery || undefined };
      const res = isAdmin
        ? await apiService.getAdminScoutPerformanceRequests(params)
        : await apiService.getCtvScoutPerformanceRequests(params);

      if (res?.success && res.data) {
        setRequests(res.data.requests || []);
        setPagination(res.data.pagination || { total: 0, totalPages: 0 });
      } else {
        setRequests([]);
        setError(res?.message || uiText('Không tải được danh sách yêu cầu', 'Could not load the request list', '依頼一覧を読み込めませんでした'));
      }
    } catch (e) {
      console.error(e);
      setRequests([]);
      setError(uiText('Không tải được danh sách yêu cầu Scout Performance', 'Failed to load the Scout Performance request list', 'Scout Performanceリクエスト一覧の読み込みに失敗しました'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, page, statusFilter, searchQuery]);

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

  const searchCandidates = useCallback(async (q) => {
    if (!isAdmin) return;
    setCvSearchLoading(true);
    try {
      const res = await apiService.searchAdminScoutPerformanceCandidates({ search: q || undefined, limit: 25 });
      setCvSearchResults(res?.data?.candidates || []);
    } catch (e) {
      console.error(e);
      setCvSearchResults([]);
    } finally {
      setCvSearchLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!noteModal.open || noteModal.action !== 'approve' || !isAdmin) return;
    const timer = setTimeout(() => searchCandidates(cvSearchInput.trim()), 350);
    return () => clearTimeout(timer);
  }, [noteModal.open, noteModal.action, cvSearchInput, isAdmin, searchCandidates]);

  const runAction = async (id, action, note, recommendationCvIds) => {
    setActionId(id);
    try {
      const body = { note };
      if (action === 'approve') body.recommendationCvIds = recommendationCvIds;
      const res = action === 'approve'
        ? (isAdmin
          ? await apiService.approveAdminScoutPerformanceRequest(id, body)
          : await apiService.approveCtvScoutPerformanceRequest(id, body))
        : (isAdmin
          ? await apiService.rejectAdminScoutPerformanceRequest(id, body)
          : await apiService.rejectCtvScoutPerformanceRequest(id, body));

      if (res?.success) {
        alert(res.message || uiText('Đã xử lý yêu cầu', 'Request processed', '依頼を処理しました'));
        setNoteModal({ open: false, id: null, action: null, note: '', triggerCvId: null, selectedCvIds: [] });
        setCvSearchInput('');
        setCvSearchResults([]);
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

  const openNoteModal = (req, action) => {
    const triggerCvId = req.cvId || req.cv?.id || null;
    setNoteModal({
      open: true,
      id: req.id,
      action,
      note: '',
      triggerCvId,
      selectedCvIds: triggerCvId ? [Number(triggerCvId)] : [],
    });
    setCvSearchInput('');
    if (isAdmin && action === 'approve') searchCandidates('');
  };

  const toggleSelectedCv = (cvId) => {
    setNoteModal((m) => {
      const id = Number(cvId);
      const exists = m.selectedCvIds.includes(id);
      return {
        ...m,
        selectedCvIds: exists
          ? m.selectedCvIds.filter((x) => x !== id)
          : [...m.selectedCvIds, id],
      };
    });
  };

  const selectedCvDetails = useMemo(() => {
    const map = new Map(cvSearchResults.map((c) => [Number(c.id), c]));
    if (noteModal.triggerCvId && !map.has(Number(noteModal.triggerCvId))) {
      const req = requests.find((r) => r.id === noteModal.id);
      if (req?.cv) {
        map.set(Number(noteModal.triggerCvId), {
          id: noteModal.triggerCvId,
          code: req.cv.code,
          name: req.cv.name,
          desiredPosition: req.cv.desiredPosition,
          source: 'scout',
          onScout: true,
        });
      }
    }
    return noteModal.selectedCvIds.map((id) => map.get(Number(id))).filter(Boolean);
  }, [noteModal.selectedCvIds, noteModal.triggerCvId, noteModal.id, cvSearchResults, requests]);

  return (
    <div className="p-3 md:p-4 max-w-6xl mx-auto">
      <div className="mb-4">
        <h1 className="text-lg font-bold text-slate-800">{uiText('Yêu cầu Scout Performance', 'Scout Performance requests', 'Scout Performance依頼')}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {uiText('Doanh nghiệp gửi yêu cầu dịch vụ gợi ý ứng viên. WS tìm hồ sơ phù hợp (Scout / CTV / hệ thống) rồi gửi cho DN — không hiển thị email/SĐT.', 'Businesses submit candidate-suggestion service requests. WS finds suitable profiles (Scout / CTV / system) and sends them to the business — email/phone are not shown.', '企業が候補者提案サービスを依頼します。WSが適したプロフィール（Scout／CTV／システム）を探して企業に送信します。メール・電話番号は表示されません。')}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3 mb-3 flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-2 py-1.5 flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={uiText('Tìm doanh nghiệp, mã CV, vị trí...', 'Search businesses, CV code, position...', '企業、CVコード、職種を検索...')}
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
          <option value="approved">{uiText('Đã gửi gợi ý', 'Suggestions sent', '提案送信済み')}</option>
          <option value="rejected">{uiText('Từ chối', 'Rejected', '却下')}</option>
        </select>
        {statusFilter === 'pending' && pagination.total > 0 && (
          <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded-full">
            {pagination.total} {uiText('chờ duyệt', 'pending', '承認待ち')}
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
          {uiText('Không có yêu cầu Scout Performance', 'No Scout Performance requests', 'Scout Performance依頼はありません')}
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
                      <span className="text-xs font-bold text-slate-800">#{req.id}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ color: st.color, background: st.bg }}>
                        {st.label}
                      </span>
                      {req.recommendationCount > 0 && (
                        <span className="text-[10px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                          {req.recommendationCount} {uiText('gợi ý', 'suggestions', '件の提案')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-700 mb-1">
                      <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="font-semibold">{req.business?.companyName || '—'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 mb-1">
                      <FileText className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                      <span>
                        {uiText('Quan tâm:', 'Interested:', '関心:')} {req.cv?.code || `CV #${req.cvId}`}
                        {req.cv?.desiredPosition ? ` · ${req.cv.desiredPosition}` : ''}
                      </span>
                    </div>
                    {req.message && (
                      <div className="text-[11px] text-slate-500 mt-1 bg-slate-50 rounded px-2 py-1">
                        {uiText('Ghi chú DN:', 'Business note:', '企業メモ:')} {req.message}
                      </div>
                    )}
                    {req.adminNote && (
                      <div className="text-[11px] text-slate-500 mt-1">{uiText('Phản hồi WS:', 'WS reply:', 'WSの返信:')} {req.adminNote}</div>
                    )}
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-2">
                      <Clock className="w-3 h-3" />
                      {uiText('Gửi:', 'Sent:', '送信:')} {formatDate(req.requestedAt)}
                      {req.handledAt ? uiText(` · Xử lý: ${formatDate(req.handledAt)}`, ` · Processed: ${formatDate(req.handledAt)}`, ` · 処理日: ${formatDate(req.handledAt)}`) : ''}
                    </div>
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex gap-1.5 shrink-0 flex-wrap justify-end">
                      {variant === 'admin' && (
                        <Link
                          to={`/admin/public-ctv-chat?tab=business&requestId=${req.id}`}
                          className="flex items-center gap-1 text-[11px] font-semibold text-indigo-700 border border-indigo-200 hover:bg-indigo-50 px-2.5 py-1.5 rounded-lg"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {uiText('Mở chat', 'Open chat', 'チャットを開く')}
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={actionId === req.id}
                        onClick={() => openNoteModal(req, 'approve')}
                        className="flex items-center gap-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-2.5 py-1.5 rounded-lg"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        {uiText('Gửi gợi ý', 'Send suggestions', '提案を送信')}
                      </button>
                      <button
                        type="button"
                        disabled={actionId === req.id}
                        onClick={() => openNoteModal(req, 'reject')}
                        className="flex items-center gap-1 text-[11px] font-semibold text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-50 px-2.5 py-1.5 rounded-lg"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {uiText('Từ chối', 'Reject', '却下')}
                      </button>
                    </div>
                  )}
                  {req.status !== 'pending' && variant === 'admin' && (
                    <Link
                      to={`/admin/public-ctv-chat?tab=business&requestId=${req.id}`}
                      className="flex items-center gap-1 text-[11px] font-semibold text-indigo-700 border border-indigo-200 hover:bg-indigo-50 px-2.5 py-1.5 rounded-lg shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {uiText('Mở chat', 'Open chat', 'チャットを開く')}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="text-xs px-2 py-1 border rounded disabled:opacity-40">{uiText('Trước', 'Previous', '前へ')}</button>
          <span className="text-xs text-slate-500">{page}/{pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="text-xs px-2 py-1 border rounded disabled:opacity-40">{uiText('Sau', 'Next', '次へ')}</button>
        </div>
      )}

      {noteModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl p-4 w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-sm font-bold text-slate-800 mb-2">
              {noteModal.action === 'approve' ? uiText('Gửi gợi ý Scout Performance', 'Send Scout Performance suggestions', 'Scout Performanceの提案を送信') : uiText('Từ chối yêu cầu', 'Reject request', '依頼を却下')}
            </h3>
            {noteModal.action === 'approve' && isAdmin && (
              <div className="mb-3">
                <div className="text-xs font-semibold text-slate-700 mb-1">Ứng viên gợi ý ({noteModal.selectedCvIds.length})</div>
                {selectedCvDetails.length > 0 && (
                  <div className="flex flex-col gap-1 mb-2">
                    {selectedCvDetails.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-xs bg-slate-50 rounded px-2 py-1.5 border border-slate-200">
                        <span>{c.code || `#${c.id}`} · {c.name || c.desiredPosition || '—'} · {SOURCE_LABEL[c.source] || c.source}</span>
                        <button type="button" onClick={() => toggleSelectedCv(c.id)} className="text-red-500 p-0.5"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-2 py-1.5 mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={cvSearchInput}
                    onChange={(e) => setCvSearchInput(e.target.value)}
                    placeholder={uiText('Tìm CV trong hệ thống (mã, tên, vị trí...)', 'Search CVs in the system (code, name, position...)', 'システム内のCVを検索（コード、氏名、職種...）')}
                    className="bg-transparent outline-none text-xs w-full"
                  />
                </div>
                {cvSearchLoading ? (
                  <div className="text-xs text-slate-400 py-2 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> {uiText('Đang tìm...', 'Searching...', '検索中...')}</div>
                ) : (
                  <div className="max-h-40 overflow-y-auto border border-slate-100 rounded-lg">
                    {cvSearchResults.length === 0 ? (
                      <div className="text-xs text-slate-400 p-2 text-center">{uiText('Không có kết quả', 'No results', '結果がありません')}</div>
                    ) : cvSearchResults.map((c) => {
                      const selected = noteModal.selectedCvIds.includes(Number(c.id));
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleSelectedCv(c.id)}
                          className={`w-full text-left text-xs px-2 py-1.5 border-b border-slate-50 flex items-center justify-between ${selected ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                        >
                          <span>{c.code || `#${c.id}`} · {c.name || '—'} · {c.desiredPosition || '—'}</span>
                          <span className="text-[10px] text-slate-400">{SOURCE_LABEL[c.source] || c.source}{selected ? ' ✓' : ''}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {noteModal.action === 'approve' && !isAdmin && (
              <p className="text-xs text-slate-500 mb-2">{uiText('Hồ sơ trigger sẽ được gửi làm gợi ý mặc định.', 'The trigger profile will be sent as the default suggestion.', 'トリガーとなったプロフィールがデフォルトの提案として送信されます。')}</p>
            )}
            <textarea
              value={noteModal.note}
              onChange={(e) => setNoteModal((m) => ({ ...m, note: e.target.value }))}
              placeholder={uiText('Ghi chú gửi doanh nghiệp (tuỳ chọn)', 'Note to the business (optional)', '企業へのメモ（任意）')}
              rows={3}
              className="w-full text-xs border border-slate-200 rounded-lg p-2 mb-3 outline-none focus:border-blue-400"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNoteModal({ open: false, id: null, action: null, note: '', triggerCvId: null, selectedCvIds: [] })} className="text-xs px-3 py-1.5 border rounded-lg">{uiText('Hủy', 'Cancel', 'キャンセル')}</button>
              <button
                type="button"
                disabled={actionId != null || (noteModal.action === 'approve' && noteModal.selectedCvIds.length === 0)}
                onClick={() => runAction(noteModal.id, noteModal.action, noteModal.note, noteModal.selectedCvIds)}
                className="text-xs px-3 py-1.5 rounded-lg text-white bg-blue-600 disabled:opacity-50"
              >
                {uiText('Xác nhận', 'Confirm', '確認')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScoutPerformanceRequestsPage;
