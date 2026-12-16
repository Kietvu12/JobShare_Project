/** Candidate list & unlocked profile detail — Business portal */

import { getDateLocale } from './jobs.js';
import { getCurrentUiLocale } from '../../utils/installApiLanguageHeader';

const LIST_FILTER_ALL = 'all';

/** Trạng thái pipeline — một palette trung tính, tránh quá nhiều màu trên card */
const pipelineMeta = {
  vi: {
    new: { label: 'Mới', color: '#475569', bg: '#f1f5f9' },
    processing: { label: 'Đang xử lý', color: '#475569', bg: '#f1f5f9' },
    interview: { label: 'Phỏng vấn', color: '#475569', bg: '#f1f5f9' },
    hired: { label: 'Đã tuyển', color: '#166534', bg: '#ecfdf5' },
    rejected: { label: 'Không phù hợp', color: '#64748b', bg: '#f8fafc' },
    contact: { label: 'Liên hệ', color: '#475569', bg: '#f1f5f9' },
  },
  en: {
    new: { label: 'New', color: '#475569', bg: '#f1f5f9' },
    processing: { label: 'In progress', color: '#475569', bg: '#f1f5f9' },
    interview: { label: 'Interview', color: '#475569', bg: '#f1f5f9' },
    hired: { label: 'Hired', color: '#166534', bg: '#ecfdf5' },
    rejected: { label: 'Not a fit', color: '#64748b', bg: '#f8fafc' },
    contact: { label: 'Contacted', color: '#475569', bg: '#f1f5f9' },
  },
  ja: {
    new: { label: '新規', color: '#475569', bg: '#f1f5f9' },
    processing: { label: '対応中', color: '#475569', bg: '#f1f5f9' },
    interview: { label: '面接', color: '#475569', bg: '#f1f5f9' },
    hired: { label: '採用', color: '#166534', bg: '#ecfdf5' },
    rejected: { label: '不適合', color: '#64748b', bg: '#f8fafc' },
    contact: { label: '連絡済', color: '#475569', bg: '#f1f5f9' },
  },
};

const unlockMeta = {
  vi: {
    scout_credit: { label: 'Scout Trực Tiếp', color: '#0369a1', bg: '#e0f2fe' },
    scout_performance: { label: 'Scout Ủy Thác', color: '#0f766e', bg: '#ccfbf1' },
    ctv_marketplace: { label: 'Sàn CTV', color: '#6d28d9', bg: '#ede9fe' },
  },
  en: {
    scout_credit: { label: 'Direct Scout', color: '#0369a1', bg: '#e0f2fe' },
    scout_performance: { label: 'Omakase Scout', color: '#0f766e', bg: '#ccfbf1' },
    ctv_marketplace: { label: 'Collaborator Marketplace', color: '#6d28d9', bg: '#ede9fe' },
  },
  ja: {
    scout_credit: { label: 'ダイレクトスカウト', color: '#0369a1', bg: '#e0f2fe' },
    scout_performance: { label: 'おまかせスカウト', color: '#0f766e', bg: '#ccfbf1' },
    ctv_marketplace: { label: '採用パートナーマーケット', color: '#6d28d9', bg: '#ede9fe' },
  },
};

const perfRequestMeta = {
  vi: {
    pending: { label: 'Chờ WS duyệt', color: '#d97706', bg: '#fef3c7' },
    approved: { label: 'WS đã gửi gợi ý', color: '#059669', bg: '#d1fae5' },
    rejected: { label: 'WS từ chối', color: '#dc2626', bg: '#fee2e2' },
    cancelled: { label: 'Đã hủy', color: '#64748b', bg: '#f1f5f9' },
  },
  en: {
    pending: { label: 'Awaiting WS review', color: '#d97706', bg: '#fef3c7' },
    approved: { label: 'WS sent recommendations', color: '#059669', bg: '#d1fae5' },
    rejected: { label: 'WS declined', color: '#dc2626', bg: '#fee2e2' },
    cancelled: { label: 'Cancelled', color: '#64748b', bg: '#f1f5f9' },
  },
  ja: {
    pending: { label: 'WS承認待ち', color: '#d97706', bg: '#fef3c7' },
    approved: { label: 'WSが候補者を提案', color: '#059669', bg: '#d1fae5' },
    rejected: { label: 'WS却下', color: '#dc2626', bg: '#fee2e2' },
    cancelled: { label: 'キャンセル', color: '#64748b', bg: '#f1f5f9' },
  },
};

