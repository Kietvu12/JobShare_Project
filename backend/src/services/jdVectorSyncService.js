import { getAiApiBaseUrl } from '../utils/aiApiBaseUrl.js';

const VECTOR_SYNC_TIMEOUT_MS = 20000;

function getJdVectorSyncUrl(jobId) {
  return `${getAiApiBaseUrl()}/v2/vector/jd/${jobId}`;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = VECTOR_SYNC_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function syncJdVectorNow(jobId) {
  if (!jobId) return false;

  try {
    const response = await fetchWithTimeout(getJdVectorSyncUrl(jobId), { method: 'POST' });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`JD vector sync failed (${response.status}): ${body || response.statusText}`);
    }
    return true;
  } catch (error) {
    console.warn(`[jdVectorSyncService] Job ${jobId} vector sync failed:`, error?.message || error);
    return false;
  }
}
