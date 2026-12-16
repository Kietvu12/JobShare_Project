import React from 'react';
import { Phone } from 'lucide-react';
import {
  WS_SUPPORT_PHONE_DISPLAY,
  WS_SUPPORT_PHONE_TEL,
  formatPhoneTel,
} from '../../utils/wsSupportContact';
import { BUSINESS_HP_TEXT } from '../../utils/businessHomepageTypography';
import { useLanguage } from '../../context/LanguageContext';
import { translations } from '../../translations/translations';
import { uiText } from '../../utils/uiText.js';

export default function NominationChatContactBar({ responsibleContact = null, variant = 'default' }) {
  const { language } = useLanguage();
  const t = translations[language] || translations.vi;
  if (variant === 'hidden') return null;

  const isMarketplace = responsibleContact?.chatMode === 'marketplace';
  const wsPhone = responsibleContact?.wsPhone || WS_SUPPORT_PHONE_DISPLAY;
  const wsPhoneTel = responsibleContact?.wsPhoneTel || WS_SUPPORT_PHONE_TEL;
  const adminName = responsibleContact?.adminName;
  const adminPhone = responsibleContact?.adminPhone;
  const adminPhoneTel = formatPhoneTel(adminPhone);
  const businessName = responsibleContact?.businessName;
  const businessContactName = responsibleContact?.businessContactName;
  const businessPhone = responsibleContact?.businessPhone;
  const businessPhoneTel = formatPhoneTel(businessPhone);

  if (variant === 'subtle') {
    if (isMarketplace) {
      return (
        <div className={`shrink-0 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 text-slate-600 sm:px-4 ${BUSINESS_HP_TEXT.body}`}>
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{t.chatBusinessPartyLabel || uiText('Doanh nghiệp:', 'Business:', '企業:')}</span>
            <span className="font-semibold text-slate-800">
              {businessName || uiText('Doanh nghiệp', 'Business', '企業')}
            </span>
            {businessPhone ? (
              <a href={`tel:${businessPhoneTel}`} className="font-semibold text-[#0077B6] hover:underline">
                {businessPhone}
              </a>
            ) : null}
            <span className="text-slate-400">·</span>
            <span>{t.chatWsSupportLabel || 'WS hỗ trợ:'}</span>
            <a href={`tel:${wsPhoneTel}`} className="font-medium text-[#0077B6] hover:underline">
              {wsPhone}
            </a>
          </span>
        </div>
      );
    }

    return (
      <div className={`shrink-0 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 text-slate-600 sm:px-4 ${BUSINESS_HP_TEXT.body}`}>
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>{t.chatWsSupportLabel || 'WS hỗ trợ:'}</span>
          <a href={`tel:${wsPhoneTel}`} className="font-semibold text-[#0077B6] hover:underline">
            {wsPhone}
          </a>
          {adminName && adminPhone ? (
            <span>
              · {adminName}:{' '}
              <a href={`tel:${adminPhoneTel}`} className="font-medium text-[#0077B6] hover:underline">
                {adminPhone}
              </a>
            </span>
          ) : null}
        </span>
      </div>
    );
  }

  if (isMarketplace) {
    return (
      <div className="shrink-0 border-b border-[#0077B6]/15 bg-[#e8f4fa] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-relaxed text-[#006399]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {t.chatBusinessPartyLabel || uiText('Doanh nghiệp:', 'Business:', '企業:')}
            <span className="font-bold text-[#0f172a]">
              {businessName || uiText('Doanh nghiệp', 'Business', '企業')}
            </span>
            {businessPhone ? (
              <a
                href={`tel:${businessPhoneTel}`}
                className="font-bold underline decoration-[#0077B6]/35 underline-offset-2 hover:text-[#0077B6]"
              >
                {businessPhone}
              </a>
            ) : null}
          </span>
          {businessContactName ? (
            <span className="text-slate-600">
              {t.chatBusinessContactPrefix || uiText('Liên hệ DN —', 'Company contact —', '企業担当 —')}{' '}
              {businessContactName}
            </span>
          ) : null}
          <span className="text-slate-500">
            {t.chatWsSupportLabel || 'WS hỗ trợ:'}{' '}
            <a
              href={`tel:${wsPhoneTel}`}
              className="font-semibold text-[#006399] underline decoration-[#0077B6]/25 underline-offset-2 hover:text-[#0077B6]"
            >
              {wsPhone}
            </a>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="shrink-0 border-b border-[#0077B6]/15 bg-[#e8f4fa] px-3 py-2 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-relaxed text-[#006399]">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {t.chatWsPhoneLabel || 'SĐT phụ trách WS:'}
          <a
            href={`tel:${wsPhoneTel}`}
            className="font-bold underline decoration-[#0077B6]/35 underline-offset-2 hover:text-[#0077B6]"
          >
            {wsPhone}
          </a>
        </span>
        {adminName && adminPhone ? (
          <span className="text-slate-600">
            {t.chatAdminResponsiblePrefix || 'Admin phụ trách —'} {adminName}:{' '}
            <a
              href={`tel:${adminPhoneTel}`}
              className="font-semibold text-[#006399] underline decoration-[#0077B6]/25 underline-offset-2 hover:text-[#0077B6]"
            >
              {adminPhone}
            </a>
          </span>
        ) : null}
      </div>
    </div>
  );
}