const perfExploreMeta = {
  vi: {
    interested: { label: 'Đang làm việc với WS', color: '#4f46e5', bg: '#e0e7ff' },
    declined: { label: 'Không tìm hiểu thêm', color: '#64748b', bg: '#f1f5f9' },
  },
  en: {
    interested: { label: 'Working with WS', color: '#4f46e5', bg: '#e0e7ff' },
    declined: { label: 'Not exploring further', color: '#64748b', bg: '#f1f5f9' },
  },
  ja: {
    interested: { label: 'WSと連携中', color: '#4f46e5', bg: '#e0e7ff' },
    declined: { label: '追加確認なし', color: '#64748b', bg: '#f1f5f9' },
  },
};

const perfStatusLabels = {
  vi: {
    pending: 'Chờ duyệt',
    approved: 'Đã duyệt',
    rejected: 'Từ chối',
    cancelled: 'Đã hủy',
  },
  en: {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
  },
  ja: {
    pending: '承認待ち',
    approved: '承認済',
    rejected: '却下',
    cancelled: 'キャンセル',
  },
};

export const candidatesI18n = {
  vi: {
    list: {
      emptyBody: 'Có vẻ bạn chưa có hồ sơ ứng viên nào. Hãy dùng Scout hoặc nhận tiến cử từ CTV qua Sàn CTV.',
      emptyCta: 'Tìm ứng viên trên Scout',
      unlockSourceLabel: 'Nguồn hồ sơ',
      unlockSourceAll: 'Tất cả nguồn',
      filtersTitle: 'Bộ lọc tìm kiếm',
      advancedFilters: 'Bộ lọc nâng cao',
      collapseAdvancedFilters: 'Thu gọn bộ lọc',
      clearConditions: 'Xóa điều kiện',
      searchButton: 'Tìm kiếm',
      resultCount: (n) => `${n} kết quả`,
      matchNotCalculated: 'Chưa tính match',
      locationModalTitle: 'Chọn khu vực',
      loading: 'Đang tải...',
      loadingList: 'Đang tải danh sách...',
      openedCount: (n) => `${n} hồ sơ ứng viên`,
      clickHint: 'Bấm vào hồ sơ để xem chi tiết trong tab mới',
      nominatedToJob: 'Tiến cử vào JD',
      emptyAll: 'Không tìm thấy ứng viên phù hợp.',
      emptyScoutCredit: 'Không tìm thấy ứng viên Scout Trực Tiếp.',
      emptyScoutPerformance: 'Không tìm thấy ứng viên Scout Ủy Thác.',
      emptyCtvMarketplace: 'Không tìm thấy ứng viên tiến cử từ Sàn CTV.',
      loadError: 'Không tải được danh sách ứng viên',
      nomination: {
        title: 'Tạo tiến cử',
        subtitle: 'Chọn JD đã đăng trên Sàn CTV để tiến cử ứng viên',
        candidatePrefix: 'Ứng viên',
        selectJob: 'Chọn JD',
        selectJobPlaceholder: 'Chọn job để tiến cử',
        searchJobPlaceholder: 'Tìm JD...',
        note: 'Ghi chú',
        notePlaceholder: 'Tuỳ chọn',
        submit: 'Tạo tiến cử',
        submitting: 'Đang tạo...',
        cancel: 'Hủy',
        success: 'Đã tạo đơn tiến cử thành công',
        alreadyExists: 'Ứng viên đã có đơn tiến cử cho JD này',
        submitError: 'Không thể tạo tiến cử',
        loadError: 'Không tải được danh sách JD',
        loadingJobs: 'Đang tải danh sách JD...',
        onMarketplaceBadge: 'Đã lên sàn',
        notOnMarketplaceBadge: 'Chưa lên sàn',
        goToMarketplace: 'Đến Sàn CTV',
        jobNotOnMarketplace: (title, status) => `JD "${title}" chưa được đưa lên Sàn CTV${status ? ` (trạng thái: ${status})` : ''}. Vui lòng đăng job lên sàn trước khi tiến cử.`,
        createNomination: 'Tạo tiến cử',
      },
    },
    detail: {
      backToList: 'Quay lại danh sách',
      loadingDetail: 'Đang tải chi tiết...',
      selectHint: 'Chọn ứng viên ở danh sách bên trái để xem hồ sơ',
      notFound: 'Không tìm thấy hồ sơ ứng viên',
      invalidId: 'ID ứng viên không hợp lệ',
      attachError: 'Không thể thêm vào tiến cử',
      loadError: 'Không tải được hồ sơ ứng viên',
      pipelineUpdateError: 'Không thể cập nhật trạng thái. Vui lòng thử lại.',
      overview: 'Tổng quan',
      profileInfo: 'Thông tin hồ sơ',
      unlockedBadge: 'Đã mở',
      cvCode: (code) => `Mã CV: ${code}`,
      unlockedLine: (source, date) => `${source} · Mở ${date}`,
      moreActions: 'Thêm',
      fields: {
        email: 'Email',
        phone: 'Số điện thoại',
        furigana: 'Furigana',
        birthDate: 'Ngày sinh',
        gender: 'Giới tính',
        desiredLocation: 'Địa điểm mong muốn',
        experience: 'Kinh nghiệm',
        desiredPosition: 'Vị trí mong muốn',
        desiredSalary: 'Mức lương mong muốn',
        jlptLanguages: 'JLPT / Ngoại ngữ',
        residenceStatus: 'Tư cách lưu trú',
        visaExpiry: 'Ngày hết hạn visa',
        currentResidence: 'Nơi cư trú hiện tại',
        addressCurrent: 'Địa chỉ hiện tại',
        addressOrigin: 'Địa chỉ gốc',
        postalCode: 'Mã bưu điện',
        otherCountry: 'Quốc gia khác',
        passport: 'Hộ chiếu',
        currentSalary: 'Lương hiện tại',
        desiredSalarySection: 'Lương mong muốn',
      },
      sections: {
        pr: 'PR / Giới thiệu',
        skills: 'Kỹ năng',
        education: 'Học vấn',
        workHistory: 'Lịch sử công việc',
        certificates: 'Chứng chỉ',
        visaResidence: 'Visa & cư trú',
        salary: 'Lương',
        motivation: 'Động lực',
      },
      metrics: {
        approachStatus: 'Trạng thái tiếp cận',
        wsRequest: 'Yêu cầu WS',
        experience: 'Kinh nghiệm',
        profileUnlock: 'Mở hồ sơ',
        creditUsed: 'Credit đã dùng',
        overview: 'Tổng quan',
        pipeline: 'Pipeline',
        scoutCredit: 'Scout Trực Tiếp',
        recommendations: (n) => `${n} gợi ý`,
      },
      matchedJobs: {
        title: 'JD phù hợp',
        subtitle: 'Gợi ý từ AI theo hồ sơ ứng viên và JD của doanh nghiệp',
        analyzing: 'Đang phân tích...',
        loadError: 'Không tải được gợi ý JD phù hợp',
        empty: 'Chưa có JD phù hợp (match ≥ 40%)',
        match: (score) => `Match ${score}%`,
        jobCode: (code) => `Mã: ${code}`,
        adding: 'Đang xử lý...',
        addToPipeline: 'Đưa vào tuyển chọn',
        added: 'Đã trong tuyển chọn',
      },
      attachConfirm: {
        title: 'Xác nhận đưa vào tuyển chọn',
        subtitle: 'Hệ thống sẽ tạo hồ sơ ứng tuyển cho JD này. Ứng viên chưa vào quy trình cho đến khi bạn xác nhận.',
        viewJobDetail: 'Xem chi tiết JD',
        cancel: 'Hủy',
        confirm: 'Xác nhận đưa vào tuyển chọn',
        submitting: 'Đang xử lý...',
        warningsTitle: 'Lưu ý trước khi xác nhận',
        aiReasonTitle: 'Lý do AI gợi ý',
        aiReasonLoading: 'Đang tải phân tích AI...',
        aiReasonFallback: (score) => `Phù hợp khoảng ${score}% theo điểm match AI.`,
        matchLabel: (score) => `Match ${score}%`,
        fields: {
          location: 'Địa điểm',
          salary: 'Mức lương',
          experience: 'Yêu cầu kinh nghiệm',
          jlpt: 'JLPT / Tiếng Nhật',
          requirements: 'Điều kiện bắt buộc',
        },
        warnings: {
          lowMatch: 'Match dưới 50%. Hãy xem xét kỹ trước khi đưa vào tuyển chọn.',
          missingContact: 'Hồ sơ thiếu email và số điện thoại.',
          incompleteProfile: 'Thiếu JLPT hoặc kinh nghiệm — khó đối chiếu yêu cầu JD.',
        },
        successTitle: 'Đã đưa vào tuyển chọn',
        successBody: 'Hồ sơ ứng tuyển đã được tạo. Bạn có thể quản lý tại màn Ứng viên / Pipeline.',
        goApplications: 'Mở quản lý ứng viên',
      },
      headerMenu: {
        updateStatus: 'Cập nhật trạng thái',
        addNote: 'Ghi chú',
        downloadCv: 'Tải CV',
        hideProfile: 'Ẩn hồ sơ',
        comingSoon: 'Tính năng đang được hoàn thiện.',
      },
      sidebar: {
        perfWsTitle: 'Scout Ủy Thác · WS',
        noPerfRequest: 'Chưa có yêu cầu WS gắn với hồ sơ này.',
        requestLabel: 'Yêu cầu',
        recommendationsSuffix: (n) => `${n} gợi ý`,
        workingWithWs: 'Làm việc với WS',
        findingSimilar: 'WS đang tìm ứng viên tương tự cho bạn',
        reviewingRequest: 'WS đang xem xét yêu cầu của bạn',
        explorePrompt: 'WS có gợi ý phù hợp. Bạn có muốn WS hỗ trợ thêm về ứng viên này?',
        exploreYes: 'Có — WS hỗ trợ liên hệ',
        exploreNo: 'Không, cảm ơn',
        viewOnScout: 'Xem gợi ý trên Scout',
        chatWithWs: 'Chat với WS',
        statusTitle: 'Trạng thái',
        approachTitle: 'Trạng thái tiếp cận',
        perfFeeNote: 'Gói Scout Ủy Thác · Phí 20% khi tuyển thành công',
        creditCostNote: (cost) => `Chi phí mở: ${cost ?? '—'} credit`,
        statusSaving: 'Đang lưu trạng thái...',
        statusReadOnly: 'Trạng thái chỉ xem với nguồn hồ sơ này.',
        perfStatusManagedByWs: 'Scout Ủy Thác — trạng thái tiếp cận do WS hỗ trợ cập nhật.',
        activity: 'Hoạt động',
        callPhone: (phone) => `Gọi ${phone}`,
        noPhone: 'Không có SĐT',
        email: 'Email',
        noEmail: 'Không có email',
        findMoreOnScout: 'Tìm thêm trên Scout',
        createNomination: 'Tạo tiến cử',
      },
      timeline: {
        unlockProfile: (source) => `Mở hồ sơ Scout (${source})`,
        addToCandidates: 'Thêm vào hồ sơ ứng viên',
        perfRequest: (status) => `Yêu cầu Scout Ủy Thác (${status})`,
        wsHandled: 'WS xử lý yêu cầu',
        businessInterested: 'DN xác nhận quan tâm — WS đang hỗ trợ liên hệ',
        findingSimilar: 'WS đang tìm thêm ứng viên tương tự',
      },
    },
    format: {
      gender: { male: 'Nam', female: 'Nữ', other: 'Khác' },
      yes: 'Có',
      no: 'Không',
      years: (n) => `${n} năm`,
      age: (n) => `${n} tuổi`,
    },
  },
  en: {
    list: {
      emptyBody: 'You do not have any candidate profiles yet. Find talent via Scout or receive nominations from collaborator partners on the marketplace.',
      emptyCta: 'Find candidates on Scout',
      unlockSourceLabel: 'Profile source',
      unlockSourceAll: 'All sources',
      filtersTitle: 'Search filters',
      advancedFilters: 'Advanced filters',
      collapseAdvancedFilters: 'Hide filters',
      clearConditions: 'Clear conditions',
      searchButton: 'Search',
      resultCount: (n) => `${n} results`,
      matchNotCalculated: 'Match not calculated',
      locationModalTitle: 'Select region',
      loading: 'Loading...',
      loadingList: 'Loading list...',
      openedCount: (n) => `${n} candidate profiles`,
      clickHint: 'Click a profile to open details in a new tab',
      nominatedToJob: 'Nominated to JD',
      emptyAll: 'No matching candidates found.',
      emptyScoutCredit: 'No Direct Scout candidates found.',
      emptyScoutPerformance: 'No Omakase Scout candidates found.',
      emptyCtvMarketplace: 'No Collaborator marketplace nominations found.',
      loadError: 'Could not load candidate list',
      nomination: {
        title: 'Create nomination',
        subtitle: 'Select a JD published on the Collaborator marketplace',
        candidatePrefix: 'Candidate',
        selectJob: 'Select JD',
        selectJobPlaceholder: 'Choose a job to nominate',
        searchJobPlaceholder: 'Search JD...',
        note: 'Note',
        notePlaceholder: 'Optional',
        submit: 'Create nomination',
        submitting: 'Creating...',
        cancel: 'Cancel',
        success: 'Nomination created successfully',
        alreadyExists: 'This candidate already has a nomination for this JD',
        submitError: 'Could not create nomination',
        loadError: 'Could not load job list',
        loadingJobs: 'Loading jobs...',
        onMarketplaceBadge: 'On marketplace',
        notOnMarketplaceBadge: 'Not on marketplace',
        goToMarketplace: 'Go to Collaborator Marketplace',
        jobNotOnMarketplace: (title, status) => `JD "${title}" is not published on the Collaborator marketplace${status ? ` (status: ${status})` : ''}. Please publish the job first.`,
        createNomination: 'Create nomination',
      },
    },
    detail: {
      backToList: 'Back to list',
      loadingDetail: 'Loading profile...',
      selectHint: 'Select a candidate from the list to view their profile',
      notFound: 'Candidate profile not found',
      invalidId: 'Invalid candidate ID',
      attachError: 'Could not add to pipeline',
      loadError: 'Could not load candidate profile',
      pipelineUpdateError: 'Could not update status. Please try again.',
      overview: 'Overview',
      profileInfo: 'Profile details',
      unlockedBadge: 'Unlocked',
      cvCode: (code) => `CV code: ${code}`,
      unlockedLine: (source, date) => `${source} · Unlocked ${date}`,
      moreActions: 'More',
      fields: {
        email: 'Email',
        phone: 'Phone',
        furigana: 'Furigana',
        birthDate: 'Date of birth',
        gender: 'Gender',
        desiredLocation: 'Preferred location',
        experience: 'Experience',
        desiredPosition: 'Desired role',
        desiredSalary: 'Expected salary',
        jlptLanguages: 'JLPT / Languages',
        residenceStatus: 'Residence status',
        visaExpiry: 'Visa expiry',
        currentResidence: 'Current residence',
        addressCurrent: 'Current address',
        addressOrigin: 'Permanent address',
        postalCode: 'Postal code',
        otherCountry: 'Other country',
        passport: 'Passport',
        currentSalary: 'Current salary',
        desiredSalarySection: 'Expected salary',
      },
      sections: {
        pr: 'PR / Introduction',
        skills: 'Skills',
        education: 'Education',
        workHistory: 'Work history',
        certificates: 'Certificates',
        visaResidence: 'Visa & residence',
        salary: 'Salary',
        motivation: 'Motivation',
      },
      metrics: {
        approachStatus: 'Approach status',
        wsRequest: 'WS request',
        experience: 'Experience',
        profileUnlock: 'Profile unlocked',
        creditUsed: 'Credits used',
        overview: 'Overview',
        pipeline: 'Pipeline',
        scoutCredit: 'Direct Scout',
        recommendations: (n) => `${n} recommendations`,
      },
      matchedJobs: {
        title: 'Matching JDs',
        subtitle: 'AI suggestions based on this profile and your job descriptions',
        analyzing: 'Analyzing...',
        loadError: 'Could not load matching JD suggestions',
        empty: 'No matching JDs yet (match ≥ 40%)',
        match: (score) => `Match ${score}%`,
        jobCode: (code) => `Code: ${code}`,
        adding: 'Processing...',
        added: 'Already in selection',
        addToPipeline: 'Add to selection',
      },
      attachConfirm: {
        title: 'Confirm add to selection',
        subtitle: 'An application record will be created for this JD after you confirm.',
        viewJobDetail: 'View full JD',
        cancel: 'Cancel',
        confirm: 'Confirm add to selection',
        submitting: 'Processing...',
        warningsTitle: 'Review before confirming',
        aiReasonTitle: 'AI recommendation',
        aiReasonLoading: 'Loading AI insight...',
        aiReasonFallback: (score) => `About ${score}% match based on AI scoring.`,
        matchLabel: (score) => `Match ${score}%`,
        fields: {
          location: 'Location',
          salary: 'Salary',
          experience: 'Experience required',
          jlpt: 'JLPT / Japanese',
          requirements: 'Must-have requirements',
        },
        warnings: {
          lowMatch: 'Match is below 50%. Review carefully before confirming.',
          missingContact: 'Profile is missing email and phone.',
          incompleteProfile: 'Missing JLPT or experience — hard to compare with JD requirements.',
        },
        successTitle: 'Added to selection',
        successBody: 'Application created. Manage it from Applications / Pipeline.',
        goApplications: 'Open applications',
      },
      headerMenu: {
        updateStatus: 'Update status',
        addNote: 'Add note',
        downloadCv: 'Download CV',
        hideProfile: 'Hide profile',
        comingSoon: 'This feature is coming soon.',
      },
      sidebar: {
        perfWsTitle: 'Omakase Scout · WS',
        noPerfRequest: 'No WS request linked to this profile yet.',
        requestLabel: 'Request',
        recommendationsSuffix: (n) => `${n} recommendations`,
        workingWithWs: 'Working with WS',
        findingSimilar: 'WS is finding similar candidates for you',
        reviewingRequest: 'WS is reviewing your request',
        explorePrompt: 'WS has a good match. Would you like WS to help you reach out about this candidate?',
        exploreYes: 'Yes — WS helps with outreach',
        exploreNo: 'No, thanks',
        viewOnScout: 'View suggestions on Scout',
        chatWithWs: 'Chat with WS',
        statusTitle: 'Status',
        approachTitle: 'Approach status',
        perfFeeNote: 'Omakase Scout · 20% fee on successful hire',
        creditCostNote: (cost) => `Unlock cost: ${cost ?? '—'} credits`,
        statusSaving: 'Saving status...',
        statusReadOnly: 'Status is read-only for this profile source.',
        perfStatusManagedByWs: 'Omakase Scout — approach status is updated with WS support.',
        activity: 'Activity',
        callPhone: (phone) => `Call ${phone}`,
        noPhone: 'No phone number',
        email: 'Email',
        noEmail: 'No email',
        findMoreOnScout: 'Find more on Scout',
        createNomination: 'Create nomination',
      },
      timeline: {
        unlockProfile: (source) => `Unlocked Scout profile (${source})`,
        addToCandidates: 'Added to candidate list',
        perfRequest: (status) => `Omakase Scout request (${status})`,
        wsHandled: 'WS handled request',
        businessInterested: 'Company confirmed interest — WS is helping with outreach',
        findingSimilar: 'WS is finding more similar candidates',
      },
    },
    format: {
      gender: { male: 'Male', female: 'Female', other: 'Other' },
      yes: 'Yes',
      no: 'No',
      years: (n) => `${n} yr${n === 1 ? '' : 's'}`,
      age: (n) => `${n} yrs old`,
    },
  },
  ja: {
    list: {
      emptyBody: 'まだ候補者プロフィールがありません。Scoutで探すか、採用パートナーマーケット経由の推薦を受け取ってください。',
      emptyCta: 'Scoutで候補者を探す',
      unlockSourceLabel: 'プロフィール元',
      unlockSourceAll: 'すべてのソース',
      filtersTitle: '検索フィルター',
      advancedFilters: '詳細フィルター',
      collapseAdvancedFilters: 'フィルターを閉じる',
      clearConditions: '条件をクリア',
      searchButton: '検索',
      resultCount: (n) => `${n}件`,
      matchNotCalculated: 'マッチ未算出',
      locationModalTitle: '地域を選択',
      loading: '読み込み中...',
      loadingList: 'リストを読み込み中...',
      openedCount: (n) => `候補者 ${n}件`,
      clickHint: 'プロフィールをクリックすると新しいタブで詳細が開きます',
      nominatedToJob: 'JDへの推薦',
      emptyAll: '該当する候補者が見つかりません。',
      emptyScoutCredit: 'ダイレクトスカウトの候補者が見つかりません。',
      emptyScoutPerformance: 'おまかせスカウトの候補者が見つかりません。',
      emptyCtvMarketplace: '採用パートナーマーケット経由の候補者が見つかりません。',
      loadError: '候補者リストを読み込めませんでした',
      nomination: {
        title: '推薦を作成',
        subtitle: '採用パートナーマーケットに掲載済みのJDを選択',
        candidatePrefix: '候補者',
        selectJob: 'JDを選択',
        selectJobPlaceholder: '推薦先JDを選択',
        searchJobPlaceholder: 'JDを検索...',
        note: 'メモ',
        notePlaceholder: '任意',
        submit: '推薦を作成',
        submitting: '作成中...',
        cancel: 'キャンセル',
        success: '推薦を作成しました',
        alreadyExists: 'このJDには既に推薦があります',
        submitError: '推薦を作成できませんでした',
        loadError: 'JDリストを読み込めませんでした',
        loadingJobs: 'JDリストを読み込み中...',
        onMarketplaceBadge: '掲載中',
        notOnMarketplaceBadge: '未掲載',
        goToMarketplace: '採用パートナーマーケットへ',
        jobNotOnMarketplace: (title, status) => `JD「${title}」は採用パートナーマーケットに未掲載${status ? `（${status}）` : ''}です。先に掲載してください。`,
        createNomination: '推薦を作成',
      },
    },
    detail: {
      backToList: 'リストに戻る',
      loadingDetail: '詳細を読み込み中...',
      selectHint: '左のリストから候補者を選択してプロフィールを表示',
      notFound: '候補者プロフィールが見つかりません',
      invalidId: '候補者IDが無効です',
      attachError: '選考パイプラインに追加できませんでした',
      loadError: '候補者プロフィールを読み込めませんでした',
      pipelineUpdateError: 'ステータスを更新できませんでした。もう一度お試しください。',
      overview: '概要',
      profileInfo: 'プロフィール情報',
      unlockedBadge: '開示済',
      cvCode: (code) => `CVコード: ${code}`,
      unlockedLine: (source, date) => `${source} · 開示 ${date}`,
      moreActions: 'その他',
      fields: {
        email: 'Email',
        phone: '電話番号',
        furigana: 'フリガナ',
        birthDate: '生年月日',
        gender: '性別',
        desiredLocation: '希望勤務地',
        experience: '経験',
        desiredPosition: '希望職種',
        desiredSalary: '希望年収',
        jlptLanguages: 'JLPT / 語学',
        residenceStatus: '在留資格',
        visaExpiry: 'ビザ有効期限',
        currentResidence: '現住所',
        addressCurrent: '現住所（詳細）',
        addressOrigin: '本籍地',
        postalCode: '郵便番号',
        otherCountry: 'その他の国',
        passport: 'パスポート',
        currentSalary: '現年収',
        desiredSalarySection: '希望年収',
      },
      sections: {
        pr: 'PR / 自己紹介',
        skills: 'スキル',
        education: '学歴',
        workHistory: '職歴',
        certificates: '資格',
        visaResidence: 'ビザ・在留',
        salary: '年収',
        motivation: '志望動機',
      },
      metrics: {
        approachStatus: 'アプローチ状況',
        wsRequest: 'WSリクエスト',
        experience: '経験',
        profileUnlock: 'プロフィール開示',
        creditUsed: '使用クレジット',
        overview: '概要',
        pipeline: 'Pipeline',
        scoutCredit: 'ダイレクトスカウト',
        recommendations: (n) => `提案 ${n}件`,
      },
      matchedJobs: {
        title: 'マッチするJD',
        subtitle: '候補者プロフィールと貴社JDに基づくAI提案',
        analyzing: '分析中...',
        loadError: 'マッチJD提案を読み込めませんでした',
        empty: 'マッチするJDはありません（match ≥ 40%）',
        match: (score) => `Match ${score}%`,
        jobCode: (code) => `コード: ${code}`,
        adding: '処理中...',
        added: '選考に追加済',
        addToPipeline: '選考に追加',
      },
      attachConfirm: {
        title: '選考追加の確認',
        subtitle: '確認後、このJDの応募レコードが作成されます。',
        viewJobDetail: 'JD詳細を見る',
        cancel: 'キャンセル',
        confirm: '選考に追加を確定',
        submitting: '処理中...',
        warningsTitle: '確認前の注意',
        aiReasonTitle: 'AIの推薦理由',
        aiReasonLoading: 'AI分析を読み込み中...',
        aiReasonFallback: (score) => `AIスコア約${score}%のマッチです。`,
        matchLabel: (score) => `Match ${score}%`,
        fields: {
          location: '勤務地',
          salary: '給与',
          experience: '必要な経験',
          jlpt: 'JLPT / 日本語',
          requirements: '必須条件',
        },
        warnings: {
          lowMatch: 'マッチ50%未満。追加前に十分ご確認ください。',
          missingContact: 'メールと電話がありません。',
          incompleteProfile: 'JLPTまたは経験が不足 — JD要件との比較が難しいです。',
        },
        successTitle: '選考に追加しました',
        successBody: '応募が作成されました。応募管理から確認できます。',
        goApplications: '応募管理を開く',
      },
      headerMenu: {
        updateStatus: 'ステータス更新',
        addNote: 'メモ',
        downloadCv: 'CVダウンロード',
        hideProfile: 'プロフィールを非表示',
        comingSoon: '近日公開予定です。',
      },
      sidebar: {
        perfWsTitle: 'おまかせスカウト · WS',
        noPerfRequest: 'このプロフィールに紐づくWSリクエストはありません。',
        requestLabel: 'リクエスト',
        recommendationsSuffix: (n) => `提案 ${n}件`,
        workingWithWs: 'WSと連携',
        findingSimilar: 'WSが類似候補者を探しています',
        reviewingRequest: 'WSがリクエストを確認中です',
        explorePrompt: 'WSから適合する提案があります。この候補者についてWSのサポートを希望しますか？',
        exploreYes: 'はい — WSが連絡をサポート',
        exploreNo: 'いいえ、結構です',
        viewOnScout: 'Scoutで提案を見る',
        chatWithWs: 'WSとチャット',
        statusTitle: 'ステータス',
        approachTitle: 'アプローチ状況',
        perfFeeNote: 'おまかせスカウト · 採用成功時20%手数料',
        creditCostNote: (cost) => `開示コスト: ${cost ?? '—'} credit`,
        statusSaving: 'ステータスを保存中...',
        statusReadOnly: 'このプロフィールソースではステータスは閲覧のみです。',
        perfStatusManagedByWs: 'おまかせスカウト — アプローチ状況はWSが更新します。',
        activity: 'アクティビティ',
        callPhone: (phone) => `${phone}に電話`,
        noPhone: '電話番号なし',
        email: 'Email',
        noEmail: 'メールなし',
        findMoreOnScout: 'Scoutでさらに探す',
        createNomination: '推薦を作成',
      },
      timeline: {
        unlockProfile: (source) => `Scoutプロフィール開示 (${source})`,
        addToCandidates: '候補者リストに追加',
        perfRequest: (status) => `おまかせスカウトリクエスト (${status})`,
        wsHandled: 'WSがリクエストを処理',
        businessInterested: '企業が関心を確認 — WSが連絡をサポート中',
        findingSimilar: 'WSが類似候補者を追加探索中',
      },
    },
    format: {
      gender: { male: '男性', female: '女性', other: 'その他' },
      yes: 'はい',
      no: 'いいえ',
      years: (n) => `${n}年`,
      age: (n) => `${n}歳`,
    },
  },
};

