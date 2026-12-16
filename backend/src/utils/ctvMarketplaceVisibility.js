import {
  BusinessCtvMarketplaceListing,
  BusinessCtvMarketplaceListingAllowlist,
} from '../models/index.js';
import { MARKETPLACE_LISTING_STATUS } from '../constants/candidateSharing.js';

/**
 * SQL EXISTS: job DN chỉ hiện cho CTV khi listing PUBLISHED và
 * (không có allowlist) OR (CTV nằm trong allowlist).
 *
 * @param {number|string|null|undefined} collaboratorId
 * @param {string} [jobIdExpr] SQL expression for jobs.id (default Job alias)
 */
export function buildCtvMarketplacePublishedExistsSql(
  collaboratorId,
  jobIdExpr = '`Job`.`id`',
) {
  const ctvId = Number(collaboratorId);
  const hasCtv = Number.isFinite(ctvId) && ctvId > 0;
  const allowClause = hasCtv
    ? `(
        NOT EXISTS (
          SELECT 1 FROM business_ctv_marketplace_listing_allowlist a
          WHERE a.listing_id = m.id
        )
        OR EXISTS (
          SELECT 1 FROM business_ctv_marketplace_listing_allowlist a
          WHERE a.listing_id = m.id
            AND a.collaborator_id = ${ctvId}
        )
      )`
    : `(
        NOT EXISTS (
          SELECT 1 FROM business_ctv_marketplace_listing_allowlist a
          WHERE a.listing_id = m.id
        )
      )`;

  return `(
    EXISTS (
      SELECT 1 FROM business_ctv_marketplace_listings m
      WHERE m.job_id = ${jobIdExpr}
        AND m.status = ${MARKETPLACE_LISTING_STATUS.PUBLISHED}
        AND m.deleted_at IS NULL
        AND ${allowClause}
    )
  )`;
}

/**
 * SQL boolean fragment: listing row (alias `m`) visible to collaborator.
 * Dùng trong subquery `FROM business_ctv_marketplace_listings m`.
 */
export function buildListingAllowlistSqlForAlias(collaboratorId, listingAlias = 'm') {
  const ctvId = Number(collaboratorId);
  const hasCtv = Number.isFinite(ctvId) && ctvId > 0;
  if (!hasCtv) {
    return `(
      NOT EXISTS (
        SELECT 1 FROM business_ctv_marketplace_listing_allowlist a
        WHERE a.listing_id = ${listingAlias}.id
      )
    )`;
  }
  return `(
    NOT EXISTS (
      SELECT 1 FROM business_ctv_marketplace_listing_allowlist a
      WHERE a.listing_id = ${listingAlias}.id
    )
    OR EXISTS (
      SELECT 1 FROM business_ctv_marketplace_listing_allowlist a
      WHERE a.listing_id = ${listingAlias}.id
        AND a.collaborator_id = ${ctvId}
    )
  )`;
}

/** Subquery: listing ids PUBLISHED + visible to CTV (cho Op.in). */
export function buildVisiblePublishedListingIdsSubquery(collaboratorId) {
  return `(
    SELECT m.id
    FROM business_ctv_marketplace_listings m
    WHERE m.status = ${MARKETPLACE_LISTING_STATUS.PUBLISHED}
      AND m.deleted_at IS NULL
      AND ${buildListingAllowlistSqlForAlias(collaboratorId, 'm')}
  )`;
}

/**
 * @returns {Promise<boolean>}
 */
export async function canCollaboratorViewMarketplaceListing({ listingId, collaboratorId }) {
  const listing = await BusinessCtvMarketplaceListing.findOne({
    where: {
      id: listingId,
      status: MARKETPLACE_LISTING_STATUS.PUBLISHED,
    },
    attributes: ['id'],
  });
  if (!listing) return false;

  const allowCount = await BusinessCtvMarketplaceListingAllowlist.count({
    where: { listingId: listing.id },
  });
  if (allowCount === 0) return true;

  const ctvId = Number(collaboratorId);
  if (!Number.isFinite(ctvId) || ctvId <= 0) return false;

  const allowed = await BusinessCtvMarketplaceListingAllowlist.findOne({
    where: { listingId: listing.id, collaboratorId: ctvId },
    attributes: ['id'],
  });
  return Boolean(allowed);
}

/**
 * Job DN trên sàn: kiểm tra CTV có quyền xem (publish + allowlist).
 * Job WS (businessId null) luôn true.
 * @returns {Promise<boolean>}
 */
export async function canCollaboratorViewJobOnCtvList({ job, collaboratorId }) {
  if (!job) return false;
  if (job.businessId == null) return true;

  const listing = await BusinessCtvMarketplaceListing.findOne({
    where: {
      jobId: job.id,
      status: MARKETPLACE_LISTING_STATUS.PUBLISHED,
    },
    attributes: ['id'],
  });
  if (!listing) return false;
  return canCollaboratorViewMarketplaceListing({
    listingId: listing.id,
    collaboratorId,
  });
}

/**
 * Job DN đã có listing trên Sàn CTV (bất kỳ status) — dùng để nhận diện nguồn ctv_marketplace.
 * @param {{ id?: number, businessId?: number|null }|null|undefined} job
 * @returns {Promise<boolean>}
 */
export async function isJobListedOnCtvMarketplace(job) {
  if (!job?.id || job.businessId == null) return false;
  const listing = await BusinessCtvMarketplaceListing.findOne({
    where: { jobId: job.id },
    attributes: ['id'],
  });
  return Boolean(listing);
}
