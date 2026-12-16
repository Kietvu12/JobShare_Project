/**
 * i18n cho message trả về từ API.
 *
 * Nguồn message trong code là tiếng Việt (vi). Middleware đọc ngôn ngữ client từ header
 * `X-Lang` hoặc `Accept-Language` (vi | en | ja) và dịch các trường `message` / `error` /
 * `errors[]` trong body JSON trước khi trả về. Không tìm thấy bản dịch → giữ nguyên tiếng Việt.
 */
import { translateViMessage } from './dictionary.js';

export const SUPPORTED_LANGS = ['vi', 'en', 'ja'];
export const DEFAULT_LANG = 'vi';

function normalizeTag(tag) {
  const primary = String(tag || '').trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGS.includes(primary) ? primary : null;
}

/** Parse `Accept-Language` theo thứ tự q, trả về ngôn ngữ đầu tiên được hỗ trợ. */
export function parseAcceptLanguage(header) {
  if (!header || typeof header !== 'string') return null;
  const items = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
      return { tag, q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((item) => item.tag && item.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  for (const item of items) {
    const lang = normalizeTag(item.tag);
    if (lang) return lang;
  }
  return null;
}

export function resolveRequestLang(req) {
  return (
    normalizeTag(req.get?.('x-lang')) ||
    parseAcceptLanguage(req.get?.('accept-language')) ||
    DEFAULT_LANG
  );
}

/** Dịch một message tiếng Việt sang `lang` (vi → giữ nguyên). */
export function translateMessage(message, lang) {
  if (typeof message !== 'string' || !message || !lang) return message;
  return translateViMessage(message, lang);
}

function translateErrorsList(list, lang) {
  return list.map((item) => {
    if (typeof item === 'string') return translateMessage(item, lang);
    if (item && typeof item === 'object' && typeof item.message === 'string') {
      return { ...item, message: translateMessage(item.message, lang) };
    }
    return item;
  });
}

/** Dịch các trường thông báo ở tầng ngoài cùng của body (không đụng vào `data`). */
export function translateResponseBody(body, lang) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Buffer.isBuffer(body)) return body;
  let next = null;
  const assign = (key, value) => {
    if (!next) next = { ...body };
    next[key] = value;
  };
  if (typeof body.message === 'string') {
    const t = translateMessage(body.message, lang);
    if (t !== body.message) assign('message', t);
  }
  if (typeof body.error === 'string') {
    const t = translateMessage(body.error, lang);
    if (t !== body.error) assign('error', t);
  }
  if (Array.isArray(body.errors)) {
    assign('errors', translateErrorsList(body.errors, lang));
  }
  return next || body;
}

/** Express middleware: gắn `req.lang` / `res.locals.lang` và dịch body của `res.json`. */
export function languageMiddleware(req, res, next) {
  const lang = resolveRequestLang(req);
  req.lang = lang;
  res.locals.lang = lang;
  res.setHeader('Content-Language', lang);
  res.vary('Accept-Language');

  // vi vẫn cần dịch các câu nguồn tiếng Anh (auth middleware, errorHandler...) sang tiếng Việt
  const originalJson = res.json.bind(res);
  res.json = (body) => originalJson(translateResponseBody(body, lang));
  next();
}
