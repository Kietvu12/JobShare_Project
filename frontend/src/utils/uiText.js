import { getCurrentUiLocale } from './installApiLanguageHeader';

/**
 * Chọn chuỗi theo ngôn ngữ UI hiện tại, dùng ở nơi không có hook (service, util, listener).
 * Trong component React nên ưu tiên `useLanguage()` + bảng dịch.
 */
export function uiText(vi, en, ja, lang = getCurrentUiLocale()) {
  if (lang === 'en') return en || vi || ja || '';
  if (lang === 'ja') return ja || en || vi || '';
  return vi || en || ja || '';
}