function resolveLang(language) {
  return candidatesI18n[language] ? language : 'vi';
}

export function getCandidateCopy(language) {
  return candidatesI18n[resolveLang(language)];
}

export function getCandidateUnlockSourceOptions(language) {
  const lang = resolveLang(language);
  const list = getCandidateCopy(lang).list;
  const unlock = unlockMeta[lang];
  return [
    { value: LIST_FILTER_ALL, label: list.unlockSourceAll },
    { value: 'scout_credit', label: unlock.scout_credit.label },
    { value: 'scout_performance', label: unlock.scout_performance.label },
    { value: 'ctv_marketplace', label: unlock.ctv_marketplace.label },
  ];
}

export function getCandidateListFilterEmptyText(filterId, language) {
  const list = getCandidateCopy(language).list;
  if (filterId === 'scout_credit') return list.emptyScoutCredit;
  if (filterId === 'scout_performance') return list.emptyScoutPerformance;
  if (filterId === 'ctv_marketplace') return list.emptyCtvMarketplace;
  return list.emptyAll;
}

export function getLocalizedScoutPipelineMeta(status, language = getCurrentUiLocale()) {
  const lang = resolveLang(language);
  const map = pipelineMeta[lang];
  return map[status] || map.new;
}

export function getLocalizedScoutUnlockSourceMeta(unlockType, language = getCurrentUiLocale()) {
  const lang = resolveLang(language);
  const map = unlockMeta[lang];
  return map[unlockType] || map.scout_credit;
}

