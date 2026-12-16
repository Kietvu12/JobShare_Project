import React from 'react';
import { uiText } from '../../utils/uiText.js';

const FAQPage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{uiText('Các câu hỏi thường gặp', 'Frequently asked questions', 'よくある質問')}</h2>
        <p className="text-gray-600">{uiText('Tìm câu trả lời cho các câu hỏi phổ biến', 'Find answers to common questions', 'よくある質問への回答を探す')}</p>
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-700">{uiText('Nội dung trang FAQ sẽ được thêm vào đây.', 'The FAQ page content will be added here.', 'FAQページの内容はここに追加されます。')}</p>
      </div>
    </div>
  );
};

export default FAQPage;

