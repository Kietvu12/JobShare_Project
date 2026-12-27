export function getAiApiBaseUrl() {
  const fromEnv = String(process.env.AI_API_BASE_URL || '').trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (String(process.env.NODE_ENV || 'development') === 'production') {
    return 'https://ws-jobshare.com/api_ai';
  }
  return 'http://localhost:8000';
}
