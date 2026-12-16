import { JobApplication, Job, Admin, Business } from '../models/index.js';

const WS_SUPPORT_PHONE = process.env.WS_SUPPORT_PHONE || '0972899728';
const WS_SUPPORT_PHONE_TEL = process.env.WS_SUPPORT_PHONE_TEL || '+84972899728';

export function buildWsSupportContact() {
  return {
    wsPhone: WS_SUPPORT_PHONE,
    wsPhoneTel: WS_SUPPORT_PHONE_TEL,
  };
}

/**
 * Contact / participant context for nomination chat.
 * Marketplace (job.businessId): CTV ↔ DN (+ WS optional).
 * Legacy WS-managed: CTV ↔ Admin/WS.
 */
export async function loadNominationResponsibleContact(jobApplicationId) {
  const ws = buildWsSupportContact();
  const empty = {
    ...ws,
    chatMode: 'admin',
    adminName: null,
    adminPhone: null,
    businessId: null,
    businessName: null,
    businessContactName: null,
    businessPhone: null,
  };

  const id = parseInt(jobApplicationId, 10);
  if (!Number.isFinite(id)) return empty;

  const app = await JobApplication.findByPk(id, {
    attributes: ['id', 'adminResponsibleId'],
    include: [
      {
        model: Admin,
        as: 'adminResponsible',
        required: false,
        attributes: ['id', 'name', 'phone'],
      },
      {
        model: Job,
        as: 'job',
        required: false,
        attributes: ['id', 'businessId'],
        include: [
          {
            model: Business,
            as: 'business',
            required: false,
            attributes: ['id', 'companyName', 'companyNameEn', 'companyNameJp', 'contactName', 'contactPhone'],
          },
        ],
      },
    ],
  });

  const admin = app?.adminResponsible;
  const business = app?.job?.business;
  const businessId = app?.job?.businessId ?? business?.id ?? null;
  const isMarketplace = businessId != null;

  return {
    ...ws,
    chatMode: isMarketplace ? 'marketplace' : 'admin',
    adminName: admin?.name?.trim() || null,
    adminPhone: admin?.phone?.trim() || null,
    businessId: businessId != null ? Number(businessId) : null,
    businessName: business?.companyName?.trim() || null,
    businessContactName: business?.contactName?.trim() || null,
    businessPhone: business?.contactPhone?.trim() || null,
  };
}