export function getLocalizedScoutPerformanceRequestMeta(status, language = getCurrentUiLocale()) {
  const lang = resolveLang(language);
  const map = perfRequestMeta[lang];
  return map[status] || map.pending;
}

export function getLocalizedScoutPerformanceExploreMeta(exploreStatus, language = getCurrentUiLocale()) {
  if (!exploreStatus) return null;
  const lang = resolveLang(language);
  const map = perfExploreMeta[lang];
  return map[exploreStatus] || null;
}

export function getLocalizedScoutPerformanceRequestStatusLabel(status, language = getCurrentUiLocale()) {
  const lang = resolveLang(language);
  const map = perfStatusLabels[lang];
  return map[status] || status || '—';
}

export function formatCandidateGender(value, language = getCurrentUiLocale()) {
  const g = getCandidateCopy(language).format.gender;
  const n = Number(value);
  if (n === 1) return g.male;
  if (n === 2) return g.female;
  if (n === 3) return g.other;
  return value || '—';
}

export function formatCandidateYesNo(value, language = getCurrentUiLocale()) {
  const f = getCandidateCopy(language).format;
  const n = Number(value);
  if (n === 1) return f.yes;
  if (n === 0) return f.no;
  return value == null || value === '' ? '—' : String(value);
}

export function formatCandidateExperienceYears(years, language = getCurrentUiLocale()) {
  const n = Number(years);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return getCandidateCopy(language).format.years(n);
}

export function formatCandidateAgeGender(candidate, language = getCurrentUiLocale()) {
  const gender = formatCandidateGender(candidate?.gender, language);
  let agePart = '';
  if (candidate?.birthDate) {
    const birth = new Date(candidate.birthDate);
    if (!Number.isNaN(birth.getTime())) {
      const age = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 3600 * 1000));
      if (age > 0) agePart = getCandidateCopy(language).format.age(age);
    }
  }
  return [gender !== '—' ? gender : null, agePart].filter(Boolean).join(', ') || '—';
}

export function formatCandidateListDate(value, language = getCurrentUiLocale()) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString(getDateLocale(language));
  } catch {
    return '—';
  }
}

export function formatCandidateNumber(n, language = getCurrentUiLocale()) {
  return Number(n || 0).toLocaleString(getDateLocale(language));
}
