import { getJobApplicationStatus } from '../constants/jobApplicationStatus.js';

/**
 * Nhãn trạng thái theo nguồn trên cổng DN — đồng bộ frontend businessApplicationStatusFlow.js (vi).
 * Chỉ override các mã lệch so với JOB_APPLICATION_STATUS; còn lại dùng label chung.
 */
const BUSINESS_COMMON = {
  1: 'Hồ sơ trùng',
  3: 'Đang đánh giá hồ sơ',
  4: 'Không đạt hồ sơ',
  5: 'Đang đánh giá hồ sơ',
  6: 'Không đạt hồ sơ',
  7: 'Đang xếp lịch phỏng vấn',
  8: 'Đang xếp lịch phỏng vấn',
  9: 'Đang phỏng vấn',
  10: 'Trượt phỏng vấn',
  11: 'Đã gửi offer',
  12: 'Chờ vào công ty',
  13: 'Ứng viên từ chối offer',
  14: 'Đã vào công ty',
  15: 'Đã thanh toán',
  16: 'Ứng viên huỷ giữa chừng',
};

const CTV_OVERRIDES = {
  2: 'Hồ sơ mới được tiến cử',
};

const SCOUT_CREDIT_OVERRIDES = {
  19: 'Mới liên hệ ứng viên',
  17: 'Không có phản hồi',
  18: 'Ứng viên từ chối',
};

const SCOUT_PERFORMANCE_OVERRIDES = {
  2: 'Đã gửi yêu cầu uỷ thác WS',
  22: 'Đang chờ hoàn tất hợp đồng',
  3: 'WS đang hearing',
  4: 'Đã hearing – Ứng viên từ chối',
  20: 'Đã hearing – Đồng ý tiến cử',
  21: 'WS đang hoàn thiện hồ sơ',
  23: 'WS mới tiến cử',
};

/**
 * @param {number|string|null|undefined} status
 * @param {string|null|undefined} sourceType
 * @returns {string}
 */
export function getSourceAwareStatusLabel(status, sourceType) {
  const n = Number(status);
  const fallback = getJobApplicationStatus(n).label;
  if (!Number.isFinite(n)) return fallback;

  if (sourceType === 'ctv_marketplace' || sourceType === 'ctv_nomination') {
    return CTV_OVERRIDES[n] || BUSINESS_COMMON[n] || fallback;
  }
  if (sourceType === 'scout_credit') {
    return SCOUT_CREDIT_OVERRIDES[n] || BUSINESS_COMMON[n] || fallback;
  }
  if (sourceType === 'scout_performance') {
    return SCOUT_PERFORMANCE_OVERRIDES[n] || BUSINESS_COMMON[n] || fallback;
  }
  return fallback;
}
