import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Edit,
  Trash2,
  DollarSign,
  Award,
  Building2,
  Info,
  CheckCircle,
  XCircle,
  Briefcase,
  Users,
  Globe,
  CreditCard,
  FileText,
  ClipboardList,
  Link2,
  UserCheck,
} from 'lucide-react';
import apiService from '../../services/api';
import { getCVStatusLabel, getCVStatusStyle } from '../../utils/cvStatus';
import { useLanguage } from '../../context/LanguageContext';
import { formatCollaboratorAcquisitionLines, hasCollaboratorAcquisitionData } from '../../utils/utmTracking';
import { uiText } from '../../utils/uiText.js';

const AdminCollaboratorDetailPage = () => {
  const { collaboratorId } = useParams();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const [collaborator, setCollaborator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('contact');
  const [deleting, setDeleting] = useState(false);
  
  // Hover states
  const [hoveredEditButton, setHoveredEditButton] = useState(false);
  const [hoveredDeleteButton, setHoveredDeleteButton] = useState(false);
  const [hoveredBackToListButton, setHoveredBackToListButton] = useState(false);
  const [hoveredTabIndex, setHoveredTabIndex] = useState(null);
  const [hoveredLinkIndex, setHoveredLinkIndex] = useState(null);

  /** Hồ sơ (cv_storages) gán collaborator_id = CTV này — API admin lọc thêm theo quyền quản lý */
  const [managedCvs, setManagedCvs] = useState([]);
  const [managedCvsLoading, setManagedCvsLoading] = useState(false);
  const [managedCvsTotal, setManagedCvsTotal] = useState(0);
  const [hoveredManagedCvRow, setHoveredManagedCvRow] = useState(null);

  useEffect(() => {
    loadCollaboratorDetail();
  }, [collaboratorId]);

  useEffect(() => {
    if (!collaboratorId) return;
    let cancelled = false;
    (async () => {
      setManagedCvsLoading(true);
      try {
        const res = await apiService.getAdminCVs({
          collaboratorId,
          page: 1,
          limit: 100,
          // Include "creation failed" (cv_storages.status=5) like other admin pages.
          status: '1,3,4,5',
          sortBy: 'updatedAt',
          sortOrder: 'DESC',
        });
        if (cancelled) return;
        if (res.success && res.data) {
          // Frontend requirement: hide all CVs with status=5.
          const cvs = res.data.cvs || [];
          const filteredCvs = cvs.filter((cv) => Number(cv?.status) !== 5);
          setManagedCvs(filteredCvs);
          // Badge count should match what is shown on this page.
          setManagedCvsTotal(filteredCvs.length);
        } else {
          setManagedCvs([]);
          setManagedCvsTotal(0);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) {
          setManagedCvs([]);
          setManagedCvsTotal(0);
        }
      } finally {
        if (!cancelled) setManagedCvsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [collaboratorId]);

  const loadCollaboratorDetail = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.getCollaboratorById(collaboratorId);
      
      if (response.success && response.data?.collaborator) {
        setCollaborator(response.data.collaborator);
      } else {
        setError(response.message || uiText('Không tìm thấy thông tin CTV', 'Collaborator information not found', '協力者情報が見つかりません'));
      }
    } catch (error) {
      console.error('Error loading collaborator detail:', error);
      setError(error.message || uiText('Lỗi khi tải thông tin CTV', 'Error loading collaborator information', '協力者情報の読み込みエラー'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(uiText('Bạn có chắc muốn xóa CTV này? Hành động này không thể hoàn tác.', 'Are you sure you want to delete this collaborator? This action cannot be undone.', 'この協力者を削除しますか？この操作は元に戻せません。'))) {
      return;
    }

    try {
      setDeleting(true);
      const response = await apiService.deleteCollaborator(collaboratorId);
      if (response.success) {
        alert(uiText('Xóa CTV thành công!', 'Collaborator deleted successfully!', 'CTVを削除しました！'));
        navigate('/admin/collaborators');
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi xóa CTV', 'An error occurred while deleting the collaborator', '協力者の削除中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error deleting collaborator:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi xóa CTV', 'An error occurred while deleting the collaborator', '協力者の削除中にエラーが発生しました'));
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('vi-VN', { year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch (e) {
      return dateString;
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return '—';
    try {
      const date = new Date(dateString);
      return date.toLocaleString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return dateString;
    }
  };

  const formatGender = (gender) => {
    if (gender === 1 || gender === '1') return 'Nam';
    if (gender === 2 || gender === '2') return uiText('Nữ', 'Female', '女性');
    if (gender === 3 || gender === '3') return uiText('Khác', 'Other', 'その他');
    return '—';
  };

  const formatStatus = (status) => {
    if (status === 0) return uiText('Ngừng hoạt động', 'Inactive', '停止中');
    if (status === 1) return uiText('Đang hoạt động', 'Active', '稼働中');
    return '—';
  };

  const getStatusColor = (status) => {
    if (status === 1) return { backgroundColor: '#dcfce7', color: '#166534', borderColor: '#86efac' };
    if (status === 0) return { backgroundColor: '#fee2e2', color: '#991b1b', borderColor: '#fca5a5' };
    return { backgroundColor: '#f3f4f6', color: '#1f2937', borderColor: '#d1d5db' };
  };

  const formatOrganizationType = (type) => {
    if (type === 'individual') return uiText('Cá nhân', 'Individual', '個人');
    if (type === 'company') return uiText('Công ty', 'Company', '会社');
    if (type === 'organization') return uiText('Tổ chức', 'Organization', '組織');
    return type || '—';
  };

  const isBusinessCollaborator =
    collaborator?.organizationType === 'company' || collaborator?.organizationType === 'organization';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: '#2563eb' }}></div>
      </div>
    );
  }

  if (error || !collaborator) {
    return (
      <div className="rounded-lg border p-8 text-center" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
        <p className="text-sm" style={{ color: '#dc2626' }}>{error || uiText('Không tìm thấy thông tin CTV', 'Collaborator information not found', '協力者情報が見つかりません')}</p>
        <button
          onClick={() => navigate('/admin/collaborators')}
          onMouseEnter={() => setHoveredBackToListButton(true)}
          onMouseLeave={() => setHoveredBackToListButton(false)}
          className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold"
          style={{
            backgroundColor: hoveredBackToListButton ? '#1d4ed8' : '#2563eb',
            color: 'white'
          }}
        >
          {uiText('Quay lại danh sách', 'Back to list', '一覧に戻る')}
        </button>
      </div>
    );
  }

  const tabs = [
    { id: 'contact', label: uiText('Liên hệ', 'Contact', '連絡先'), icon: Mail },
    { id: 'acquisition', label: uiText('Nguồn đăng ký', 'Registration source', '登録経路'), icon: Link2 },
    { id: 'organization', label: uiText('Tổ chức', 'Organization', '組織'), icon: Building2 },
    { id: 'banking', label: uiText('Ngân hàng', 'Bank', '銀行'), icon: CreditCard },
    { id: 'rank', label: uiText('Cấp độ & Điểm', 'Level & points', 'レベル・ポイント'), icon: Award },
    { id: 'survey', label: uiText('Khảo sát đăng ký (Form HQA)', 'Registration survey (HQA form)', '登録アンケート（HQAフォーム）'), icon: ClipboardList },
  ];

  const initials = (collaborator.name || '')
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'CV';

  const surveyValue = collaborator.registrationSurveyData || collaborator.surveyResponses || collaborator.description;
  const acquisitionLines = formatCollaboratorAcquisitionLines(collaborator, language);
  const businessLicenseUrl = collaborator?.businessLicenseUrl || '';
  const businessTagLabel = language === 'en' ? 'Business' : language === 'ja' ? 'ビジネス' : 'Doanh nghiệp';
  const referredAdmin = collaborator?.referredByAdmin || null;
  const assignedAdmins = collaborator?.assignedAdmins || [];
  const cvAssignmentByCvId = collaborator?.cvAssignmentByCvId || {};

  const getCvAssignedAdminLabel = (cv) => {
    const assignment = cvAssignmentByCvId[String(cv?.id)];
    if (assignment?.admin?.name) return assignment.admin.name;
    if (cv?.admin?.name) return cv.admin.name;
    return '—';
  };

  return (
    <div className="space-y-3">
      {/* Card thông tin cơ bản */}
      <div className="rounded-lg border p-4" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-blue-50 flex items-center justify-center text-xs sm:text-sm font-semibold text-blue-700 border border-blue-100">
              {initials}
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium border" style={getStatusColor(collaborator.status)}>
              {formatStatus(collaborator.status)}
            </span>
          </div>

          {/* Info + actions */}
          <div className="flex-1 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold" style={{ color: '#111827' }}>
                    {collaborator.name || uiText('CTV không tên', 'Unnamed collaborator', '名称未設定の協力者')}
                  </h1>
                  {isBusinessCollaborator && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                      {businessTagLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs mt-1" style={{ color: '#6b7280' }}>
                  {uiText('Mã CTV:', 'Collaborator code:', '協力者コード:')} {collaborator.code || collaboratorId || '—'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => navigate(`/admin/collaborators/${collaboratorId}/edit`)}
                  onMouseEnter={() => setHoveredEditButton(true)}
                  onMouseLeave={() => setHoveredEditButton(false)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors flex items-center gap-1.5"
                  style={{
                    backgroundColor: hoveredEditButton ? '#1d4ed8' : '#2563eb',
                    color: 'white'
                  }}
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{uiText('Chỉnh sửa', 'Edit', '編集')}</span>
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  onMouseEnter={() => !deleting && setHoveredDeleteButton(true)}
                  onMouseLeave={() => setHoveredDeleteButton(false)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors flex items-center gap-1.5"
                  style={{
                    backgroundColor: deleting
                      ? '#fca5a5'
                      : (hoveredDeleteButton ? '#b91c1c' : '#dc2626'),
                    color: 'white',
                    opacity: deleting ? 0.5 : 1,
                    cursor: deleting ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{uiText('Xóa', 'Delete', '削除')}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>Email</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <Mail className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {collaborator.email || '—'}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Số điện thoại', 'Phone number', '電話番号')}</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <Phone className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {collaborator.phone || '—'}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Ngày sinh', 'Date of birth', '生年月日')}</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <Calendar className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {formatDate(collaborator.birthday)}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Giới tính', 'Gender', '性別')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{formatGender(collaborator.gender)}</p>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Địa chỉ', 'Address', '住所')}</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <MapPin className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {collaborator.address || '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Admin giới thiệu / phụ trách */}
      <div className="rounded-lg border p-4" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4" style={{ color: '#2563eb' }} />
            <h2 className="text-sm font-bold" style={{ color: '#111827' }}>
              {language === 'en' ? 'Referring / responsible admin' : language === 'ja' ? '紹介・担当管理者' : 'Admin phụ trách / giới thiệu'}
            </h2>
          </div>
          <Link
            to={`/admin/collaborator-assignments?collaboratorId=${encodeURIComponent(collaboratorId)}`}
            className="text-xs font-semibold whitespace-nowrap"
            style={{ color: '#2563eb' }}
          >
            {language === 'en' ? 'Assign candidate profiles →' : language === 'ja' ? '候補者プロフィールを割り当て →' : 'Phân công hồ sơ ứng viên →'}
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border p-3" style={{ borderColor: '#e5e7eb', backgroundColor: '#f9fafb' }}>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>
              {language === 'en' ? 'Referring admin' : language === 'ja' ? '紹介管理者' : 'Admin giới thiệu CTV'}
            </label>
            {referredAdmin ? (
              <div>
                <p className="text-sm font-semibold" style={{ color: '#111827' }}>{referredAdmin.name || '—'}</p>
                <p className="text-xs mt-0.5" style={{ color: '#6b7280' }}>{referredAdmin.email || '—'}</p>
              </div>
            ) : (
              <p className="text-sm" style={{ color: '#9ca3af' }}>
                {language === 'en' ? 'Not set' : language === 'ja' ? '未設定' : 'Chưa gán admin giới thiệu'}
              </p>
            )}
            <button
              type="button"
              onClick={() => navigate(`/admin/collaborators/${collaboratorId}/edit`)}
              className="mt-2 text-[11px] font-semibold"
              style={{ color: '#2563eb' }}
            >
              {language === 'en' ? 'Edit referring admin' : language === 'ja' ? '紹介管理者を編集' : 'Chỉnh sửa admin giới thiệu'}
            </button>
          </div>
          <div className="rounded-lg border p-3" style={{ borderColor: '#e5e7eb', backgroundColor: '#f9fafb' }}>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>
              {language === 'en' ? 'AdminBackOffice assigned to CVs' : language === 'ja' ? 'プロフィール担当 AdminBackOffice' : 'AdminBackOffice phụ trách hồ sơ'}
            </label>
            {assignedAdmins.length > 0 ? (
              <ul className="space-y-2">
                {assignedAdmins.map((admin) => (
                  <li key={admin.id}>
                    <p className="text-sm font-semibold" style={{ color: '#111827' }}>{admin.name || '—'}</p>
                    <p className="text-xs" style={{ color: '#6b7280' }}>{admin.email || '—'}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm" style={{ color: '#9ca3af' }}>
                {language === 'en' ? 'No CV assignments yet' : language === 'ja' ? 'まだ割り当てがありません' : 'Chưa có hồ sơ được phân công'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="rounded-lg border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
        <div className="flex border-b overflow-x-auto" style={{ borderColor: '#e5e7eb' }}>
          {tabs.map((tab, index) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                onMouseEnter={() => !isActive && setHoveredTabIndex(index)}
                onMouseLeave={() => setHoveredTabIndex(null)}
                className="flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap"
                style={{
                  borderColor: isActive ? '#2563eb' : 'transparent',
                  color: isActive 
                    ? '#2563eb' 
                    : (hoveredTabIndex === index ? '#111827' : '#4b5563'),
                  backgroundColor: isActive 
                    ? '#eff6ff' 
                    : (hoveredTabIndex === index ? '#f9fafb' : 'transparent')
                }}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === 'contact' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>Email</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <Mail className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {collaborator.email || '—'}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Số điện thoại', 'Phone number', '電話番号')}</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <Phone className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {collaborator.phone || '—'}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Quốc gia', 'Country', '国')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{collaborator.country || '—'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Mã bưu điện', 'Postal code', '郵便番号')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{collaborator.postCode || '—'}</p>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Địa chỉ', 'Address', '住所')}</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <MapPin className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {collaborator.address || '—'}
                </p>
              </div>
              {collaborator.facebook && (
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>Facebook</label>
                  <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                    <Globe className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                    <a 
                      href={collaborator.facebook} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      onMouseEnter={() => setHoveredLinkIndex(0)}
                      onMouseLeave={() => setHoveredLinkIndex(null)}
                      style={{
                        color: hoveredLinkIndex === 0 ? '#1d4ed8' : '#2563eb',
                        textDecoration: hoveredLinkIndex === 0 ? 'underline' : 'none'
                      }}
                    >
                      {collaborator.facebook}
                    </a>
                  </p>
                </div>
              )}
              {collaborator.zalo && (
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>Zalo</label>
                  <p className="text-sm" style={{ color: '#111827' }}>{collaborator.zalo}</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'acquisition' && (
            <div className="space-y-4">
              {!hasCollaboratorAcquisitionData(collaborator) ? (
                <p className="text-sm text-gray-500">{uiText('Chưa có dữ liệu nguồn đăng ký / UTM.', 'No registration source / UTM data yet.', '登録経路／UTMデータはまだありません。')}</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {acquisitionLines.map((line) => (
                    <div key={line.key}>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{line.label}</label>
                      <p className="text-sm" style={{ color: '#111827' }}>{line.value}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'organization' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Loại tổ chức', 'Organization type', '組織の種類')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{formatOrganizationType(collaborator.organizationType)}</p>
              </div>
              {collaborator.organizationType !== 'individual' && (
                <>
                  {collaborator.companyName && (
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Tên công ty', 'Company name', '会社名')}</label>
                      <p className="text-sm" style={{ color: '#111827' }}>{collaborator.companyName}</p>
                    </div>
                  )}
                  {collaborator.taxCode && (
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Mã số thuế', 'Tax code', '税番号')}</label>
                      <p className="text-sm" style={{ color: '#111827' }}>{collaborator.taxCode}</p>
                    </div>
                  )}
                  {collaborator.website && (
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>Website</label>
                      <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                        <Globe className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                        <a 
                          href={collaborator.website} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          onMouseEnter={() => setHoveredLinkIndex(1)}
                          onMouseLeave={() => setHoveredLinkIndex(null)}
                          style={{
                            color: hoveredLinkIndex === 1 ? '#1d4ed8' : '#2563eb',
                            textDecoration: hoveredLinkIndex === 1 ? 'underline' : 'none'
                          }}
                        >
                          {collaborator.website}
                        </a>
                      </p>
                    </div>
                  )}
                  {collaborator.businessAddress && (
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Địa chỉ kinh doanh', 'Business address', '事業所住所')}</label>
                      <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                        <MapPin className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                        {collaborator.businessAddress}
                      </p>
                    </div>
                  )}
                  {collaborator.businessLicense && (
                    <div className="md:col-span-2 rounded-lg border p-4 bg-gray-50" style={{ borderColor: '#e5e7eb' }}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Giấy phép kinh doanh', 'Business license', '事業許可証')}</label>
                          <p className="text-sm truncate" style={{ color: '#111827' }}>{collaborator.businessLicense}</p>
                        </div>
                        {businessLicenseUrl && (
                          <a
                            href={businessLicenseUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {language === 'en' ? 'View file' : language === 'ja' ? 'ファイルを見る' : 'Xem file'}
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  {collaborator.organizationLink && (
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Link tổ chức', 'Organization link', '組織リンク')}</label>
                      <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                        <Globe className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                        <a 
                          href={collaborator.organizationLink} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          onMouseEnter={() => setHoveredLinkIndex(2)}
                          onMouseLeave={() => setHoveredLinkIndex(null)}
                          style={{
                            color: hoveredLinkIndex === 2 ? '#1d4ed8' : '#2563eb',
                            textDecoration: hoveredLinkIndex === 2 ? 'underline' : 'none'
                          }}
                        >
                          {collaborator.organizationLink}
                        </a>
                      </p>
                    </div>
                  )}
                </>
              )}
              {collaborator.group && (
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Nhóm', 'Group', 'グループ')}</label>
                  <p className="text-sm" style={{ color: '#111827' }}>{collaborator.group.name || collaborator.group.code || '—'}</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'banking' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Tên ngân hàng', 'Bank name', '銀行名')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{collaborator.bankName || '—'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Số tài khoản', 'Account number', '口座番号')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{collaborator.bankAccount || '—'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Tên chủ tài khoản', 'Account holder name', '口座名義')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{collaborator.bankAccountName || '—'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Chi nhánh', 'Branch', '支店')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{collaborator.bankBranch || '—'}</p>
              </div>
            </div>
          )}

          {activeTab === 'rank' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {collaborator.rankLevel && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Cấp độ', 'Level', 'レベル')}</label>
                    <p className="text-sm font-medium" style={{ color: '#111827' }}>{collaborator.rankLevel.name || '—'}</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Phần trăm hoa hồng', 'Commission percentage', '報酬率')}</label>
                    <p className="text-sm font-medium" style={{ color: '#111827' }}>{collaborator.rankLevel.percent || 0}%</p>
                  </div>
                  {collaborator.rankLevel.pointsRequired && (
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Điểm yêu cầu', 'Required points', '必要ポイント')}</label>
                      <p className="text-sm" style={{ color: '#111827' }}>{collaborator.rankLevel.pointsRequired}</p>
                    </div>
                  )}
                  {collaborator.rankLevel.description && (
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Mô tả cấp độ', 'Level description', 'レベルの説明')}</label>
                      <p className="text-sm" style={{ color: '#111827' }}>{collaborator.rankLevel.description}</p>
                    </div>
                  )}
                </>
              )}
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Điểm hiện tại', 'Current points', '現在のポイント')}</label>
                <p className="text-sm font-medium" style={{ color: '#111827' }}>{collaborator.points || 0}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Ngày tham gia', 'Joined date', '参加日')}</label>
                <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                  <Calendar className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  {formatDate(collaborator.createdAt)}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'survey' && (
            <div className="space-y-4">
              <p className="text-xs" style={{ color: '#6b7280' }}>
                {uiText('Các câu trả lời khảo sát khi CTV đăng ký (Form đăng ký HQA gửi CHÍ). Dữ liệu đồng bộ từ sheet sẽ hiển thị tại đây.', 'Survey answers submitted when the collaborator registered (HQA registration form sent to CHI). Data synced from the sheet will appear here.', '協力者が登録時に回答したアンケート（CHIに送信されたHQA登録フォーム）。シートから同期されたデータがここに表示されます。')}
              </p>
              {surveyValue ? (
                <div className="rounded-lg border p-4 bg-gray-50" style={{ borderColor: '#e5e7eb' }}>
                  <pre className="text-xs whitespace-pre-wrap font-sans" style={{ color: '#111827' }}>
                    {typeof surveyValue === 'string'
                      ? surveyValue
                      : JSON.stringify(surveyValue, null, 2)}
                  </pre>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-6 text-center" style={{ borderColor: '#d1d5db', backgroundColor: '#f9fafb' }}>
                  <ClipboardList className="w-10 h-10 mx-auto mb-2" style={{ color: '#9ca3af' }} />
                  <p className="text-sm" style={{ color: '#6b7280' }}>{uiText('Chưa có dữ liệu khảo sát đăng ký', 'No registration survey data yet', '登録アンケートのデータはまだありません')}</p>
                  <p className="text-xs mt-1" style={{ color: '#9ca3af' }}>{uiText('Dữ liệu từ Form đăng ký HQA (gửi CHÍ) sẽ hiển thị khi được đồng bộ.', 'Data from the HQA registration form (sent to CHI) will appear once synced.', 'HQA登録フォーム（CHIに送信）のデータは同期後に表示されます。')}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Danh sách hồ sơ do CTV quản lý */}
      <div className="rounded-lg border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
        <div className="px-4 py-3 border-b flex items-center justify-between gap-2 flex-wrap" style={{ borderColor: '#e5e7eb' }}>
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 flex-shrink-0" style={{ color: '#2563eb' }} />
            <h2 className="text-sm font-bold" style={{ color: '#111827' }}>
              {uiText('Hồ sơ ứng viên do CTV này quản lý', 'Candidate profiles managed by this collaborator', 'この協力者が管理する候補者プロフィール')}
            </h2>
            {!managedCvsLoading && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full border" style={{ color: '#6b7280', borderColor: '#e5e7eb', backgroundColor: '#f9fafb' }}>
                {managedCvsTotal} {uiText('hồ sơ', 'profiles', '件のプロフィール')}
              </span>
            )}
          </div>
          <Link
            to="/admin/candidates"
            className="text-xs font-semibold whitespace-nowrap"
            style={{ color: '#2563eb' }}
          >
            {uiText('Mở danh sách ứng viên →', 'Open candidate list →', '候補者一覧を開く →')}
          </Link>
        </div>
        <div className="p-4 overflow-x-auto">
          {managedCvsLoading ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: '#2563eb' }} />
            </div>
          ) : managedCvs.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: '#6b7280' }}>
              {uiText('Chưa có hồ sơ nào được gán cho CTV này (hoặc không thuộc phạm vi quản lý của tài khoản admin hiện tại).', 'No profiles are assigned to this collaborator yet (or they are outside the management scope of the current admin account).', 'この協力者に割り当てられたプロフィールはまだありません（または現在の管理者アカウントの管理範囲外です）。')}
            </p>
          ) : (
            <table className="w-full text-xs min-w-[640px]">
              <thead>
                <tr className="border-b" style={{ borderColor: '#e5e7eb' }}>
                  <th className="text-left py-2 pr-3 font-semibold" style={{ color: '#6b7280' }}>{uiText('Mã', 'Code', 'コード')}</th>
                  <th className="text-left py-2 pr-3 font-semibold" style={{ color: '#6b7280' }}>{uiText('Họ tên', 'Full name', '氏名')}</th>
                  <th className="text-left py-2 pr-3 font-semibold" style={{ color: '#6b7280' }}>Email</th>
                  <th className="text-left py-2 pr-3 font-semibold" style={{ color: '#6b7280' }}>{uiText('Trạng thái', 'Status', 'ステータス')}</th>
                  <th className="text-left py-2 pr-3 font-semibold" style={{ color: '#6b7280' }}>
                    {language === 'en' ? 'Assigned admin' : language === 'ja' ? '担当管理者' : 'Admin phụ trách'}
                  </th>
                  <th className="text-left py-2 pr-3 font-semibold" style={{ color: '#6b7280' }}>{uiText('Cập nhật', 'Updated', '更新日')}</th>
                  <th className="text-right py-2 font-semibold" style={{ color: '#6b7280' }}>{uiText('Thao tác', 'Actions', '操作')}</th>
                </tr>
              </thead>
              <tbody>
                {managedCvs.map((cv, idx) => {
                  const st = getCVStatusStyle(cv.status);
                  const id = cv.id;
                  const badgeStyle = {
                    backgroundColor: st.bg,
                    color: st.color,
                    border: `1px solid ${st.border}`,
                  };
                  return (
                    <tr
                      key={id || idx}
                      className="border-b transition-colors"
                      style={{
                        borderColor: '#f3f4f6',
                        backgroundColor: hoveredManagedCvRow === idx ? '#f9fafb' : 'transparent',
                      }}
                      onMouseEnter={() => setHoveredManagedCvRow(idx)}
                      onMouseLeave={() => setHoveredManagedCvRow(null)}
                    >
                      <td className="py-2.5 pr-3 font-mono" style={{ color: '#111827' }}>{cv.code || '—'}</td>
                      <td className="py-2.5 pr-3 font-medium" style={{ color: '#111827' }}>{cv.name || '—'}</td>
                      <td className="py-2.5 pr-3" style={{ color: '#374151' }}>{cv.email || '—'}</td>
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium" style={badgeStyle}>
                          {getCVStatusLabel(cv.status, language)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3" style={{ color: '#374151' }}>
                        {getCvAssignedAdminLabel(cv)}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap" style={{ color: '#6b7280' }}>
                        {formatDateTime(cv.updatedAt || cv.updated_at)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/candidates/${id}`)}
                          className="font-semibold mr-3"
                          style={{ color: '#2563eb' }}
                        >
                          Xem
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/candidates/${id}/edit`)}
                          className="font-semibold"
                          style={{ color: '#374151' }}
                        >
                          {uiText('Sửa', 'Edit', '編集')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {!managedCvsLoading && managedCvsTotal > 100 && (
            <p className="text-[11px] mt-3 text-center" style={{ color: '#9ca3af' }}>
              {uiText('Đang hiển thị tối đa 100 bản ghi mới nhất. Tổng trong hệ thống:', 'Showing at most the 100 latest records. Total in the system:', '最新100件まで表示しています。システム内の合計:')} {managedCvsTotal}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminCollaboratorDetailPage;

