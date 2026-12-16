import React, { useMemo, useState } from 'react';
import { Copy, Check, Link2 } from 'lucide-react';
import {
  UTM_PLATFORMS,
  buildUtmUrlForPlatform,
} from '../../utils/utmTracking';
import { uiText } from '../../utils/uiText.js';

const BASE_PATH_OPTIONS = [
  { value: '/register', get label() { return uiText('Đăng ký CTV (/register)', 'CTV registration (/register)', 'CTV登録 (/register)'); } },
  { value: '/', get label() { return uiText('Trang chủ (/)', 'Home page (/)', 'ホーム (/)'); } },
  { value: '/login', get label() { return uiText('Đăng nhập (/login)', 'Sign in (/login)', 'ログイン (/login)'); } },
  { value: '/landing/collaborator', get label() { return uiText('Landing CTV (/landing/collaborator)', 'CTV landing (/landing/collaborator)', 'CTVランディング (/landing/collaborator)'); } },
  { value: '/landing/candidate', get label() { return uiText('Landing ứng viên (/landing/candidate)', 'Candidate landing (/landing/candidate)', '候補者ランディング (/landing/candidate)'); } },
];

export default function UtmLinkBuilderPage() {
  const [basePath, setBasePath] = useState('/register');
  const [customBase, setCustomBase] = useState('');
  const [campaign, setCampaign] = useState('ctv_registration');
  const [content, setContent] = useState('');
  const [term, setTerm] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const effectiveBase = (customBase.trim() || basePath).trim();

  const generatedLinks = useMemo(() => {
    const extra = { utmCampaign: campaign.trim() || 'ctv_registration', utmContent: content.trim() || undefined, utmTerm: term.trim() || undefined };
    return UTM_PLATFORMS.map((platform) => ({
      platform,
      url: buildUtmUrlForPlatform(effectiveBase, platform.key, extra),
    }));
  }, [effectiveBase, campaign, content, term]);

  const copyText = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Link2 className="h-7 w-7 text-red-600" />
          {uiText('Tạo link UTM theo nền tảng', 'Create UTM links by platform', 'プラットフォーム別にUTMリンクを作成')}
        </h1>
        <p className="mt-2 text-sm text-gray-600 max-w-3xl">
          <strong>{uiText('Tự động:', 'Automatic:', '自動:')}</strong>{' '}
          {uiText('User bấm link JobShare từ Facebook, TikTok, LinkedIn… (không cần ?utm_) — hệ thống đọc', 'When users click a JobShare link from Facebook, TikTok, LinkedIn… (no ?utm_ needed), the system reads the', 'ユーザーがFacebook、TikTok、LinkedInなどからJobShareのリンクをクリックすると（?utm_は不要）、システムが')}{' '}
          <code className="text-xs bg-gray-100 px-1 rounded">Referer</code>
          {uiText(', lưu session và gắn UTM lên mọi route trong phiên đó. Trang này chỉ dùng khi bạn muốn', ', stores it in the session and attaches UTM to every route in that session. Use this page only when you want to', 'を読み取り、セッションに保存して、そのセッション中のすべてのルートにUTMを付与します。このページは、マーケティングリンクに')}{' '}
          <strong>{uiText('ép campaign/content', 'force campaign/content', 'campaign/contentを強制')}</strong>{' '}
          {uiText('cụ thể (utm_campaign, utm_content) cho link marketing.', '(utm_campaign, utm_content) for a marketing link.', '（utm_campaign、utm_content）したい場合にのみ使用してください。')}
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">{uiText('URL đích', 'Destination URL', '遷移先URL')}</label>
            <select
              value={basePath}
              onChange={(e) => setBasePath(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {BASE_PATH_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">{uiText('Hoặc URL / path tùy chỉnh', 'Or custom URL / path', 'またはカスタムURL／パス')}</label>
            <input
              type="text"
              value={customBase}
              onChange={(e) => setCustomBase(e.target.value)}
              placeholder={uiText('https://jobshare.com/register hoặc /register', 'https://jobshare.com/register or /register', 'https://jobshare.com/register または /register')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">utm_campaign</label>
            <input
              type="text"
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">{uiText('utm_content (tuỳ chọn)', 'utm_content (optional)', 'utm_content（任意）')}</label>
            <input
              type="text"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="banner_q1, post_123..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 mb-1">{uiText('utm_term (tuỳ chọn)', 'utm_term (optional)', 'utm_term（任意）')}</label>
            <input
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="keyword..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <p className="text-xs text-gray-500">
          {uiText('URL gốc đang dùng:', 'Base URL in use:', '使用中のベースURL:')} <span className="font-mono text-gray-800">{effectiveBase}</span>
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-gray-100 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-800">
          {uiText('Link theo nền tảng', 'Links by platform', 'プラットフォーム別リンク')} ({generatedLinks.length})
        </div>
        <div className="divide-y divide-gray-100">
          {generatedLinks.map(({ platform, url }) => (
            <div key={platform.key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-gray-900">{platform.label}</div>
                <div className="mt-0.5 break-all font-mono text-xs text-gray-600">{url}</div>
                <div className="mt-1 text-[11px] text-gray-400">
                  utm_source={platform.utmSource} · utm_medium={platform.utmMedium}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(url, platform.key)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                {copiedKey === platform.key ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === platform.key ? uiText('Đã copy', 'Copied', 'コピーしました') : 'Copy link'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
