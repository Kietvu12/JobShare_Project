/**
 * Sàn CTV payout: DN fee → WS platform fee → CTV receivable.
 * CTV share = businessAmount × (100 − platformFeePercent) / 100
 * (e.g. DN 30% of annual, platform 30% of that fee → CTV gets 21% of annual).
 *
 * Creates BusinessCtvMarketplaceSettlement + PaymentRequest stubs so CTV payment
 * history / nomination detail can show expected fee, due date, and payout status
 * even before WS transfers money.
 */
import { Op } from 'sequelize';
import {
  Business,
  BusinessCtvMarketplaceListing,
  BusinessCtvMarketplaceSettlement,
  CVStorage,
  Job,
  JobApplication,
  PaymentRequest,
} from '../models/index.js';
import {
  DEFAULT_PLATFORM_FEE_PERCENT,
  MARKETPLACE_LISTING_STATUS,
  MARKETPLACE_SETTLEMENT_STATUS,
} from '../constants/candidateSharing.js';
import { STATUS_JOINED_COMPANY } from '../constants/jobApplicationStatus.js';

const MARKETPLACE_PR_NOTE_PREFIX = '[Sàn CTV]';

function roundMoney(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0) return 0;
  return Math.round(v);
}

function addMonthsDateOnly(dateInput, months) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function computeMarketplacePayoutAmounts({
  listing,
  yearlySalary,
  overrideBusinessAmount,
}) {
  const platformFeePercent = Number(
    listing?.platformFeePercent ?? listing?.platform_fee_percent ?? DEFAULT_PLATFORM_FEE_PERCENT,
  );
  const safePlatformPct = Number.isFinite(platformFeePercent)
    ? Math.min(100, Math.max(0, platformFeePercent))
    : DEFAULT_PLATFORM_FEE_PERCENT;

  let totalAmountBusiness = 0;
  let estimated = true;
  let feeBasis = 'listing';

  if (overrideBusinessAmount != null && overrideBusinessAmount !== '') {
    const override = Number(overrideBusinessAmount);
    if (Number.isFinite(override) && override >= 0) {
      totalAmountBusiness = override;
      estimated = false;
      feeBasis = 'invoice_or_confirmed';
    }
  }

  if (feeBasis === 'listing') {
    const feeType = String(listing?.referralFeeType || listing?.referral_fee_type || 'percent');
    const feeValue = Number(listing?.referralFeeValue ?? listing?.referral_fee_value ?? 0);
    if (feeType !== 'percent') {
      totalAmountBusiness = Number.isFinite(feeValue) && feeValue > 0 ? feeValue : 0;
      estimated = totalAmountBusiness <= 0;
    } else {
      const salary = Number(yearlySalary) || 0;
      if (salary > 0 && Number.isFinite(feeValue) && feeValue > 0) {
        totalAmountBusiness = (salary * feeValue) / 100;
        const cap = Number(listing?.maxBonusAmount ?? listing?.max_bonus_amount) || 0;
        if (cap > 0) totalAmountBusiness = Math.min(totalAmountBusiness, cap);
        estimated = false;
      } else {
        totalAmountBusiness = 0;
        estimated = true;
      }
    }
  }

  totalAmountBusiness = roundMoney(totalAmountBusiness);
  const platformFeeAmount = roundMoney(totalAmountBusiness * (safePlatformPct / 100));
  const ctvPayoutAmount = roundMoney(Math.max(0, totalAmountBusiness - platformFeeAmount));
  const ctvSharePercentOfFee = Math.max(0, 100 - safePlatformPct);

  return {
    totalAmountBusiness,
    platformFeePercent: safePlatformPct,
    platformFeeAmount,
    ctvPayoutAmount,
    ctvSharePercentOfFee,
    estimated,
    feeBasis,
    referralFeeType: String(listing?.referralFeeType || listing?.referral_fee_type || 'percent'),
    referralFeeValue: Number(listing?.referralFeeValue ?? listing?.referral_fee_value ?? 0) || 0,
  };
}

function resolveDueDate(jobApplication) {
  if (jobApplication?.expectedPaymentDate) {
    return String(jobApplication.expectedPaymentDate).slice(0, 10);
  }
  if (jobApplication?.nyushaDate) {
    return addMonthsDateOnly(jobApplication.nyushaDate, 3);
  }
  return null;
}

