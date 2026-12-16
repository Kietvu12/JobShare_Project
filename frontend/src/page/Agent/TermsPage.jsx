import React from 'react';
import { uiText } from '../../utils/uiText.js';

const TermsPage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{uiText('Điều khoản sử dụng', 'Terms of use', '利用規約')}</h2>
        <p className="text-gray-600">{uiText('Điều khoản và điều kiện sử dụng dịch vụ', 'Terms and conditions of service use', 'サービス利用の規約と条件')}</p>
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-700">{uiText('Nội dung trang điều khoản sử dụng sẽ được thêm vào đây.', 'The terms of use page content will be added here.', '利用規約ページの内容はここに追加されます。')}</p>
      </div>
    </div>
  );
};

export default TermsPage;

