/** Tab JD preview (vi | en | jp) theo locale UI (vi | en | ja). */
export function jdLanguageTabFromUiLocale(locale) {
  if (locale === 'ja') return 'jp';
  if (locale === 'en') return 'en';
  return 'vi';
}

/** Locale gửi JD Builder API (`vi` | `en` | `jp`) — UI dùng `ja`, API dùng `jp`. */
export function jdBuilderChatLocaleFromUiLocale(locale) {
  if (locale === 'jp' || locale === 'ja') return 'jp';
  if (locale === 'en') return 'en';
  return 'vi';
}