function formatPayoutSummary({
  settlement,
  paymentRequest,
  amounts,
  listing,
  jobApplication,
}) {
  const dueDate = resolveDueDate(jobApplication);
  const prStatus = paymentRequest != null ? Number(paymentRequest.status) : null;
  let payoutStatus = 'expected';
  let payoutStatusLabel = 'Dự kiến';
  if (settlement?.status === MARKETPLACE_SETTLEMENT_STATUS.PAID || prStatus === 3) {
    payoutStatus = 'paid';
    payoutStatusLabel = 'Đã thanh toán';
  } else if (settlement?.status === MARKETPLACE_SETTLEMENT_STATUS.CANCELLED || prStatus === 2) {
    payoutStatus = 'cancelled';
    payoutStatusLabel = 'Đã hủy';
  } else if (prStatus === 1) {
    payoutStatus = 'approved';
    payoutStatusLabel = 'Chờ chuyển khoản';
  } else if (settlement || Number(jobApplication?.status) >= STATUS_JOINED_COMPANY) {
    payoutStatus = 'pending';
    payoutStatusLabel = 'Chờ thanh toán';
  }

  const ctvAmount = paymentRequest
    ? Number(paymentRequest.amount) || amounts.ctvPayoutAmount
    : amounts.ctvPayoutAmount;

  return {
    isMarketplace: true,
    listingId: listing?.id || settlement?.listingId || null,
    settlementId: settlement?.id || null,
    paymentRequestId: paymentRequest?.id || null,
    totalAmountBusiness: amounts.totalAmountBusiness,
    platformFeePercent: amounts.platformFeePercent,
    platformFeeAmount: amounts.platformFeeAmount,
    ctvPayoutAmount: ctvAmount,
    ctvSharePercentOfFee: amounts.ctvSharePercentOfFee,
    referralFeeType: amounts.referralFeeType,
    referralFeeValue: amounts.referralFeeValue,
    estimated: amounts.estimated && !(paymentRequest && Number(paymentRequest.amount) > 0),
    dueDate,
    nyushaDate: jobApplication?.nyushaDate || null,
    expectedPaymentDate: jobApplication?.expectedPaymentDate || null,
    payoutStatus,
    payoutStatusLabel,
    settlementStatus: settlement?.status || null,
    paidAt: settlement?.paidAt || (prStatus === 3 ? (paymentRequest?.updatedAt || null) : null),
  };
}

async function loadMarketplaceApplicationContext(jobApplicationId) {
  const jobApplication = await JobApplication.findByPk(jobApplicationId, {
    include: [
      {
        model: Job,
        as: 'job',
        required: false,
        attributes: ['id', 'jobCode', 'title', 'businessId'],
        include: [{
          model: Business,
          as: 'business',
          required: false,
          attributes: ['id', 'companyName'],
        }],
      },
      {
        model: CVStorage,
        as: 'cv',
        required: false,
        attributes: ['id', 'name', 'code'],
      },
    ],
  });
  if (!jobApplication) return null;

  const businessId = jobApplication.job?.businessId;
  if (!businessId) return { jobApplication, listing: null, businessId: null };

  const listing = await BusinessCtvMarketplaceListing.findOne({
    where: {
      businessId,
      jobId: jobApplication.jobId,
      status: {
        [Op.in]: [
          MARKETPLACE_LISTING_STATUS.APPROVED,
          MARKETPLACE_LISTING_STATUS.PUBLISHED,
          MARKETPLACE_LISTING_STATUS.PAUSED,
          MARKETPLACE_LISTING_STATUS.CLOSED,
        ],
      },
    },
    order: [['id', 'DESC']],
  });

  return { jobApplication, listing, businessId };
}

async function findSettlementForApp(jobApplicationId) {
  return BusinessCtvMarketplaceSettlement.findOne({
    where: { jobApplicationId },
    order: [['id', 'DESC']],
  });
}

async function findPaymentRequestForApp(jobApplicationId, collaboratorId) {
  const where = { jobApplicationId };
  if (collaboratorId) where.collaboratorId = collaboratorId;
  return PaymentRequest.findOne({
    where,
    order: [['id', 'DESC']],
  });
}

function buildMarketplacePaymentNote(amounts) {
  const feePct = amounts.platformFeePercent;
  const sharePct = amounts.ctvSharePercentOfFee;
  const estimatedTag = amounts.estimated ? ' (ước tính — chờ xác nhận số tiền DN)' : '';
  return (
    `${MARKETPLACE_PR_NOTE_PREFIX} Phí CTV nhận = ${sharePct}% phí DN`
    + ` (WS giữ ${feePct}% phí dịch vụ).${estimatedTag}`
  );
}

/**
 * On hire (status ≥ JOINED): create settlement + PaymentRequest stub for CTV.
 * Idempotent. Also usable as backfill for already-joined marketplace apps.
 */
