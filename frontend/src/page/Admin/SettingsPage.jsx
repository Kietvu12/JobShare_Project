import React from 'react';
import { uiText } from '../../utils/uiText.js';

const SettingsPage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2" style={{ color: '#111827' }}>{uiText('Cài đặt', 'Settings', '設定')}</h2>
        <p style={{ color: '#4b5563' }}>{uiText('Cài đặt hệ thống', 'System settings', 'システム設定')}</p>
      </div>
      <div className="rounded-lg p-6" style={{ backgroundColor: 'white', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)' }}>
        <p style={{ color: '#374151' }}>{uiText('Nội dung trang cài đặt sẽ được thêm vào đây.', 'The settings page content will be added here.', '設定ページの内容はここに追加されます。')}</p>
      </div>
    </div>
  );
};

export default SettingsPage;

