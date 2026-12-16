import { uiText } from './uiText.js';
/** Nguồn đơn tiến cử — đồng bộ backend businessJobApplicationService */

export const BUSINESS_APPLICATION_SOURCE = {
  ctv_marketplace: {
    get label() { return uiText('Sàn CTV (HR Partner)', 'CTV Marketplace (HR Partner)', 'CTVマーケット（HRパートナー）'); },
    color: '#8b5cf6',
    tab: 'ws_ctv',
  },
  ctv_nomination: {
    get label() { return uiText('Tiến cử CTV', 'CTV nomination', 'CTV推薦'); },
    color: '#f59e0b',
    tab: 'ws_ctv',
  },
  scout_performance: {
    get label() { return uiText('Scout Ủy Thác', 'Managed Scout', '委託スカウト'); },
    color: '#f59e0b',
    tab: 'ws_ctv',
  },
  scout_credit: {
    get label() { return uiText('Scout Trực Tiếp', 'Direct Scout', 'ダイレクトスカウト'); },
    color: '#3b82f6',
    tab: 'scout_credit',
  },
  landing: {
    get label() { return uiText('Branding LP', 'Branding LP', 'ブランディングLP'); },
    color: '#64748b',
    tab: 'other',
  },
  other: {
    get label() { return uiText('Khác', 'Other', 'その他'); },
    color: '#94a3b8',
    tab: 'other',
  },
};

export const BUSINESS_APPLICATION_TABS = [
  { key: 'all', get label() { return uiText('Tất cả', 'All', 'すべて'); } },
  { key: 'ws_ctv', get label() { return uiText('Tiến cử (WS/CTV)', 'Nominations (WS/CTV)', '推薦（WS/CTV）'); } },
  { key: 'scout_credit', get label() { return uiText('Scout Trực Tiếp', 'Direct Scout', 'ダイレクトスカウト'); } },
  { key: 'hired', get label() { return uiText('Đã tuyển dụng', 'Hired', '採用済み'); } },
  { key: 'rejected', get label() { return uiText('Không phù hợp', 'Not suitable', '不適合'); } },
  { key: 'other', get label() { return uiText('Khác', 'Other', 'その他'); } },
];

export function getBusinessApplicationSourceMeta(sourceType) {
  return BUSINESS_APPLICATION_SOURCE[sourceType] || BUSINESS_APPLICATION_SOURCE.other;
}

export function getStatusCategoryStyle(category) {
  const map = {
    processing: { color: '#ea580c', bg: '#ffedd5' },
    interview: { color: '#4338ca', bg: '#e0e7ff' },
    waiting: { color: '#0891b2', bg: '#cffafe' },
    success: { color: '#059669', bg: '#d1fae5' },
    rejected: { color: '#b45309', bg: '#fed7aa' },
    cancelled: { color: '#64748b', bg: '#f1f5f9' },
  };
  return map[category] || { color: '#64748b', bg: '#f1f5f9' };
}

/** Scout Credit & Scout Performance — mở drawer chỉ xem hồ sơ, không chat 3 bên */
export const PROFILE_ONLY_NO_CHAT_SOURCES = new Set(['scout_credit', 'scout_performance']);

export function isApplicationProfileOnly(app) {
  if (!app) return false;
  if (app.profileOnlyNoChat === true) return true;
  return PROFILE_ONLY_NO_CHAT_SOURCES.has(app.sourceType);
}

export function formatApplicationDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString(uiText('vi-VN', 'en-US', 'ja-JP'));
  } catch {
    return '—';
  }
}

export function formatRelativeTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return uiText('Hôm nay', 'Today', '今日');
  if (days === 1) return uiText('1 ngày trước', '1 day ago', '1日前');
  return uiText(`${days} ngày trước`, `${days} days ago`, `${days}日前`);
}
