import { getInitialLocale, isSupportedLocale } from './localeRoutes';

/** Ngôn ngữ UI hiện tại: segment URL (/vi, /en, /ja) → localStorage (portal) → mặc định. */
export function getCurrentUiLocale() {
  if (typeof window === 'undefined') return 'vi';
  const locale = getInitialLocale(window.location.pathname);
  return isSupportedLocale(locale) ? locale : 'vi';
}

function isApiRequest(input) {
  try {
    const raw = typeof input === 'string' ? input : input?.url || String(input);
    const url = new URL(raw, window.location.origin);
    return /(^|\/)api\//.test(url.pathname) && !/(^|\/)api_ai\//.test(url.pathname);
  } catch {
    return false;
  }
}

/**
 * Gắn `Accept-Language` theo ngôn ngữ đang chọn cho mọi request tới backend (`/api/...`)
 * để server trả message lỗi/thành công đúng ngôn ngữ. Chỉ gọi một lần khi khởi động app.
 */
export function installApiLanguageHeader() {
  if (typeof window === 'undefined' || window.__apiLanguageHeaderInstalled) return;
  window.__apiLanguageHeaderInstalled = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (!isApiRequest(input)) return originalFetch(input, init);
    try {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (!headers.has('Accept-Language')) {
        headers.set('Accept-Language', getCurrentUiLocale());
      }
      return originalFetch(input, { ...(init || {}), headers });
    } catch {
      return originalFetch(input, init);
    }
  };
}