export async function ensureMarketplaceSettlementAndPaymentForApplication({
  jobApplicationId,
  businessAmount = null,
  forceRefreshAmount = false,
} = {}) {
  const ctx = await loadMarketplaceApplicationContext(jobApplicationId);
  if (!ctx?.listing || !ctx.businessId) return null;

  const { jobApplication, listing, businessId } = ctx;
  if (Number(jobApplication.status) < STATUS_JOINED_COMPANY) return null;
  if (!jobApplication.collaboratorId) return null;

  const amounts = computeMarketplacePayoutAmounts({
    listing,
    yearlySalary: jobApplication.yearlySalary,
    overrideBusinessAmount: businessAmount,
  });

  let settlement = await findSettlementForApp(jobApplication.id);
  if (!settlement) {
    settlement = await BusinessCtvMarketplaceSettlement.create({
      listingId: listing.id,
      jobApplicationId: jobApplication.id,
      businessId,
      collaboratorId: jobApplication.collaboratorId,
      candidateName: jobApplication.cv?.name || null,
      totalAmountBusiness: amounts.totalAmountBusiness,
      platformFeePercent: amounts.platformFeePercent,
      platformFeeAmount: amounts.platformFeeAmount,
      ctvPayoutAmount: amounts.ctvPayoutAmount,
      status: MARKETPLACE_SETTLEMENT_STATUS.PENDING,
      paidAt: null,
    });
  } else if (
    forceRefreshAmount
    || (businessAmount != null && Number(settlement.totalAmountBusiness) !== amounts.totalAmountBusiness)
    || (Number(settlement.ctvPayoutAmount) === 0 && amounts.ctvPayoutAmount > 0)
  ) {
    if (settlement.status !== MARKETPLACE_SETTLEMENT_STATUS.PAID) {
      await settlement.update({
        collaboratorId: settlement.collaboratorId || jobApplication.collaboratorId,
        candidateName: settlement.candidateName || jobApplication.cv?.name || null,
        totalAmountBusiness: amounts.totalAmountBusiness,
        platformFeePercent: amounts.platformFeePercent,
        platformFeeAmount: amounts.platformFeeAmount,
        ctvPayoutAmount: amounts.ctvPayoutAmount,
      });
    }
  }

  let paymentRequest = await findPaymentRequestForApp(
    jobApplication.id,
    jobApplication.collaboratorId,
  );

  const note = buildMarketplacePaymentNote(amounts);
  if (!paymentRequest) {
    paymentRequest = await PaymentRequest.create({
      collaboratorId: jobApplication.collaboratorId,
      jobApplicationId: jobApplication.id,
      amount: amounts.ctvPayoutAmount,
      status: 0,
      note,
    });
  } else if (
    forceRefreshAmount
    || (Number(paymentRequest.status) === 0
      && (
        (businessAmount != null && Number(paymentRequest.amount) !== amounts.ctvPayoutAmount)
        || (Number(paymentRequest.amount) === 0 && amounts.ctvPayoutAmount > 0)
      ))
  ) {
    paymentRequest.amount = amounts.ctvPayoutAmount;
    if (!paymentRequest.note || String(paymentRequest.note).includes(MARKETPLACE_PR_NOTE_PREFIX)) {
      paymentRequest.note = note;
    }
    await paymentRequest.save();
  }

  if (!jobApplication.expectedPaymentDate) {
    const due = resolveDueDate(jobApplication);
    if (due) {
      jobApplication.expectedPaymentDate = due;
      await jobApplication.save();
    }
  }

  return formatPayoutSummary({
    settlement,
    paymentRequest,
    amounts: {
      ...amounts,
      ctvPayoutAmount: Number(paymentRequest.amount) || amounts.ctvPayoutAmount,
      totalAmountBusiness: Number(settlement.totalAmountBusiness) || amounts.totalAmountBusiness,
      platformFeeAmount: Number(settlement.platformFeeAmount) || amounts.platformFeeAmount,
      platformFeePercent: Number(settlement.platformFeePercent) || amounts.platformFeePercent,
    },
    listing,
    jobApplication,
  });
}

/** When admin/DN confirms the business referral fee amount (invoice). */
export async function syncMarketplacePayoutFromBusinessAmount({
  jobApplicationId,
  businessAmount,
}) {
  return ensureMarketplaceSettlementAndPaymentForApplication({
    jobApplicationId,
    businessAmount,
    forceRefreshAmount: true,
  });
}

/**
 * DN invoice paid / application marked paid: refresh CTV amount and approve PR
 * (status=1) so CTV sees "awaiting transfer". Does not mark CTV paid yet.
 */
export async function approveMarketplaceCtvPayoutAfterBusinessPaid({
  jobApplicationId,
  businessAmount = null,
} = {}) {
  const summary = await ensureMarketplaceSettlementAndPaymentForApplication({
    jobApplicationId,
    businessAmount,
    forceRefreshAmount: businessAmount != null,
  });
  if (!summary?.paymentRequestId) return summary;

  const paymentRequest = await PaymentRequest.findByPk(summary.paymentRequestId);
  if (!paymentRequest) return summary;

  if (Number(paymentRequest.status) === 0) {
    paymentRequest.status = 1;
    paymentRequest.approvedAt = new Date();
    await paymentRequest.save();
  }

  return getCtvMarketplacePayoutSummary({
    jobApplicationId,
    collaboratorId: paymentRequest.collaboratorId,
  });
}

