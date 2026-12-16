import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiService from '../../services/api';
import {
  ArrowLeft,
  Save,
  X,
  Loader2,
} from 'lucide-react';
import { uiText } from '../../utils/uiText.js';

const AddGroupPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = id && id !== 'new';
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    referralCode: '',
    description: '',
    status: 1
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  
  // Hover states
  const [hoveredBackButton, setHoveredBackButton] = useState(false);
  const [hoveredCancelButton, setHoveredCancelButton] = useState(false);
  const [hoveredSaveButton, setHoveredSaveButton] = useState(false);
  const [hoveredGenerateButton, setHoveredGenerateButton] = useState(false);

  useEffect(() => {
    if (isEdit) {
      loadGroupData();
    }
  }, [id]);

  const loadGroupData = async () => {
    try {
      setLoadingData(true);
      const response = await apiService.getGroupById(id);
      if (response.success && response.data?.group) {
        const group = response.data.group;
        setFormData({
          name: group.name || '',
          code: group.code || '',
          referralCode: group.referralCode || '',
          description: group.description || '',
          status: group.status !== undefined ? group.status : 1
        });
      }
    } catch (error) {
      console.error('Error loading group data:', error);
      alert(error.message || uiText('Không thể tải thông tin nhóm', 'Could not load group information', 'グループ情報を読み込めません'));
    } finally {
      setLoadingData(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'status' ? parseInt(value) : value
    }));
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const generateCode = (name) => {
    if (!name) return '';
    return name
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]/g, '_')
      .substring(0, 50);
  };

  const generateReferralCode = () => {
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `REF_${random}`;
  };

  const handleNameChange = (e) => {
    const name = e.target.value;
    setFormData(prev => ({
      ...prev,
      name,
      code: prev.code || generateCode(name)
    }));
    handleInputChange(e);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = uiText('Tên nhóm là bắt buộc', 'Group name is required', 'グループ名は必須です');
    }

    if (!formData.code.trim()) {
      newErrors.code = uiText('Mã nhóm là bắt buộc', 'Group code is required', 'グループコードは必須です');
    } else if (!/^[A-Z0-9_]+$/.test(formData.code)) {
      newErrors.code = uiText('Mã nhóm chỉ được chứa chữ in hoa, số và dấu gạch dưới', 'Group code may only contain uppercase letters, digits and underscores', 'グループコードは大文字、数字、アンダースコアのみ使用できます');
    }

    if (!formData.referralCode.trim()) {
      newErrors.referralCode = uiText('Mã giới thiệu là bắt buộc', 'Referral code is required', '紹介コードは必須です');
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
        code: formData.code.trim().toUpperCase(),
        referralCode: formData.referralCode.trim(),
        description: formData.description.trim(),
        status: formData.status
      };

      let response;
      if (isEdit) {
        response = await apiService.updateGroup(id, submitData);
      } else {
        response = await apiService.createGroup(submitData);
      }

      if (response.success) {
        alert(isEdit ? uiText('Cập nhật nhóm thành công!', 'Group updated successfully!', 'グループを更新しました！') : uiText('Tạo nhóm thành công!', 'Group created successfully!', 'グループを作成しました！'));
        navigate('/admin/groups');
      } else {
        alert(response.message || uiText(`Có lỗi xảy ra khi ${isEdit ? 'cập nhật' : 'tạo'} nhóm`, `An error occurred while ${isEdit ? 'updating' : 'creating'} the group`, `グループの${isEdit ? '更新' : '作成'}中にエラーが発生しました`));
      }
    } catch (error) {
      console.error(`Error ${isEdit ? 'updating' : 'creating'} group:`, error);
      alert(error.message || uiText(`Có lỗi xảy ra khi ${isEdit ? 'cập nhật' : 'tạo'} nhóm`, `An error occurred while ${isEdit ? 'updating' : 'creating'} the group`, `グループの${isEdit ? '更新' : '作成'}中にエラーが発生しました`));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (window.confirm(uiText('Bạn có chắc muốn hủy? Dữ liệu chưa lưu sẽ bị mất.', 'Are you sure you want to cancel? Unsaved data will be lost.', 'キャンセルしますか？保存されていないデータは失われます。'))) {
      navigate('/admin/groups');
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
            {isEdit ? uiText('Chỉnh sửa nhóm', 'Edit group', 'グループを編集') : uiText('Tạo nhóm mới', 'Create new group', '新規グループを作成')}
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
          {/* Tên nhóm */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Tên nhóm', 'Group name', 'グループ名')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleNameChange}
              className="w-full px-4 py-2 border rounded-lg"
              style={{
                borderColor: errors.name ? '#fca5a5' : '#d1d5db',
                outline: 'none'
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#2563eb';
                e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = errors.name ? '#fca5a5' : '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
              placeholder={uiText('Nhập tên nhóm', 'Enter group name', 'グループ名を入力')}
            />
            {errors.name && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.name}</p>}
          </div>

          {/* Mã nhóm */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Mã nhóm', 'Group code', 'グループコード')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text"
              name="code"
              value={formData.code}
              onChange={handleInputChange}
              className="w-full px-4 py-2 border rounded-lg"
              style={{
                borderColor: errors.code ? '#fca5a5' : '#d1d5db',
                outline: 'none',
                textTransform: 'uppercase'
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#2563eb';
                e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = errors.code ? '#fca5a5' : '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
              placeholder={uiText('Nhập mã nhóm (VD: GROUP_01)', 'Enter group code (e.g.: GROUP_01)', 'グループコードを入力（例: GROUP_01）')}
            />
            {errors.code && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.code}</p>}
            <p className="mt-1 text-xs" style={{ color: '#6b7280' }}>{uiText('Mã nhóm sẽ tự động tạo từ tên nhóm', 'The group code is generated automatically from the group name', 'グループコードはグループ名から自動生成されます')}</p>
          </div>

          {/* Mã giới thiệu */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Mã giới thiệu', 'Referral code', '紹介コード')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                name="referralCode"
                value={formData.referralCode}
                onChange={handleInputChange}
                className="flex-1 px-4 py-2 border rounded-lg"
                style={{
                  borderColor: errors.referralCode ? '#fca5a5' : '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#2563eb';
                  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = errors.referralCode ? '#fca5a5' : '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
                placeholder={uiText('Nhập mã giới thiệu', 'Enter referral code', '紹介コードを入力')}
              />
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, referralCode: generateReferralCode() }))}
                onMouseEnter={() => setHoveredGenerateButton(true)}
                onMouseLeave={() => setHoveredGenerateButton(false)}
                className="px-4 py-2 rounded-lg transition-colors text-sm"
                style={{
                  backgroundColor: hoveredGenerateButton ? '#e5e7eb' : '#f3f4f6',
                  color: '#374151'
                }}
              >
                {uiText('Tạo tự động', 'Auto-generate', '自動生成')}
              </button>
            </div>
            {errors.referralCode && <p className="mt-1 text-sm" style={{ color: '#dc2626' }}>{errors.referralCode}</p>}
          </div>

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
                e.target.style.borderColor = '#2563eb';
                e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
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

          {/* Mô tả */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
              {uiText('Mô tả', 'Description', '説明')}
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              rows={4}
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
              placeholder={uiText('Nhập mô tả về nhóm', 'Enter a description of the group', 'グループの説明を入力')}
            />
          </div>
        </div>
      </form>
    </div>
  );
};

export default AddGroupPage;

