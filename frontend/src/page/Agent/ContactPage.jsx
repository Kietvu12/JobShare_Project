import React from 'react';
import { uiText } from '../../utils/uiText.js';

const ContactPage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2" style={{ color: '#111827' }}>{uiText('Liên hệ', 'Contact', 'お問い合わせ')}</h2>
        <p style={{ color: '#4b5563' }}>{uiText('Thông tin liên hệ và hỗ trợ', 'Contact and support information', '連絡先とサポート情報')}</p>
      </div>
      <div className="rounded-lg shadow p-6" style={{ backgroundColor: 'white' }}>
        <p style={{ color: '#374151' }}>{uiText('Nội dung trang liên hệ sẽ được thêm vào đây.', 'The contact page content will be added here.', 'お問い合わせページの内容はここに追加されます。')}</p>
      </div>
    </div>
  );
};

export default ContactPage;

