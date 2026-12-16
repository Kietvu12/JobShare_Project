import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiService from '../../services/api';
import {
  ArrowLeft,
  Users,
  Edit,
  Trash2,
  UserPlus,
  UserMinus,
  BarChart3,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  User,
  Mail,
  Phone,
} from 'lucide-react';
import { uiText } from '../../utils/uiText.js';

const GroupDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('info');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showRemoveModal, setShowRemoveModal] = useState(null);
  const [availableAdmins, setAvailableAdmins] = useState([]);
  const [selectedAdminId, setSelectedAdminId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [removing, setRemoving] = useState(false);
  
  // Hover states
  const [hoveredBackButton, setHoveredBackButton] = useState(false);
  const [hoveredEditButton, setHoveredEditButton] = useState(false);
  const [hoveredTabInfo, setHoveredTabInfo] = useState(false);
  const [hoveredTabAdmins, setHoveredTabAdmins] = useState(false);
  const [hoveredTabStatistics, setHoveredTabStatistics] = useState(false);
  const [hoveredAssignAdminButton, setHoveredAssignAdminButton] = useState(false);
  const [hoveredRemoveAdminButtonIndex, setHoveredRemoveAdminButtonIndex] = useState(null);
  const [hoveredCancelAssignButton, setHoveredCancelAssignButton] = useState(false);
  const [hoveredConfirmAssignButton, setHoveredConfirmAssignButton] = useState(false);
  const [hoveredCancelRemoveButton, setHoveredCancelRemoveButton] = useState(false);
  const [hoveredConfirmRemoveButton, setHoveredConfirmRemoveButton] = useState(false);

  useEffect(() => {
    if (id && id !== 'new') {
      loadGroupDetail();
      loadStatistics();
    }
  }, [id]);

  const loadGroupDetail = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.getGroupById(id);
      
      if (response.success && response.data?.group) {
        setGroup(response.data.group);
      } else {
        setError(response.message || uiText('Không tìm thấy thông tin nhóm', 'Group information not found', 'グループ情報が見つかりません'));
      }
    } catch (error) {
      console.error('Error loading group detail:', error);
      setError(error.message || uiText('Lỗi khi tải thông tin nhóm', 'Error loading group information', 'グループ情報の読み込みエラー'));
    } finally {
      setLoading(false);
    }
  };

  const loadStatistics = async () => {
    try {
      const response = await apiService.getGroupStatistics(id);
      if (response.success && response.data) {
        setStatistics(response.data.statistics);
      }
    } catch (error) {
      console.error('Error loading statistics:', error);
    }
  };

  const loadAvailableAdmins = async () => {
    try {
      const response = await apiService.getAdmins({ role: 3, limit: 1000 }); // Admin CA Team
      if (response.success && response.data?.admins) {
        // Filter out admins already in this group
        const adminsInGroup = group?.admins?.map(a => a.id) || [];
        const available = response.data.admins.filter(a => !adminsInGroup.includes(a.id));
        setAvailableAdmins(available);
      }
    } catch (error) {
      console.error('Error loading available admins:', error);
    }
  };

  const handleAssignAdmin = async () => {
    if (!selectedAdminId) {
      alert(uiText('Vui lòng chọn admin', 'Please select an admin', '管理者を選択してください'));
      return;
    }

    try {
      setAssigning(true);
      await apiService.assignAdminToGroup(id, selectedAdminId);
      setShowAssignModal(false);
      setSelectedAdminId('');
      loadGroupDetail();
      loadStatistics();
    } catch (error) {
      console.error('Error assigning admin:', error);
      alert(error.message || uiText('Không thể gán admin vào nhóm', 'Could not assign the admin to the group', '管理者をグループに割り当てられません'));
    } finally {
      setAssigning(false);
    }
  };

  const handleRemoveAdmin = async (adminId) => {
    try {
      setRemoving(true);
      await apiService.removeAdminFromGroup(id, adminId);
      setShowRemoveModal(null);
      loadGroupDetail();
      loadStatistics();
    } catch (error) {
      console.error('Error removing admin:', error);
      alert(error.message || uiText('Không thể gỡ admin khỏi nhóm', 'Could not remove the admin from the group', '管理者をグループから外せません'));
    } finally {
      setRemoving(false);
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#2563eb' }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg p-4" style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', border: '1px solid' }}>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5" style={{ color: '#dc2626' }} />
            <p style={{ color: '#991b1b' }}>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!group) {
    return null;
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/admin/groups')}
            onMouseEnter={() => setHoveredBackButton(true)}
            onMouseLeave={() => setHoveredBackButton(false)}
            className="p-2 rounded-lg transition-colors"
            style={{
              backgroundColor: hoveredBackButton ? '#f3f4f6' : 'transparent'
            }}
          >
            <ArrowLeft className="w-5 h-5" style={{ color: '#4b5563' }} />
          </button>
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#111827' }}>{group.name}</h1>
            <p className="text-sm mt-1" style={{ color: '#4b5563' }}>{uiText('Mã nhóm:', 'Group code:', 'グループコード:')} {group.code}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(`/admin/groups/${id}/edit`)}
            onMouseEnter={() => setHoveredEditButton(true)}
            onMouseLeave={() => setHoveredEditButton(false)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg transition-colors"
            style={{
              backgroundColor: hoveredEditButton ? '#1d4ed8' : '#2563eb',
              color: 'white'
            }}
          >
            <Edit className="w-4 h-4" />
            <span>{uiText('Chỉnh sửa', 'Edit', '編集')}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b" style={{ borderColor: '#e5e7eb' }}>
        <nav className="flex gap-6">
          <button
            onClick={() => setActiveTab('info')}
            onMouseEnter={() => activeTab !== 'info' && setHoveredTabInfo(true)}
            onMouseLeave={() => setHoveredTabInfo(false)}
            className="pb-3 px-1 border-b-2 font-medium text-sm"
            style={{
              borderColor: activeTab === 'info' ? '#2563eb' : 'transparent',
              color: activeTab === 'info' ? '#2563eb' : (hoveredTabInfo ? '#111827' : '#4b5563')
            }}
          >
            {uiText('Thông tin', 'Information', '情報')}
          </button>
          <button
            onClick={() => setActiveTab('admins')}
            onMouseEnter={() => activeTab !== 'admins' && setHoveredTabAdmins(true)}
            onMouseLeave={() => setHoveredTabAdmins(false)}
            className="pb-3 px-1 border-b-2 font-medium text-sm"
            style={{
              borderColor: activeTab === 'admins' ? '#2563eb' : 'transparent',
              color: activeTab === 'admins' ? '#2563eb' : (hoveredTabAdmins ? '#111827' : '#4b5563')
            }}
          >
            Thành viên ({group.admins?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('statistics')}
            onMouseEnter={() => activeTab !== 'statistics' && setHoveredTabStatistics(true)}
            onMouseLeave={() => setHoveredTabStatistics(false)}
            className="pb-3 px-1 border-b-2 font-medium text-sm"
            style={{
              borderColor: activeTab === 'statistics' ? '#2563eb' : 'transparent',
              color: activeTab === 'statistics' ? '#2563eb' : (hoveredTabStatistics ? '#111827' : '#4b5563')
            }}
          >
            {uiText('Thống kê', 'Statistics', '統計')}
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'info' && (
        <div className="rounded-lg shadow-sm border p-6 space-y-4" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium" style={{ color: '#374151' }}>{uiText('Tên nhóm', 'Group name', 'グループ名')}</label>
              <p className="text-sm mt-1" style={{ color: '#111827' }}>{group.name}</p>
            </div>
            <div>
              <label className="text-sm font-medium" style={{ color: '#374151' }}>{uiText('Mã nhóm', 'Group code', 'グループコード')}</label>
              <p className="text-sm mt-1" style={{ color: '#111827' }}>{group.code}</p>
            </div>
            <div>
              <label className="text-sm font-medium" style={{ color: '#374151' }}>{uiText('Mã giới thiệu', 'Referral code', '紹介コード')}</label>
              <p className="text-sm mt-1" style={{ color: '#111827' }}>{group.referralCode || '—'}</p>
            </div>
            <div>
              <label className="text-sm font-medium" style={{ color: '#374151' }}>{uiText('Trạng thái', 'Status', 'ステータス')}</label>
              <div className="mt-1">
                {group.status === 1 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: '#dcfce7', color: '#166534' }}>
                    <CheckCircle className="w-3 h-3" />
                    {uiText('Đang hoạt động', 'Active', '有効')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: '#fee2e2', color: '#991b1b' }}>
                    <XCircle className="w-3 h-3" />
                    {uiText('Không hoạt động', 'Inactive', '無効')}
                  </span>
                )}
              </div>
            </div>
            {group.description && (
              <div className="md:col-span-2">
                <label className="text-sm font-medium" style={{ color: '#374151' }}>{uiText('Mô tả', 'Description', '説明')}</label>
                <p className="text-sm mt-1" style={{ color: '#111827' }}>{group.description}</p>
              </div>
            )}
            <div>
              <label className="text-sm font-medium" style={{ color: '#374151' }}>{uiText('Ngày tạo', 'Created at', '作成日')}</label>
              <p className="text-sm mt-1" style={{ color: '#111827' }}>{formatDate(group.createdAt)}</p>
            </div>
            <div>
              <label className="text-sm font-medium" style={{ color: '#374151' }}>{uiText('Ngày cập nhật', 'Updated at', '更新日')}</label>
              <p className="text-sm mt-1" style={{ color: '#111827' }}>{formatDate(group.updatedAt)}</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'admins' && (
        <div className="rounded-lg shadow-sm border p-6" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#111827' }}>{uiText('Thành viên nhóm', 'Group members', 'グループメンバー')}</h2>
            <button
              onClick={() => {
                loadAvailableAdmins();
                setShowAssignModal(true);
              }}
              onMouseEnter={() => setHoveredAssignAdminButton(true)}
              onMouseLeave={() => setHoveredAssignAdminButton(false)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg transition-colors"
              style={{
                backgroundColor: hoveredAssignAdminButton ? '#1d4ed8' : '#2563eb',
                color: 'white'
              }}
            >
              <UserPlus className="w-4 h-4" />
              <span>{uiText('Gán admin', 'Assign admin', '管理者を割り当て')}</span>
            </button>
          </div>
          {group.admins && group.admins.length > 0 ? (
            <div className="space-y-3">
              {group.admins.map((admin, index) => (
                <div
                  key={admin.id}
                  className="flex items-center justify-between p-4 rounded-lg border"
                  style={{ backgroundColor: '#f9fafb', borderColor: '#e5e7eb' }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#dbeafe' }}>
                      <User className="w-5 h-5" style={{ color: '#2563eb' }} />
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: '#111827' }}>{admin.name || admin.email}</p>
                      <p className="text-xs" style={{ color: '#4b5563' }}>{admin.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {admin.isActive && admin.status === 1 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: '#dcfce7', color: '#166534' }}>
                        <CheckCircle className="w-3 h-3" />
                        {uiText('Hoạt động', 'Active', '有効')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: '#fee2e2', color: '#991b1b' }}>
                        <XCircle className="w-3 h-3" />
                        {uiText('Không hoạt động', 'Inactive', '無効')}
                      </span>
                    )}
                    <button
                      onClick={() => setShowRemoveModal(admin)}
                      onMouseEnter={() => setHoveredRemoveAdminButtonIndex(index)}
                      onMouseLeave={() => setHoveredRemoveAdminButtonIndex(null)}
                      className="p-2 rounded-lg transition-colors"
                      style={{
                        color: '#dc2626',
                        backgroundColor: hoveredRemoveAdminButtonIndex === index ? '#fef2f2' : 'transparent'
                      }}
                      title={uiText('Gỡ khỏi nhóm', 'Remove from group', 'グループから外す')}
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Users className="w-12 h-12 mx-auto mb-4" style={{ color: '#9ca3af' }} />
              <p style={{ color: '#4b5563' }}>{uiText('Chưa có admin nào trong nhóm', 'No admins in this group yet', 'このグループにはまだ管理者がいません')}</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'statistics' && statistics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg shadow-sm border p-6" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#dbeafe' }}>
                <Users className="w-6 h-6" style={{ color: '#2563eb' }} />
              </div>
              <div>
                <p className="text-sm" style={{ color: '#4b5563' }}>{uiText('Số admin', 'Admins', '管理者数')}</p>
                <p className="text-2xl font-bold" style={{ color: '#111827' }}>{statistics.adminCount || 0}</p>
                <p className="text-xs" style={{ color: '#6b7280' }}>
                  {statistics.activeAdminCount || 0} {uiText('hoạt động /', 'active /', '稼働 /')} {statistics.inactiveAdminCount || 0} {uiText('không hoạt động', 'inactive', '非稼働')}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-lg shadow-sm border p-6" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
                <Users className="w-6 h-6" style={{ color: '#16a34a' }} />
              </div>
              <div>
                <p className="text-sm" style={{ color: '#4b5563' }}>{uiText('Số CTV', 'Collaborators', '協力者数')}</p>
                <p className="text-2xl font-bold" style={{ color: '#111827' }}>{statistics.collaboratorCount || 0}</p>
              </div>
            </div>
          </div>
          <div className="rounded-lg shadow-sm border p-6" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#f3e8ff' }}>
                <BarChart3 className="w-6 h-6" style={{ color: '#9333ea' }} />
              </div>
              <div>
                <p className="text-sm" style={{ color: '#4b5563' }}>{uiText('Số đơn ứng tuyển', 'Applications', '応募数')}</p>
                <p className="text-2xl font-bold" style={{ color: '#111827' }}>{statistics.jobApplicationCount || 0}</p>
              </div>
            </div>
          </div>
          <div className="rounded-lg shadow-sm border p-6" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#fed7aa' }}>
                <BarChart3 className="w-6 h-6" style={{ color: '#ea580c' }} />
              </div>
              <div>
                <p className="text-sm" style={{ color: '#4b5563' }}>{uiText('Số CV', 'CVs', 'CV数')}</p>
                <p className="text-2xl font-bold" style={{ color: '#111827' }}>{statistics.cvCount || 0}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assign Admin Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="rounded-lg p-6 max-w-md w-full mx-4" style={{ backgroundColor: 'white' }}>
            <h3 className="text-lg font-semibold mb-4" style={{ color: '#111827' }}>{uiText('Gán admin vào nhóm', 'Assign admin to group', '管理者をグループに割り当て')}</h3>
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>{uiText('Chọn admin', 'Select admin', '管理者を選択')}</label>
              <select
                value={selectedAdminId}
                onChange={(e) => setSelectedAdminId(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                style={{
                  borderColor: '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#2563eb';
                  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
              >
                <option value="">{uiText('-- Chọn admin --', '-- Select admin --', '-- 管理者を選択 --')}</option>
                {availableAdmins.map((admin) => (
                  <option key={admin.id} value={admin.id}>
                    {admin.name || admin.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setSelectedAdminId('');
                }}
                disabled={assigning}
                onMouseEnter={() => !assigning && setHoveredCancelAssignButton(true)}
                onMouseLeave={() => setHoveredCancelAssignButton(false)}
                className="px-4 py-2 border rounded-lg"
                style={{
                  borderColor: '#d1d5db',
                  color: '#374151',
                  backgroundColor: hoveredCancelAssignButton ? '#f9fafb' : 'transparent',
                  opacity: assigning ? 0.5 : 1,
                  cursor: assigning ? 'not-allowed' : 'pointer'
                }}
              >
                {uiText('Hủy', 'Cancel', 'キャンセル')}
              </button>
              <button
                onClick={handleAssignAdmin}
                disabled={assigning || !selectedAdminId}
                onMouseEnter={() => !(assigning || !selectedAdminId) && setHoveredConfirmAssignButton(true)}
                onMouseLeave={() => setHoveredConfirmAssignButton(false)}
                className="px-4 py-2 rounded-lg flex items-center gap-2"
                style={{
                  backgroundColor: (assigning || !selectedAdminId)
                    ? '#9ca3af'
                    : (hoveredConfirmAssignButton ? '#1d4ed8' : '#2563eb'),
                  color: 'white',
                  opacity: (assigning || !selectedAdminId) ? 0.5 : 1,
                  cursor: (assigning || !selectedAdminId) ? 'not-allowed' : 'pointer'
                }}
              >
                {assigning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{uiText('Đang gán...', 'Assigning...', '割り当て中...')}</span>
                  </>
                ) : (
                  uiText('Gán', 'Assign', '割り当て')
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Admin Modal */}
      {showRemoveModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="rounded-lg p-6 max-w-md w-full mx-4" style={{ backgroundColor: 'white' }}>
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle className="w-6 h-6" style={{ color: '#dc2626' }} />
              <h3 className="text-lg font-semibold" style={{ color: '#111827' }}>{uiText('Xác nhận gỡ admin', 'Confirm removing admin', '管理者の削除を確認')}</h3>
            </div>
            <p className="text-sm mb-6" style={{ color: '#374151' }}>
              {uiText('Bạn có chắc chắn muốn gỡ', 'Are you sure you want to remove', '本当に')} <strong>{showRemoveModal.name || showRemoveModal.email}</strong> {uiText('khỏi nhóm này?', 'from this group?', 'をこのグループから外しますか？')}
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setShowRemoveModal(null)}
                disabled={removing}
                onMouseEnter={() => !removing && setHoveredCancelRemoveButton(true)}
                onMouseLeave={() => setHoveredCancelRemoveButton(false)}
                className="px-4 py-2 border rounded-lg"
                style={{
                  borderColor: '#d1d5db',
                  color: '#374151',
                  backgroundColor: hoveredCancelRemoveButton ? '#f9fafb' : 'transparent',
                  opacity: removing ? 0.5 : 1,
                  cursor: removing ? 'not-allowed' : 'pointer'
                }}
              >
                {uiText('Hủy', 'Cancel', 'キャンセル')}
              </button>
              <button
                onClick={() => handleRemoveAdmin(showRemoveModal.id)}
                disabled={removing}
                onMouseEnter={() => !removing && setHoveredConfirmRemoveButton(true)}
                onMouseLeave={() => setHoveredConfirmRemoveButton(false)}
                className="px-4 py-2 rounded-lg flex items-center gap-2"
                style={{
                  backgroundColor: removing
                    ? '#9ca3af'
                    : (hoveredConfirmRemoveButton ? '#b91c1c' : '#dc2626'),
                  color: 'white',
                  opacity: removing ? 0.5 : 1,
                  cursor: removing ? 'not-allowed' : 'pointer'
                }}
              >
                {removing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{uiText('Đang gỡ...', 'Removing...', '削除中...')}</span>
                  </>
                ) : (
                  uiText('Gỡ', 'Remove', '外す')
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupDetailPage;

