import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiService from '../../services/api';
import {
  ArrowLeft,
  Save,
  X,
  Loader2,
  User,
  Mail,
  Phone,
  Lock,
  Shield,
} from 'lucide-react';
import { uiText } from '../../utils/uiText.js';

const AddAdminPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = id && id !== 'new';
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 2,
    groupId: '',
    isActive: true,
    status: 1
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [groups, setGroups] = useState([]);
  
  // Hover states
  const [hoveredBackButton, setHoveredBackButton] = useState(false);
  const [hoveredCancelButton, setHoveredCancelButton] = useState(false);
  const [hoveredSaveButton, setHoveredSaveButton] = useState(false);

  useEffect(() => {
    loadGroups();
    if (isEdit) {
      loadAdminData();
    }
  }, [id]);

  const loadGroups = async () => {
    try {
      const response = await apiService.getAllGroups();
      if (response.success && response.data?.groups) {
        setGroups(response.data.groups);
      }
    } catch (error) {
      console.error('Error loading groups:', error);
    }
  };

  const loadAdminData = async () => {
    try {
      setLoadingData(true);
      const response = await apiService.getAdminById(id);
      if (response.success && response.data?.admin) {
        const admin = response.data.admin;
        setFormData({
          name: admin.name || '',
          email: admin.email || '',
          phone: admin.phone || '',
          password: '',
          confirmPassword: '',
          role: admin.role || 2,
          groupId: admin.groupId || '',
          isActive: admin.isActive !== undefined ? admin.isActive : true,
          status: admin.status !== undefined ? admin.status : 1
        });
      }
    } catch (error) {
      console.error('Error loading admin data:', error);
      alert(error.message || uiText('Không thể tải thông tin admin', 'Could not load admin information', '管理者情報を読み込めません'));
    } finally {
      setLoadingData(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (name === 'role' || name === 'groupId' || name === 'status' ? parseInt(value) || '' : value)
    }));
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = uiText('Tên admin là bắt buộc', 'Admin name is required', '管理者名は必須です');
    }

    if (!formData.email.trim()) {
      newErrors.email = uiText('Email là bắt buộc', 'Email is required', 'メールアドレスは必須です');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = uiText('Email không hợp lệ', 'Invalid email', 'メールアドレスが正しくありません');
    }

    if (!formData.phone.trim()) {
      newErrors.phone = uiText('Số điện thoại là bắt buộc', 'Phone number is required', '電話番号は必須です');
    } else if (!/^[0-9]{10,11}$/.test(formData.phone.replace(/\s/g, ''))) {
      newErrors.phone = uiText('Số điện thoại không hợp lệ', 'Invalid phone number', '電話番号が正しくありません');
    }

    if (!isEdit && !formData.password) {
      newErrors.password = uiText('Mật khẩu là bắt buộc', 'Password is required', 'パスワードは必須です');
    } else if (formData.password && formData.password.length < 6) {
      newErrors.password = uiText('Mật khẩu phải có ít nhất 6 ký tự', 'Password must be at least 6 characters', 'パスワードは6文字以上で入力してください');
    }

    if (formData.password && formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = uiText('Mật khẩu xác nhận không khớp', 'The confirmation password does not match', '確認用パスワードが一致しません');
    }

    if (formData.role === 3 && !formData.groupId) {
      newErrors.groupId = uiText('Admin CA Team phải thuộc một nhóm', 'Admin CA Team must belong to a group', 'Admin CA Teamはグループに所属する必要があります');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      const submitData = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        groupId: formData.groupId || null,
        isActive: formData.isActive,
        status: formData.status
      };

      // Only include password if it's provided (for edit) or required (for create)
      if (!isEdit || formData.password) {
        submitData.password = formData.password;
      }

      let response;
      if (isEdit) {
        response = await apiService.updateAdmin(id, submitData);
      } else {
        response = await apiService.createAdmin(submitData);
      }

      if (response.success) {
        alert(isEdit ? uiText('Cập nhật admin thành công!', 'Admin updated successfully!', '管理者を更新しました！') : uiText('Tạo admin thành công!', 'Admin created successfully!', '管理者を作成しました！'));
        navigate('/admin/accounts');
      } else {
        alert(response.message || uiText(`Có lỗi xảy ra khi ${isEdit ? 'cập nhật' : 'tạo'} admin`, `An error occurred while ${isEdit ? 'updating' : 'creating'} the admin`, `管理者の${isEdit ? '更新' : '作成'}中にエラーが発生しました`));
      }
    } catch (error) {
      console.error(`Error ${isEdit ? 'updating' : 'creating'} admin:`, error);
      alert(error.message || uiText(`Có lỗi xảy ra khi ${isEdit ? 'cập nhật' : 'tạo'} admin`, `An error occurred while ${isEdit ? 'updating' : 'creating'} the admin`, `管理者の${isEdit ? '更新' : '作成'}中にエラーが発生しました`));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (window.confirm(uiText('Bạn có chắc muốn hủy? Dữ liệu chưa lưu sẽ bị mất.', 'Are you sure you want to cancel? Unsaved data will be lost.', 'キャンセルしますか？保存されていないデータは失われます。'))) {
      navigate('/admin/accounts');
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#2563eb' }} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={handleCancel}
            onMouseEnter={() => setHoveredBackButton(true)}
            onMouseLeave={() => setHoveredBackButton(false)}
            className="p-2 rounded-lg transition-colors"
            style={{
              backgroundColor: hoveredBackButton ? '#f3f4f6' : 'transparent'
            }}
          >
            <ArrowLeft className="w-5 h-5" style={{ color: '#4b5563' }} />
          </button>
          <h1 className="text-2xl font-bold" style={{ color: '#111827' }}>
            {isEdit ? uiText('Chỉnh sửa tài khoản admin', 'Edit admin account', '管理者アカウントを編集') : uiText('Tạo tài khoản admin mới', 'Create new admin account', '新規管理者アカウントを作成')}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCancel}
            onMouseEnter={() => setHoveredCancelButton(true)}
            onMouseLeave={() => setHoveredCancelButton(false)}
            className="px-4 py-2 border rounded-lg transition-colors flex items-center gap-2"
            style={{
              borderColor: '#d1d5db',
              color: '#374151',
              backgroundColor: hoveredCancelButton ? '#f9fafb' : 'transparent'
            }}
          >
            <X className="w-4 h-4" />
            <span>{uiText('Hủy', 'Cancel', 'キャンセル')}</span>
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            onMouseEnter={() => !loading && setHoveredSaveButton(true)}
            onMouseLeave={() => setHoveredSaveButton(false)}
            className="px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
            style={{
              backgroundColor: loading 
                ? '#93c5fd' 
                : (hoveredSaveButton ? '#1d4ed8' : '#2563eb'),
              color: 'white',
              opacity: loading ? 0.5 : 1,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{uiText('Đang lưu...', 'Saving...', '保存中...')}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{uiText('Lưu', 'Save', '保存')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="rounded-lg shadow-sm border p-6 space-y-6" style={{ backgroundColor: 'white', borderColor: '#e5e7eb', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tên */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Tên', 'Name', '名前')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5" style={{ color: '#9ca3af' }} />
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                className="w-full pl-10 pr-4 py-2 border rounded-lg"
                style={{
                  borderColor: errors.name ? '#fca5a5' : '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = errors.name ? '#fca5a5' : '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
                placeholder={uiText('Nhập tên admin', 'Enter admin name', '管理者名を入力')}
              />
            </div>
            {errors.name && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.name}</p>}
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              Email <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5" style={{ color: '#9ca3af' }} />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="w-full pl-10 pr-4 py-2 border rounded-lg"
                style={{
                  borderColor: errors.email ? '#fca5a5' : '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = errors.email ? '#fca5a5' : '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
                placeholder={uiText('Nhập email', 'Enter email', 'メールアドレスを入力')}
              />
            </div>
            {errors.email && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.email}</p>}
          </div>

          {/* Số điện thoại */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Số điện thoại', 'Phone number', '電話番号')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5" style={{ color: '#9ca3af' }} />
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                className="w-full pl-10 pr-4 py-2 border rounded-lg"
                style={{
                  borderColor: errors.phone ? '#fca5a5' : '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = errors.phone ? '#fca5a5' : '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
                placeholder={uiText('Nhập số điện thoại', 'Enter phone number', '電話番号を入力')}
              />
            </div>
            {errors.phone && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.phone}</p>}
          </div>

          {/* Vai trò */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Vai trò', 'Role', '役割')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div className="relative">
              <Shield className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5" style={{ color: '#9ca3af' }} />
              <select
                name="role"
                value={formData.role}
                onChange={handleInputChange}
                className="w-full pl-10 pr-4 py-2 border rounded-lg"
                style={{
                  borderColor: '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
              >
                <option value={1}>Super Admin</option>
                <option value={2}>Admin Backoffice</option>
                <option value={3}>Admin CA Team</option>
              </select>
            </div>
          </div>

          {/* Nhóm (chỉ hiển thị khi role = 3) */}
          {formData.role === 3 && (
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
                {uiText('Nhóm', 'Group', 'グループ')} <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <select
                name="groupId"
                value={formData.groupId}
                onChange={handleInputChange}
                className="w-full px-4 py-2 border rounded-lg"
                style={{
                  borderColor: errors.groupId ? '#fca5a5' : '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = errors.groupId ? '#fca5a5' : '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
              >
                <option value="">{uiText('-- Chọn nhóm --', '-- Select group --', '-- グループを選択 --')}</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
              {errors.groupId && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.groupId}</p>}
            </div>
          )}

          {/* Mật khẩu */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Mật khẩu', 'Password', 'パスワード')} {!isEdit && <span style={{ color: '#ef4444' }}>*</span>}
              {isEdit && <span className="text-xs" style={{ color: '#6b7280' }}>{uiText('(Để trống nếu không đổi)', '(Leave blank to keep unchanged)', '（変更しない場合は空欄）')}</span>}
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5" style={{ color: '#9ca3af' }} />
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                className="w-full pl-10 pr-4 py-2 border rounded-lg"
                style={{
                  borderColor: errors.password ? '#fca5a5' : '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#3b82f6';
                  e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = errors.password ? '#fca5a5' : '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
                placeholder={isEdit ? uiText('Nhập mật khẩu mới (nếu đổi)', 'Enter new password (if changing)', '新しいパスワードを入力（変更する場合）') : uiText('Nhập mật khẩu', 'Enter password', 'パスワードを入力')}
              />
            </div>
            {errors.password && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.password}</p>}
          </div>

          {/* Xác nhận mật khẩu */}
          {formData.password && (
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
                {uiText('Xác nhận mật khẩu', 'Confirm password', 'パスワード確認')} <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5" style={{ color: '#9ca3af' }} />
                <input
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  className="w-full pl-10 pr-4 py-2 border rounded-lg"
                  style={{
                    borderColor: errors.confirmPassword ? '#fca5a5' : '#d1d5db',
                    outline: 'none'
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#3b82f6';
                    e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = errors.confirmPassword ? '#fca5a5' : '#d1d5db';
                    e.target.style.boxShadow = 'none';
                  }}
                  placeholder={uiText('Nhập lại mật khẩu', 'Re-enter password', 'パスワードを再入力')}
                />
              </div>
              {errors.confirmPassword && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.confirmPassword}</p>}
            </div>
          )}

          {/* Trạng thái */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Trạng thái', 'Status', 'ステータス')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleInputChange}
              className="w-full px-4 py-2 border rounded-lg"
              style={{
                borderColor: '#d1d5db',
                outline: 'none'
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#3b82f6';
                e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
            >
              <option value={1}>{uiText('Đang hoạt động', 'Active', '有効')}</option>
              <option value={0}>{uiText('Không hoạt động', 'Inactive', '無効')}</option>
            </select>
          </div>

          {/* Is Active */}
          <div className="flex items-center gap-3 pt-6">
            <input
              type="checkbox"
              name="isActive"
              checked={formData.isActive}
              onChange={handleInputChange}
              className="w-4 h-4 rounded"
              style={{
                accentColor: '#2563eb',
                borderColor: '#d1d5db'
              }}
            />
            <label className="text-sm font-medium" style={{ color: '#374151' }}>
              {uiText('Tài khoản đang hoạt động', 'Account is active', 'アカウントは有効です')}
            </label>
          </div>
        </div>
      </form>
    </div>
  );
};

export default AddAdminPage;

