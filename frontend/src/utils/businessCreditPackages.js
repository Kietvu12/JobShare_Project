import { getCurrentUiLocale } from './installApiLanguageHeader';
/** Gói credit nạp qua WS — hiển thị trên trang yêu cầu nạp credit. */
export const FEATURED_CREDIT_PACKAGE_KEY = 'standard';

/** Đồng bộ DEFAULT_SCOUT_CREDIT_COST (backend) — 5 credit / 1 lần mở hồ sơ */
export const CREDITS_PER_PROFILE_UNLOCK = 5;

export const BUSINESS_CREDIT_PACKAGES = [
  {
    key: 'basic',
    name: 'Basic',
    credits: 1000,
    priceYen: 30000,
    originalPriceYen: null,
    discountLabel: null,
    profileOpens: 200,
    accent: '#0077B6',
    cardBg: '#f8fbfd',
    iconBg: '#e8f4fa',
  },
  {
    key: 'standard',
    name: 'Standard',
    credits: 3000,
    priceYen: 81000,
    originalPriceYen: 90000,
    discountLabel: '-10%',
    profileOpens: 600,
    accent: '#16a34a',
    cardBg: '#f7fdf9',
    iconBg: '#dcfce7',
  },
  {
    key: 'premium',
    name: 'Premium',
    credits: 5000,
    priceYen: 127500,
    originalPriceYen: 150000,
    discountLabel: '-15%',
    profileOpens: 1000,
    accent: '#7c3aed',
    cardBg: '#faf9ff',
    iconBg: '#ede9fe',
  },
];

function creditFormatLocale(language) {
  if (language === 'ja') return 'ja-JP';
  if (language === 'en') return 'en-US';
  return 'vi-VN';
}

export function formatCreditAmount(value, language = getCurrentUiLocale()) {
  const unit = language === 'ja' ? 'クレジット' : language === 'en' ? 'credits' : 'credit';
  return `${Number(value).toLocaleString(creditFormatLocale(language))} ${unit}`;
}

export function formatYenAmount(value, language = getCurrentUiLocale()) {
  const unit = language === 'ja' ? '円' : language === 'en' ? 'yen' : 'yên';
  return `${Number(value).toLocaleString(creditFormatLocale(language))} ${unit}`;
}

export function getCreditPackageByKey(key) {
  return BUSINESS_CREDIT_PACKAGES.find((p) => p.key === key) || null;
}
