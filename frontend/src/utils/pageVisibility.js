/**
 * Helpers giảm tải khi tab ẩn (nhiều tab cùng mở).
 */

export function isDocumentVisible() {
  if (typeof document === 'undefined') return true;
  return document.visibilityState !== 'hidden';
}

/** Chờ đến khi tab visible trở lại (hoặc abort nếu signal cancelled). */
export function waitUntilDocumentVisible(signal) {
  if (isDocumentVisible()) return Promise.resolve();
  return new Promise((resolve) => {
    const onChange = () => {
      if (!isDocumentVisible()) return;
      cleanup();
      resolve();
    };
    const onAbort = () => {
      cleanup();
      resolve();
    };
    const cleanup = () => {
      document.removeEventListener('visibilitychange', onChange);
      signal?.removeEventListener?.('abort', onAbort);
    };
    document.addEventListener('visibilitychange', onChange);
    signal?.addEventListener?.('abort', onAbort);
  });
}

/** Chỉ chạy callback khi tab đang hiện. */
export function runIfDocumentVisible(fn) {
  if (!isDocumentVisible()) return;
  return fn();
}
