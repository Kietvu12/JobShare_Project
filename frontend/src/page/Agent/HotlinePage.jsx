import React from 'react';
import { uiText } from '../../utils/uiText.js';

const HotlinePage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{uiText('Hotline hỗ trợ 24/7 qua Zalo', '24/7 support hotline via Zalo', 'Zaloで24時間365日のサポートホットライン')}</h2>
        <p className="text-gray-600">{uiText('Liên hệ hỗ trợ trực tiếp qua Zalo', 'Contact support directly via Zalo', 'Zaloで直接サポートに連絡')}</p>
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-700">{uiText('Nội dung trang hotline Zalo sẽ được thêm vào đây.', 'The Zalo hotline page content will be added here.', 'Zaloホットラインページの内容はここに追加されます。')}</p>
      </div>
    </div>
  );
};

export default HotlinePage;