/** When PaymentRequest is marked paid by admin — mirror settlement.paid. */
export async function markMarketplaceSettlementPaidForApplication(jobApplicationId) {
  const settlement = await findSettlementForApp(jobApplicationId);
  if (!settlement) return null;
  if (settlement.status === MARKETPLACE_SETTLEMENT_STATUS.PAID) return settlement;
  await settlement.update({
    status: MARKETPLACE_SETTLEMENT_STATUS.PAID,
    paidAt: new Date(),
  });
  return settlement;
}

/**
 * Read-only (with light ensure) payout summary for CTV nomination detail.
 * Shows expected fee even before JOINED when listing exists.
 */
export async function getCtvMarketplacePayoutSummary({
  jobApplicationId,
  collaboratorId = null,
  ensureIfJoined = true,
} = {}) {
  const ctx = await loadMarketplaceApplicationContext(jobApplicationId);
  if (!ctx?.listing) return null;

  const { jobApplication, listing } = ctx;
  if (collaboratorId && Number(jobApplication.collaboratorId) !== Number(collaboratorId)) {
    return null;
  }

  if (
    ensureIfJoined
    && Number(jobApplication.status) >= STATUS_JOINED_COMPANY
    && jobApplication.collaboratorId
  ) {
    try {
      await ensureMarketplaceSettlementAndPaymentForApplication({ jobApplicationId });
    } catch (err) {
      console.error('[marketplaceCtvPayout] ensure on summary:', err?.message || err);
    }
  }

  const settlement = await findSettlementForApp(jobApplication.id);
  const paymentRequest = await findPaymentRequestForApp(
    jobApplication.id,
    jobApplication.collaboratorId,
  );

  const storedBusinessAmount = settlement ? Number(settlement.totalAmountBusiness) : 0;
  const amounts = computeMarketplacePayoutAmounts({
    listing,
    yearlySalary: jobApplication.yearlySalary,
    // Only trust stored settlement amount when it has been filled in
    overrideBusinessAmount: storedBusinessAmount > 0 ? storedBusinessAmount : null,
  });

  // Prefer stored settlement/PR amounts when present and non-zero
  if (settlement) {
    if (storedBusinessAmount > 0) {
      amounts.totalAmountBusiness = storedBusinessAmount;
      amounts.platformFeePercent = Number(settlement.platformFeePercent) || amounts.platformFeePercent;
      amounts.platformFeeAmount = Number(settlement.platformFeeAmount) || amounts.platformFeeAmount;
      amounts.ctvPayoutAmount = Number(settlement.ctvPayoutAmount) || amounts.ctvPayoutAmount;
      amounts.ctvSharePercentOfFee = Math.max(0, 100 - amounts.platformFeePercent);
      amounts.estimated = false;
    }
  }
  if (paymentRequest && Number(paymentRequest.amount) > 0) {
    amounts.ctvPayoutAmount = Number(paymentRequest.amount);
    amounts.estimated = false;
  }

  return formatPayoutSummary({
    settlement,
    paymentRequest,
    amounts,
    listing,
    jobApplication,
  });
}

/**
 * Backfill stubs for a CTV's joined marketplace apps that still lack PaymentRequest.
 * Called from payment history list so existing hires become visible.
 */
export async function ensurePendingMarketplacePayoutsForCollaborator(collaboratorId) {
  if (!collaboratorId) return 0;

  const apps = await JobApplication.findAll({
    where: {
      collaboratorId,
      status: { [Op.gte]: STATUS_JOINED_COMPANY },
    },
    attributes: ['id', 'jobId', 'status', 'collaboratorId'],
    include: [{
      model: Job,
      as: 'job',
      required: true,
      attributes: ['id', 'businessId'],
      where: { businessId: { [Op.ne]: null } },
    }],
    limit: 100,
  });

  let created = 0;
  for (const app of apps) {
    try {
      const before = await findPaymentRequestForApp(app.id, collaboratorId);
      const result = await ensureMarketplaceSettlementAndPaymentForApplication({
        jobApplicationId: app.id,
      });
      if (result && !before) created += 1;
    } catch (err) {
      console.error(
        `[marketplaceCtvPayout] backfill app #${app.id}:`,
        err?.message || err,
      );
    }
  }
  return created;
}

export default {
  computeMarketplacePayoutAmounts,
  ensureMarketplaceSettlementAndPaymentForApplication,
  syncMarketplacePayoutFromBusinessAmount,
  approveMarketplaceCtvPayoutAfterBusinessPaid,
  markMarketplaceSettlementPaidForApplication,
  getCtvMarketplacePayoutSummary,
  ensurePendingMarketplacePayoutsForCollaborator,
};
