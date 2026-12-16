import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { ArrowLeft, Coins, Loader2, Save, Trash2 } from 'lucide-react';
import apiService from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { translations } from '../../translations/translations';
import { uiText } from '../../utils/uiText.js';

const CREDIT_TYPE_LABELS = {
  admin_grant: 'Admin cấp',
  admin_deduct: 'Admin khấu trừ',
  usage: 'Sử dụng',
  adjustment: 'Điều chỉnh',
};

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return String(value);
  }
}

export default function AdminBusinessDetailPage() {
  const { businessId } = useParams();
  const location = useLocation();
  const isCreate = businessId === 'create' || location.pathname.endsWith('/business-accounts/create');
  const navigate = useNavigate();
  const { language } = useLanguage();
  const t = translations[language] || translations.vi;

  const [loading, setLoading] = useState(!isCreate);
  const [saving, setSaving] = useState(false);
  const [business, setBusiness] = useState(null);
  const [histories, setHistories] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPagination, setHistoryPagination] = useState({ totalPages: 0 });

  const [form, setForm] = useState({
    companyName: '',
    taxCode: '',
    email: '',
    password: '',
    contactName: '',
    contactTitle: 'Admin',
    contactEmail: '',
    contactPhone: '',
    address: '',
    status: '1',
    credit: '0',
  });

  const [creditForm, setCreditForm] = useState({
    amount: '',
    action: 'grant',
    note: '',
  });
  const [creditLoading, setCreditLoading] = useState(false);

  const loadBusiness = useCallback(async () => {
    if (isCreate) return;
    try {
      setLoading(true);
      const res = await apiService.getAdminBusinessById(businessId);
      if (res?.success && res.data?.business) {
        const b = res.data.business;
        setBusiness(b);
        setForm({
          companyName: b.companyName || '',
          taxCode: b.taxCode || '',
          email: b.email || '',
          password: '',
          contactName: b.contactName || '',
          contactTitle: b.contactTitle || '',
          contactEmail: b.contactEmail || '',
          contactPhone: b.contactPhone || '',
          address: b.address || '',
          status: String(b.status ?? 1),
          credit: String(b.credit ?? 0),
        });
        setHistories(b.creditHistories || []);
      }
    } catch (e) {
      alert(e.message || uiText('Không tải được thông tin', 'Could not load the information', '情報を読み込めませんでした'));
      navigate('/admin/business-accounts');
    } finally {
      setLoading(false);
    }
  }, [businessId, isCreate, navigate]);

  const loadHistory = useCallback(async (page = 1) => {
    if (isCreate) return;
    try {
      const res = await apiService.getAdminBusinessCreditHistory(businessId, { page, limit: 15 });
      if (res?.success) {
        setHistories(res.data?.histories || []);
        setHistoryPagination(res.data?.pagination || { totalPages: 0 });
        if (res.data?.currentCredit != null && business) {
          setBusiness((prev) => (prev ? { ...prev, credit: res.data.currentCredit } : prev));
          setForm((prev) => ({ ...prev, credit: String(res.data.currentCredit) }));
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, [businessId, isCreate, business]);

  useEffect(() => {
    loadBusiness();
  }, [loadBusiness]);

  useEffect(() => {
    if (!isCreate) loadHistory(historyPage);
  }, [historyPage, isCreate, loadHistory]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isCreate) {
        const payload = {
          companyName: form.companyName,
          taxCode: form.taxCode,
          email: form.email,
          password: form.password,
          contactName: form.contactName,
          contactTitle: form.contactTitle,
          contactEmail: form.contactEmail || form.email,
          contactPhone: form.contactPhone,
          address: form.address,
          credit: parseInt(form.credit, 10) || 0,
        };
        const res = await apiService.createAdminBusiness(payload);
        if (res?.success) {
          alert(t.adminBusinessCreateSuccess || 'Tạo thành công');
          navigate(`/admin/business-accounts/${res.data.business.id}`);
        } else alert(res?.message || uiText('Tạo thất bại', 'Creation failed', '作成に失敗しました'));
      } else {
        const res = await apiService.updateAdminBusiness(businessId, {
          companyName: form.companyName,
          taxCode: form.taxCode,
          contactName: form.contactName,
          contactTitle: form.contactTitle,
          contactEmail: form.contactEmail,
          contactPhone: form.contactPhone,
          address: form.address,
          status: parseInt(form.status, 10),
        });
        if (res?.success) {
          alert(t.saved || uiText('Đã lưu', 'Saved', '保存しました'));
          loadBusiness();
        } else alert(res?.message || uiText('Lưu thất bại', 'Save failed', '保存に失敗しました'));
      }
    } catch (err) {
      alert(err.message || uiText('Có lỗi xảy ra', 'An error occurred', 'エラーが発生しました'));
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustCredit = async (e) => {
    e.preventDefault();
    const amount = parseInt(creditForm.amount, 10);
    if (!amount || amount <= 0) {
      alert(uiText('Nhập số credit hợp lệ', 'Enter a valid credit amount', '有効なクレジット数を入力してください'));
      return;
    }
    setCreditLoading(true);
    try {
      const res = await apiService.adjustAdminBusinessCredit(businessId, {
        amount,
        action: creditForm.action,
        note: creditForm.note,
      });
      if (res?.success) {
        setCreditForm({ amount: '', action: 'grant', note: '' });
        setForm((prev) => ({ ...prev, credit: String(res.data?.credit ?? prev.credit) }));
        setBusiness((prev) => (prev ? { ...prev, credit: res.data?.credit } : prev));
        await loadHistory(1);
        setHistoryPage(1);
        alert(res.message || uiText('Đã cập nhật credit', 'Credit updated', 'クレジットを更新しました'));
      } else alert(res?.message || uiText('Thất bại', 'Failed', '失敗しました'));
    } catch (err) {
      alert(err.message || uiText('Thất bại', 'Failed', '失敗しました'));
    } finally {
      setCreditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(uiText('Xóa tài khoản doanh nghiệp này?', 'Delete this business account?', 'この企業アカウントを削除しますか？'))) return;
    try {
      const res = await apiService.deleteAdminBusiness(businessId);
      if (res?.success) navigate('/admin/business-accounts');
      else alert(res?.message || uiText('Xóa thất bại', 'Delete failed', '削除に失敗しました'));
    } catch (e) {
      alert(e.message || uiText('Xóa thất bại', 'Delete failed', '削除に失敗しました'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-gray-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        {t.loading || 'Đang tải...'}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/admin/business-accounts" className="p-2 rounded-lg border hover:bg-gray-50">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900">
            {isCreate
              ? (t.adminBusinessCreate || 'Thêm doanh nghiệp')
              : (business?.companyName || t.adminBusinessDetail || 'Chi tiết doanh nghiệp')}
          </h1>
          {!isCreate && (
            <p className="text-sm text-violet-700 font-semibold mt-0.5 inline-flex items-center gap-1">
              <Coins className="w-4 h-4" />
              {uiText('Credit hiện tại:', 'Current credit:', '現在のクレジット:')} {(business?.credit ?? 0).toLocaleString()}
            </p>
          )}
        </div>
        {!isCreate && (
          <button type="button" onClick={handleDelete} className="inline-flex items-center gap-1 text-sm text-red-600 hover:bg-red-50 px-3 py-2 rounded-lg border border-red-200">
            <Trash2 className="w-4 h-4" />
            {uiText('Xóa', 'Delete', '削除')}
          </button>
        )}
      </div>

      {!isCreate && business && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${
          business.emailVerifiedAt
            ? 'border-green-200 bg-green-50 text-green-800'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}>
          {business.emailVerifiedAt
            ? uiText(`Email đã xác thực (${new Date(business.emailVerifiedAt).toLocaleString('vi-VN')})`, `Email verified (${new Date(business.emailVerifiedAt).toLocaleString('vi-VN')})`, `メール認証済み（${new Date(business.emailVerifiedAt).toLocaleString('vi-VN')}）`)
            : uiText('Email chưa xác thực — DN không thể đăng nhập cho đến khi xác thực email hoặc admin chọn trạng thái «Hoạt động» và lưu.', 'Email not verified — the business cannot sign in until the email is verified or an admin sets the status to “Active” and saves.', 'メール未認証 — メール認証が完了するか、管理者がステータスを「有効」にして保存するまで、企業はログインできません。')}
          {business.approvedAt && (
            <span className="block mt-1 text-xs opacity-80">
              {uiText('Duyệt lúc:', 'Approved at:', '承認日時:')} {new Date(business.approvedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
        <h2 className="font-semibold text-gray-900">{t.adminBusinessInfo || 'Thông tin doanh nghiệp'}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{uiText('Tên doanh nghiệp *', 'Business name *', '企業名 *')}</span>
            <input required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{uiText('Mã số thuế *', 'Tax code *', '税番号 *')}</span>
            <input required value={form.taxCode} onChange={(e) => setForm({ ...form, taxCode: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{uiText('Email đăng nhập *', 'Login email *', 'ログインメール *')}</span>
            <input required type="email" disabled={!isCreate} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2 disabled:bg-gray-50" />
          </label>
          {isCreate && (
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">{uiText('Mật khẩu *', 'Password *', 'パスワード *')}</span>
              <input required type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
            </label>
          )}
          {isCreate && (
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">{uiText('Credit khởi tạo', 'Initial credit', '初期クレジット')}</span>
              <input type="number" min={0} value={form.credit} onChange={(e) => setForm({ ...form, credit: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
            </label>
          )}
          {!isCreate && (
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">{uiText('Trạng thái', 'Status', 'ステータス')}</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2">
                <option value="0">{uiText('Chờ duyệt', 'Pending approval', '承認待ち')}</option>
                <option value="1">{uiText('Hoạt động', 'Active', '有効')}</option>
                <option value="2">{uiText('Từ chối', 'Rejected', '却下')}</option>
                <option value="3">{uiText('Tạm khóa', 'Suspended', '停止中')}</option>
              </select>
            </label>
          )}
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{uiText('Người liên hệ *', 'Contact person *', '担当者 *')}</span>
            <input required value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{uiText('Chức vụ', 'Position', '役職')}</span>
            <input value={form.contactTitle} onChange={(e) => setForm({ ...form, contactTitle: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{uiText('Email liên hệ', 'Contact email', '連絡先メール')}</span>
            <input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{uiText('Số điện thoại *', 'Phone number *', '電話番号 *')}</span>
            <input required value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-gray-700 font-medium">{uiText('Địa chỉ', 'Address', '住所')}</span>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
        </div>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">
          <Save className="w-4 h-4" />
          {saving ? uiText('Đang lưu...', 'Saving...', '保存中...') : (isCreate ? uiText('Tạo tài khoản', 'Create account', 'アカウントを作成') : uiText('Lưu thay đổi', 'Save changes', '変更を保存'))}
        </button>
      </form>

      {!isCreate && (
        <>
          <form onSubmit={handleAdjustCredit} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">{t.adminBusinessAdjustCredit || 'Cấp / khấu trừ credit'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-sm">
                <span className="text-gray-700 font-medium">{uiText('Số credit', 'Credit amount', 'クレジット数')}</span>
                <input type="number" min={1} required value={creditForm.amount} onChange={(e) => setCreditForm({ ...creditForm, amount: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" />
              </label>
              <label className="block text-sm">
                <span className="text-gray-700 font-medium">{uiText('Loại', 'Type', '種類')}</span>
                <select value={creditForm.action} onChange={(e) => setCreditForm({ ...creditForm, action: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2">
                  <option value="grant">{uiText('Cấp credit', 'Grant credit', 'クレジット付与')}</option>
                  <option value="deduct">{uiText('Khấu trừ credit', 'Deduct credit', 'クレジット差引')}</option>
                </select>
              </label>
              <label className="block text-sm sm:col-span-1">
                <span className="text-gray-700 font-medium">{uiText('Ghi chú', 'Note', 'メモ')}</span>
                <input value={creditForm.note} onChange={(e) => setCreditForm({ ...creditForm, note: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2" placeholder={uiText('Lý do điều chỉnh...', 'Reason for adjustment...', '調整理由...')} />
              </label>
            </div>
            <button type="submit" disabled={creditLoading} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
              <Coins className="w-4 h-4" />
              {creditLoading ? uiText('Đang xử lý...', 'Processing...', '処理中...') : uiText('Áp dụng', 'Apply', '適用')}
            </button>
          </form>

          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{t.adminBusinessCreditHistory || 'Lịch sử credit'}</h2>
            </div>
            {histories.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-500">{uiText('Chưa có giao dịch credit', 'No credit transactions yet', 'クレジット取引はまだありません')}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">{uiText('Thời gian', 'Time', '日時')}</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">{uiText('Loại', 'Type', '種類')}</th>
                      <th className="text-right px-4 py-2 font-medium text-gray-600">{uiText('Thay đổi', 'Change', '変動')}</th>
                      <th className="text-right px-4 py-2 font-medium text-gray-600">{uiText('Trước', 'Before', '変更前')}</th>
                      <th className="text-right px-4 py-2 font-medium text-gray-600">{uiText('Sau', 'After', '変更後')}</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">{uiText('Ghi chú', 'Note', 'メモ')}</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Admin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {histories.map((h) => (
                      <tr key={h.id} className="border-t border-gray-100">
                        <td className="px-4 py-2 text-gray-600 whitespace-nowrap">{formatDate(h.createdAt)}</td>
                        <td className="px-4 py-2">{CREDIT_TYPE_LABELS[h.type] || h.type}</td>
                        <td className={`px-4 py-2 text-right font-semibold ${h.changeAmount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {h.changeAmount >= 0 ? '+' : ''}{h.changeAmount}
                        </td>
                        <td className="px-4 py-2 text-right text-gray-600">{h.balanceBefore}</td>
                        <td className="px-4 py-2 text-right font-medium">{h.balanceAfter}</td>
                        <td className="px-4 py-2 text-gray-600 max-w-[200px] truncate" title={h.note || ''}>{h.note || '—'}</td>
                        <td className="px-4 py-2 text-gray-600">{h.admin?.name || h.admin?.email || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {historyPagination.totalPages > 1 && (
              <div className="flex justify-center gap-2 py-3 border-t">
                <button type="button" disabled={historyPage <= 1} onClick={() => setHistoryPage((p) => p - 1)} className="px-3 py-1 text-sm border rounded disabled:opacity-40">{uiText('Trước', 'Previous', '前へ')}</button>
                <span className="text-sm text-gray-600 self-center">{historyPage} / {historyPagination.totalPages}</span>
                <button type="button" disabled={historyPage >= historyPagination.totalPages} onClick={() => setHistoryPage((p) => p + 1)} className="px-3 py-1 text-sm border rounded disabled:opacity-40">{uiText('Sau', 'Next', '次へ')}</button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
