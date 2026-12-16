/** Saiyo Branding page — VI / EN / JA */

import { getDateLocale } from './jobs.js';
import { getLocalizedJobTitle } from './jdBuilder.js';
import { getCurrentUiLocale } from '../../utils/installApiLanguageHeader';

const servicePackagesVi = [
  {
    id: 'landing',
    num: '01',
    title: 'Landing page chuyên nghiệp',
    subtitle: 'Trang tuyển dụng theo thương hiệu',
    variant: 'neutral',
    readyNow: true,
    features: [
      'Thiết kế theo thương hiệu doanh nghiệp',
      'Tối ưu hiển thị mobile',
      'Form ứng tuyển thông minh',
      'Tích hợp JobShare',
      'Báo cáo lượt xem & ứng tuyển',
    ],
    suitableFor: 'Doanh nghiệp cần trang tuyển dụng chuẩn employer branding, tối ưu chuyển đổi ứng viên.',
    deliveryBadge: { type: 'self_service', label: 'Tự phục vụ' },
    ctas: [
      { label: 'Tạo Landing Page có sẵn', tag: 'Free', tagTone: 'free', action: 'landing_free' },
      { label: 'Yêu cầu Landing Page chuyên biệt', tag: 'Pro', tagTone: 'pro', action: 'landing_pro' },
    ],
  },
  {
    id: 'recruitment_ads',
    num: '02',
    title: 'Quảng cáo tuyển dụng',
    subtitle: 'Tiếp cận ứng viên đa kênh',
    variant: 'brandLight',
    features: [
      'Quảng cáo FB, IG, LinkedIn, Google',
      'Targeting chính xác theo JD',
      'Tối ưu ngân sách & hiệu quả',
      'Báo cáo realtime',
      'Hỗ trợ triển khai A-Z',
    ],
    suitableFor: 'Doanh nghiệp muốn mở rộng reach và thu hút ứng viên tiềm năng nhanh.',
    serviceKey: 'recruitment_ads',
    deliveryBadge: { type: 'ws_support', label: 'WS tư vấn' },
    ctas: [
      { label: 'Xem tài liệu giới thiệu dịch vụ', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/recruitment-ads' },
      { label: 'Gửi yêu cầu dịch vụ', variant: 'yellow', action: 'request_service' },
    ],
  },
  {
    id: 'recruitment_event',
    num: '03',
    title: 'Seminar & event tuyển dụng',
    subtitle: 'Sự kiện online / offline',
    variant: 'neutral',
    features: [
      'Lên kế hoạch & kịch bản sự kiện',
      'Thiết kế banner, tài liệu',
      'Quản lý đăng ký & check-in',
      'Livestream & ghi hình',
      'Báo cáo hiệu quả sau sự kiện',
    ],
    suitableFor: 'Doanh nghiệp tổ chức hội thảo, job fair hoặc buổi giới thiệu công ty.',
    serviceKey: 'recruitment_event',
    deliveryBadge: { type: 'ws_support', label: 'WS tư vấn' },
    ctas: [
      { label: 'Xem tài liệu giới thiệu dịch vụ', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/seminar-campaign' },
      { label: 'Gửi yêu cầu dịch vụ', variant: 'yellow', action: 'request_service' },
    ],
  },
  {
    id: 'company_profile',
    num: '04',
    title: 'Thiết kế Company Profile',
    subtitle: 'Hồ sơ năng lực chuẩn thương hiệu',
    variant: 'neutral',
    features: [
      'Thiết kế hiện đại, bắt mắt',
      'Nội dung chuẩn SEO',
      'Đa định dạng (PDF, Online)',
      'Hỗ trợ chỉnh sửa & cập nhật',
      'Bàn giao file & hướng dẫn sử dụng',
    ],
    suitableFor: 'Doanh nghiệp cần bộ tài liệu giới thiệu công ty thống nhất trên mọi kênh.',
    serviceKey: 'company_profile',
    deliveryBadge: { type: 'ws_support', label: 'WS tư vấn' },
    ctas: [
      { label: 'Xem tài liệu giới thiệu dịch vụ', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/company-profile' },
      { label: 'Gửi yêu cầu dịch vụ', variant: 'yellow', action: 'request_service' },
    ],
  },
];

const servicePackagesEn = [
  {
    id: 'landing', num: '01', title: 'Professional landing page', subtitle: 'Branded recruitment page', variant: 'neutral', readyNow: true,
    features: ['On-brand design', 'Mobile optimized', 'Smart application form', 'JobShare integration', 'Views & application reports'],
    suitableFor: 'Companies needing an employer-branding page optimized for candidate conversion.',
    deliveryBadge: { type: 'self_service', label: 'Self-service' },
    ctas: [
      { label: 'Use a ready-made landing page', tag: 'Free', tagTone: 'free', action: 'landing_free' },
      { label: 'Request a custom landing page', tag: 'Pro', tagTone: 'pro', action: 'landing_pro' },
    ],
  },
  {
    id: 'recruitment_ads', num: '02', title: 'Recruitment advertising', subtitle: 'Multi-channel candidate reach', variant: 'brandLight',
    features: ['FB, IG, LinkedIn, Google ads', 'JD-based targeting', 'Budget & performance optimization', 'Realtime reporting', 'End-to-end launch support'],
    suitableFor: 'Teams that want to expand reach and attract candidates quickly.',
    serviceKey: 'recruitment_ads', deliveryBadge: { type: 'ws_support', label: 'WS advisory' },
    ctas: [
      { label: 'View service overview', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/recruitment-ads' },
      { label: 'Submit service request', variant: 'yellow', action: 'request_service' },
    ],
  },
  {
    id: 'recruitment_event', num: '03', title: 'Seminar & recruitment events', subtitle: 'Online / offline events', variant: 'neutral',
    features: ['Event planning & scripts', 'Banner & material design', 'Registration & check-in', 'Livestream & recording', 'Post-event reporting'],
    suitableFor: 'Companies running seminars, job fairs, or company intro sessions.',
    serviceKey: 'recruitment_event', deliveryBadge: { type: 'ws_support', label: 'WS advisory' },
    ctas: [
      { label: 'View service overview', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/seminar-campaign' },
      { label: 'Submit service request', variant: 'yellow', action: 'request_service' },
    ],
  },
  {
    id: 'company_profile', num: '04', title: 'Company profile design', subtitle: 'On-brand capability deck', variant: 'neutral',
    features: ['Modern, eye-catching design', 'SEO-friendly content', 'PDF & online formats', 'Edit & update support', 'File handoff & usage guide'],
    suitableFor: 'Companies needing unified company materials across channels.',
    serviceKey: 'company_profile', deliveryBadge: { type: 'ws_support', label: 'WS advisory' },
    ctas: [
      { label: 'View service overview', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/company-profile' },
      { label: 'Submit service request', variant: 'yellow', action: 'request_service' },
    ],
  },
];

const servicePackagesJa = [
  {
    id: 'landing', num: '01', title: 'プロフェッショナルLP', subtitle: 'ブランド採用ページ', variant: 'neutral', readyNow: true,
    features: ['企業ブランドに合わせたデザイン', 'モバイル最適化', 'スマート応募フォーム', 'JobShare連携', '閲覧・応募レポート'],
    suitableFor: 'エンプロイヤーブランディングと候補者コンバージョンを重視する企業向け。',
    deliveryBadge: { type: 'self_service', label: 'セルフサービス' },
    ctas: [
      { label: '既存LPを作成', tag: 'Free', tagTone: 'free', action: 'landing_free' },
      { label: 'カスタムLPを依頼', tag: 'Pro', tagTone: 'pro', action: 'landing_pro' },
    ],
  },
  {
    id: 'recruitment_ads', num: '02', title: '採用広告', subtitle: 'マルチチャネルで候補者にリーチ', variant: 'brandLight',
    features: ['FB・IG・LinkedIn・Google広告', 'JDに基づくターゲティング', '予算・効果の最適化', 'リアルタイムレポート', 'A-Zサポート'],
    suitableFor: 'リーチを拡大し、候補者を素早く集めたい企業向け。',
    serviceKey: 'recruitment_ads', deliveryBadge: { type: 'ws_support', label: 'WSアドバイザリー' },
    ctas: [
      { label: 'サービス資料を見る', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/recruitment-ads' },
      { label: 'サービスを依頼', variant: 'yellow', action: 'request_service' },
    ],
  },
  {
    id: 'recruitment_event', num: '03', title: 'セミナー・採用イベント', subtitle: 'オンライン / オフライン', variant: 'neutral',
    features: ['企画・台本作成', 'バナー・資料デザイン', '登録・チェックイン管理', 'ライブ配信・録画', 'イベント後レポート'],
    suitableFor: 'セミナー、ジョブフェア、会社説明会を開催する企業向け。',
    serviceKey: 'recruitment_event', deliveryBadge: { type: 'ws_support', label: 'WSアドバイザリー' },
    ctas: [
      { label: 'サービス資料を見る', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/seminar-campaign' },
      { label: 'サービスを依頼', variant: 'yellow', action: 'request_service' },
    ],
  },
  {
    id: 'company_profile', num: '04', title: 'Company Profile制作', subtitle: 'ブランド統一の会社案内', variant: 'neutral',
    features: ['モダンで目を引くデザイン', 'SEO対応コンテンツ', 'PDF・オンライン対応', '修正・更新サポート', '納品ファイル・利用ガイド'],
    suitableFor: '全チャネルで統一した会社紹介資料が必要な企業向け。',
    serviceKey: 'company_profile', deliveryBadge: { type: 'ws_support', label: 'WSアドバイザリー' },
    ctas: [
      { label: 'サービス資料を見る', variant: 'white', action: 'view_docs', docsPath: '/business/service-requests/company-profile' },
      { label: 'サービスを依頼', variant: 'yellow', action: 'request_service' },
    ],
  },
];

export const brandingI18n = {
  vi: {
    pageTitle: 'Saiyo Branding',
    pageSubtitle: 'Xây dựng thương hiệu tuyển dụng — gói dịch vụ, landing page, thống kê hiệu quả và form ứng tuyển.',
    breadcrumb: {
      home: 'Trang chủ',
      current: 'Saiyo Branding',
    },
    featuresHeading: 'Tính năng nổi bật',
    suitableHeading: 'Phù hợp với',
    readyNowBadge: 'Có thể sử dụng ngay',
    manageLandingPagesCta: 'Quản lý Landing Page đã tạo',
    landingPagesManageTitle: 'Quản lý Landing Page',
    landingPagesManageSubtitle: 'Thống kê hiệu quả, danh sách trang, chỉnh sửa và hoạt động gần đây.',
    useCard: (title) => `Sử dụng ${title}`,
    consultTitle: 'Không chắc gói nào phù hợp?',
    consultBody: 'JobShare tư vấn miễn phí cho doanh nghiệp của bạn.',
    consultCta: 'Nhận tư vấn ngay',
    loading: 'Đang tải...',
    statsSectionTitle: 'Thống kê & landing page',
    statsEmptyTitle: 'Chưa có dữ liệu thống kê',
    statsEmptyBody: 'Xuất bản trang đầu tiên để bắt đầu theo dõi lượt xem, form ứng tuyển và tỷ lệ chuyển đổi.',
    statsEmptyCta: 'Tạo & xuất bản trang đầu tiên',
    statViews: 'Lượt xem',
    statForms: 'Lượt đăng ký form',
    statCandidates: 'Hồ sơ ứng viên',
    statConversion: 'Tỷ lệ chuyển đổi',
    companyPageTitle: 'Trang giới thiệu DN',
    companyPageDesc: 'Template, đa trang, motion, SEO',
    create: 'Tạo',
    allLandingPages: 'Tất cả landing pages',
    createNew: '+ Tạo mới',
    noLandingPages: 'Chưa có landing page. Bấm Tạo để bắt đầu.',
    tableName: 'Tên',
    tableType: 'Loại',
    tableViews: 'Lượt xem',
    tableForms: 'Form',
    tableStatus: 'Trạng thái',
    tableActions: 'Thao tác',
    pageTypeCompany: 'Giới thiệu DN',
    pageTypeRecruitment: 'Tuyển dụng',
    edit: 'Sửa',
    copyLink: 'Copy link',
    view: 'Xem',
    recentActivity: 'Hoạt động gần đây',
    noActivity: 'Chưa có hoạt động',
    landingActivity: {
      createdCompany: (title) => `Đã tạo trang giới thiệu doanh nghiệp "${title}"`,
      createdRecruitment: (title) => `Đã tạo landing page "${title}"`,
      published: (title) => `Landing page "${title}" đã được phát hành`,
      paused: (title) => `Landing page "${title}" đã tạm dừng`,
      closed: (title) => `Landing page "${title}" đã đóng`,
      viewMilestone: (title, views) => `Landing page "${title}" vượt ${views} lượt xem`,
      formSubmitted: (title) => `Có form ứng tuyển mới từ landing page "${title}"`,
    },
    statusLabels: { 0: 'Nháp', 1: 'Đang hoạt động', 2: 'Tạm dừng', 3: 'Đã đóng' },
    statusStyle: {
      0: { color: '#64748b', bg: '#f1f5f9' },
      1: { color: '#10b981', bg: '#d1fae5' },
      2: { color: '#f59e0b', bg: '#fef3c7' },
      3: { color: '#dc2626', bg: '#fee2e2' },
    },
    alerts: {
      copyTitle: 'Đã copy link',
      copyMessage: 'Đã copy link public',
      requestSentTitle: 'Đã gửi yêu cầu',
      requestSentMessage: (msg) => `${msg || 'Đã gửi yêu cầu tới JobShare WS.'}\n\nMở mục Tin nhắn để theo dõi?`,
      openMessages: 'Mở Tin nhắn',
      requestFailedTitle: 'Gửi yêu cầu thất bại',
      requestFailedMessage: 'Không gửi được yêu cầu. Vui lòng thử lại.',
      ok: 'OK',
      cancel: 'Hủy',
    },
    template: {
      pickTitle: 'Chọn template',
      pickSubtitle: 'Xem thumbnail, mở xem trước toàn trang hoặc chọn để vào editor',
      back: 'Quay lại danh sách',
      pickThis: 'Chọn template',
      preview: 'Xem trước',
      pickNow: 'Chọn template',
      fullPreviewHint: 'Xem trước toàn trang',
      noTemplates: 'Chưa có template nào được đăng ký.',
      htmlPages: (n) => `${n} trang HTML gốc`,
      createFailed: 'Tạo thất bại',
      templateMismatch: (expected, actual) => `Lỗi nội bộ: templateKey không khớp (${expected} → ${actual})`,
      serverMismatch: (saved, requested) => `Server lưu template "${saved}" thay vì "${requested}". Hãy restart backend (pnpm dev) rồi thử lại.`,
      close: 'Đóng',
      closeDialog: 'Đóng hộp thoại',
    },
    publishReadiness: {
      title: 'Nội dung chưa hoàn thiện',
      body: 'Landing Page vẫn còn nội dung mẫu/chưa hoàn thiện. Vui lòng kiểm tra lại trước khi xuất bản công khai.',
      backToEdit: 'Quay lại chỉnh sửa',
      publishAnyway: 'Vẫn xuất bản',
      closeDialog: 'Đóng hộp thoại',
      editorBanner: (n) => `${n} mục còn nội dung mẫu hoặc chưa điền — kiểm tra trước khi Publish.`,
      sectionFlag: 'Mẫu',
      issueTypes: {
        lorem: 'Văn bản Lorem ipsum / placeholder',
        sampleCompany: 'Tên mẫu SAMPLE COMPANY',
        sampleJa: 'Văn bản mẫu (サンプル)',
        placeholderJaQuestion: 'Câu hỏi FAQ mẫu',
        placeholderJaAnswer: 'Câu trả lời FAQ mẫu',
        placeholderJaBody: 'Đoạn mô tả mẫu',
        placeholderDate: 'Ngày mẫu 2000/00/00',
        placeholderHeading: 'Tiêu đề mẫu「見出し」',
        demoImage: 'Ảnh demo/template chưa thay',
        emptyField: 'Trường quan trọng còn trống',
        sampleText: 'Nội dung mẫu',
      },
    },
    intake: {
      adsTitle: 'Quảng cáo tuyển dụng',
      adsSubtitle: 'Chọn JD, ngân sách và kênh quảng cáo để WS triển khai chính xác hơn.',
      eventTitle: 'Seminar & event tuyển dụng',
      eventSubtitle: 'Cho WS biết loại sự kiện, thời gian và quy mô trước khi lên kế hoạch.',
      profileTitle: 'Company profile',
      profileSubtitle: 'Chọn định dạng, ngôn ngữ và đính kèm tài liệu nguồn trước khi WS thiết kế.',
      jdRequired: 'JD cần quảng cáo',
      clearJd: 'Bỏ chọn JD',
      searchJd: 'Tìm theo tên hoặc mã JD...',
      budget: 'Ngân sách dự kiến (VNĐ/tháng)',
      budgetPlaceholder: 'VD: 10.000.000 – 20.000.000',
      channels: 'Kênh quảng cáo mong muốn',
      eventType: 'Loại sự kiện',
      eventDate: 'Thời gian dự kiến',
      eventScale: 'Quy mô dự kiến',
      eventNote: 'Ghi chú thêm (tuỳ chọn)',
      eventNotePlaceholder: 'Mục tiêu sự kiện, địa điểm, yêu cầu đặc biệt...',
      profileFormat: 'Định dạng đầu ra',
      profileLanguages: 'Ngôn ngữ',
      profileMaterials: 'Tài liệu / link tham khảo (tuỳ chọn)',
      profileMaterialsPlaceholder: 'Link logo, brochure, website công ty, bản nháp nội dung...',
      profileNote: 'Ghi chú thêm (tuỳ chọn)',
      profileNotePlaceholder: 'Tone giọng, màu thương hiệu, deadline mong muốn...',
      submit: 'Gửi yêu cầu tới WS',
      cancel: 'Hủy',
      untitledJob: 'JD không tên',
      adChannels: [
        { id: 'facebook', label: 'Facebook' },
        { id: 'instagram', label: 'Instagram' },
        { id: 'linkedin', label: 'LinkedIn' },
        { id: 'google', label: 'Google Ads' },
      ],
      eventTypes: [
        { id: 'online', label: 'Online (webinar / livestream)' },
        { id: 'offline', label: 'Offline (job fair / hội thảo)' },
        { id: 'hybrid', label: 'Hybrid (kết hợp)' },
      ],
      eventScales: [
        { id: 'under50', label: 'Dưới 50 người' },
        { id: '50-100', label: '50 – 100 người' },
        { id: '100-300', label: '100 – 300 người' },
        { id: '300plus', label: 'Trên 300 người' },
      ],
      profileFormats: [
        { id: 'pdf', label: 'PDF (in ấn / gửi file)' },
        { id: 'online', label: 'Online (trang web / microsite)' },
        { id: 'both', label: 'Cả PDF & Online' },
      ],
      profileLangs: [
        { id: 'vn', label: 'Tiếng Việt' },
        { id: 'en', label: 'English' },
        { id: 'jp', label: '日本語' },
      ],
    },
    servicePackages: servicePackagesVi,
  },
  en: {
    pageTitle: 'Saiyo Branding',
    pageSubtitle: 'Build your employer brand — service packages, landing pages, performance stats, and application forms.',
    breadcrumb: {
      home: 'Home',
      current: 'Saiyo Branding',
    },
    featuresHeading: 'Key features',
    suitableHeading: 'Best for',
    readyNowBadge: 'Available now',
    manageLandingPagesCta: 'Manage my landing pages',
    landingPagesManageTitle: 'Landing page management',
    landingPagesManageSubtitle: 'Performance stats, page list, edit actions, and recent activity.',
    useCard: (title) => `Use ${title}`,
    consultTitle: 'Not sure which package fits?',
    consultBody: 'JobShare offers free consultation for your company.',
    consultCta: 'Get consultation',
    loading: 'Loading...',
    statsSectionTitle: 'Stats & landing pages',
    statsEmptyTitle: 'No stats yet',
    statsEmptyBody: 'Publish your first page to track views, form submissions, and conversion rate.',
    statsEmptyCta: 'Create & publish first page',
    statViews: 'Views',
    statForms: 'Form submissions',
    statCandidates: 'Candidate profiles',
    statConversion: 'Conversion rate',
    companyPageTitle: 'Company intro page',
    companyPageDesc: 'Templates, multi-page, motion, SEO',
    create: 'Create',
    allLandingPages: 'All landing pages',
    createNew: '+ Create new',
    noLandingPages: 'No landing pages yet. Click Create to get started.',
    tableName: 'Name',
    tableType: 'Type',
    tableViews: 'Views',
    tableForms: 'Forms',
    tableStatus: 'Status',
    tableActions: 'Actions',
    pageTypeCompany: 'Company intro',
    pageTypeRecruitment: 'Recruitment',
    edit: 'Edit',
    copyLink: 'Copy link',
    view: 'View',
    recentActivity: 'Recent activity',
    noActivity: 'No activity yet',
    landingActivity: {
      createdCompany: (title) => `Created company intro page "${title}"`,
      createdRecruitment: (title) => `Created landing page "${title}"`,
      published: (title) => `Landing page "${title}" was published`,
      paused: (title) => `Landing page "${title}" was paused`,
      closed: (title) => `Landing page "${title}" was closed`,
      viewMilestone: (title, views) => `Landing page "${title}" reached ${views} views`,
      formSubmitted: (title) => `New application form from landing page "${title}"`,
    },
    statusLabels: { 0: 'Draft', 1: 'Active', 2: 'Paused', 3: 'Closed' },
    statusStyle: {
      0: { color: '#64748b', bg: '#f1f5f9' },
      1: { color: '#10b981', bg: '#d1fae5' },
      2: { color: '#f59e0b', bg: '#fef3c7' },
      3: { color: '#dc2626', bg: '#fee2e2' },
    },
    alerts: {
      copyTitle: 'Link copied',
      copyMessage: 'Public link copied to clipboard',
      requestSentTitle: 'Request sent',
      requestSentMessage: (msg) => `${msg || 'Your request was sent to JobShare WS.'}\n\nOpen Messages to track progress?`,
      openMessages: 'Open Messages',
      requestFailedTitle: 'Request failed',
      requestFailedMessage: 'Could not send the request. Please try again.',
      ok: 'OK',
      cancel: 'Cancel',
    },
    template: {
      pickTitle: 'Choose template',
      pickSubtitle: 'Browse thumbnails, open full preview, or select to open the editor',
      back: 'Back to list',
      pickThis: 'Select template',
      preview: 'Preview',
      pickNow: 'Select template',
      fullPreviewHint: 'Full page preview',
      noTemplates: 'No templates registered yet.',
      htmlPages: (n) => `${n} original HTML pages`,
      createFailed: 'Creation failed',
      templateMismatch: (expected, actual) => `Internal error: templateKey mismatch (${expected} → ${actual})`,
      serverMismatch: (saved, requested) => `Server saved template "${saved}" instead of "${requested}". Restart backend (pnpm dev) and try again.`,
      close: 'Close',
      closeDialog: 'Close dialog',
    },
    publishReadiness: {
      title: 'Content not ready',
      body: 'This landing page still has sample or incomplete content. Review before publishing publicly.',
      backToEdit: 'Back to editing',
      publishAnyway: 'Publish anyway',
      closeDialog: 'Close dialog',
      editorBanner: (n) => `${n} item(s) still have sample or empty content — review before Publish.`,
      sectionFlag: 'Sample',
      issueTypes: {
        lorem: 'Lorem ipsum / placeholder text',
        sampleCompany: 'Placeholder name SAMPLE COMPANY',
        sampleJa: 'Sample text (サンプル)',
        placeholderJaQuestion: 'Sample FAQ question',
        placeholderJaAnswer: 'Sample FAQ answer',
        placeholderJaBody: 'Sample description block',
        placeholderDate: 'Placeholder date 2000/00/00',
        placeholderHeading: 'Placeholder heading',
        demoImage: 'Demo/template image not replaced',
        emptyField: 'Important field is empty',
        sampleText: 'Sample content',
      },
    },
    intake: {
      adsTitle: 'Recruitment advertising',
      adsSubtitle: 'Select JD, budget, and channels so WS can launch accurately.',
      eventTitle: 'Seminar & recruitment events',
      eventSubtitle: 'Tell WS the event type, timing, and scale before planning.',
      profileTitle: 'Company profile',
      profileSubtitle: 'Choose format, languages, and source materials before WS designs.',
      jdRequired: 'JD to advertise',
      clearJd: 'Clear JD selection',
      searchJd: 'Search by JD name or code...',
      budget: 'Expected budget (VND/month)',
      budgetPlaceholder: 'E.g. 10,000,000 – 20,000,000',
      channels: 'Preferred ad channels',
      eventType: 'Event type',
      eventDate: 'Expected date',
      eventScale: 'Expected scale',
      eventNote: 'Additional notes (optional)',
      eventNotePlaceholder: 'Event goals, venue, special requirements...',
      profileFormat: 'Output format',
      profileLanguages: 'Languages',
      profileMaterials: 'Reference materials / links (optional)',
      profileMaterialsPlaceholder: 'Logo link, brochure, company website, draft content...',
      profileNote: 'Additional notes (optional)',
      profileNotePlaceholder: 'Tone, brand colors, desired deadline...',
      submit: 'Send request to WS',
      cancel: 'Cancel',
      untitledJob: 'Untitled JD',
      adChannels: [
        { id: 'facebook', label: 'Facebook' },
        { id: 'instagram', label: 'Instagram' },
        { id: 'linkedin', label: 'LinkedIn' },
        { id: 'google', label: 'Google Ads' },
      ],
      eventTypes: [
        { id: 'online', label: 'Online (webinar / livestream)' },
        { id: 'offline', label: 'Offline (job fair / seminar)' },
        { id: 'hybrid', label: 'Hybrid' },
      ],
      eventScales: [
        { id: 'under50', label: 'Under 50 people' },
        { id: '50-100', label: '50 – 100 people' },
        { id: '100-300', label: '100 – 300 people' },
        { id: '300plus', label: 'Over 300 people' },
      ],
      profileFormats: [
        { id: 'pdf', label: 'PDF (print / file)' },
        { id: 'online', label: 'Online (website / microsite)' },
        { id: 'both', label: 'Both PDF & Online' },
      ],
      profileLangs: [
        { id: 'vn', label: 'Vietnamese' },
        { id: 'en', label: 'English' },
        { id: 'jp', label: 'Japanese' },
      ],
    },
    servicePackages: servicePackagesEn,
  },
  ja: {
    pageTitle: 'Saiyo Branding',
    pageSubtitle: '採用ブランディング構築 — サービスパッケージ、LP、効果統計、応募フォーム。',
    breadcrumb: {
      home: 'ホーム',
      current: 'Saiyo Branding',
    },
    featuresHeading: '主な機能',
    suitableHeading: 'こんな企業向け',
    readyNowBadge: '今すぐ利用可能',
    manageLandingPagesCta: '作成済みLPを管理',
    landingPagesManageTitle: 'ランディングページ管理',
    landingPagesManageSubtitle: '統計、ページ一覧、編集、最近のアクティビティ。',
    useCard: (title) => `${title}を利用`,
    consultTitle: 'どのプランが合うか迷っていますか？',
    consultBody: 'JobShareが無料でご相談に応じます。',
    consultCta: '相談する',
    loading: '読み込み中...',
    statsSectionTitle: '統計 & ランディングページ',
    statsEmptyTitle: '統計データがありません',
    statsEmptyBody: '最初のページを公開して、閲覧数・フォーム送信・コンバージョン率を追跡しましょう。',
    statsEmptyCta: '最初のページを作成・公開',
    statViews: '閲覧数',
    statForms: 'フォーム送信',
    statCandidates: '候補者プロフィール',
    statConversion: 'コンバージョン率',
    companyPageTitle: '会社紹介ページ',
    companyPageDesc: 'テンプレート、複数ページ、モーション、SEO',
    create: '作成',
    allLandingPages: 'すべてのLP',
    createNew: '+ 新規作成',
    noLandingPages: 'LPがありません。作成をクリックして開始してください。',
    tableName: '名前',
    tableType: '種類',
    tableViews: '閲覧',
    tableForms: 'フォーム',
    tableStatus: 'ステータス',
    tableActions: '操作',
    pageTypeCompany: '会社紹介',
    pageTypeRecruitment: '採用',
    edit: '編集',
    copyLink: 'リンクをコピー',
    view: '表示',
    recentActivity: '最近のアクティビティ',
    noActivity: 'アクティビティがありません',
    landingActivity: {
      createdCompany: (title) => `会社紹介ページ「${title}」を作成しました`,
      createdRecruitment: (title) => `LP「${title}」を作成しました`,
      published: (title) => `LP「${title}」を公開しました`,
      paused: (title) => `LP「${title}」を一時停止しました`,
      closed: (title) => `LP「${title}」をクローズしました`,
      viewMilestone: (title, views) => `LP「${title}」の閲覧数が${views}を突破しました`,
      formSubmitted: (title) => `LP「${title}」から新しい応募フォームがあります`,
    },
    statusLabels: { 0: '下書き', 1: '公開中', 2: '一時停止', 3: 'クローズ' },
    statusStyle: {
      0: { color: '#64748b', bg: '#f1f5f9' },
      1: { color: '#10b981', bg: '#d1fae5' },
      2: { color: '#f59e0b', bg: '#fef3c7' },
      3: { color: '#dc2626', bg: '#fee2e2' },
    },
    alerts: {
      copyTitle: 'リンクをコピーしました',
      copyMessage: '公開リンクをコピーしました',
      requestSentTitle: '依頼を送信しました',
      requestSentMessage: (msg) => `${msg || 'JobShare WSに依頼を送信しました。'}\n\nメッセージで進捗を確認しますか？`,
      openMessages: 'メッセージを開く',
      requestFailedTitle: '送信に失敗しました',
      requestFailedMessage: '依頼を送信できませんでした。もう一度お試しください。',
      ok: 'OK',
      cancel: 'キャンセル',
    },
    template: {
      pickTitle: 'テンプレートを選択',
      pickSubtitle: 'サムネイルを確認し、全体プレビューまたはエディタを開く',
      back: '一覧に戻る',
      pickThis: 'テンプレートを選択',
      preview: 'プレビュー',
      pickNow: 'テンプレートを選択',
      fullPreviewHint: 'ページ全体プレビュー',
      noTemplates: '登録されたテンプレートがありません。',
      htmlPages: (n) => `オリジナルHTML ${n}ページ`,
      createFailed: '作成に失敗しました',
      templateMismatch: (expected, actual) => `内部エラー: templateKey不一致 (${expected} → ${actual})`,
      serverMismatch: (saved, requested) => `サーバーが "${requested}" の代わりに "${saved}" を保存しました。backendを再起動して再試行してください。`,
      close: '閉じる',
      closeDialog: 'ダイアログを閉じる',
    },
    publishReadiness: {
      title: 'コンテンツが未完成です',
      body: 'ランディングページにサンプルまたは未完成の内容が残っています。公開前にご確認ください。',
      backToEdit: '編集に戻る',
      publishAnyway: 'このまま公開',
      closeDialog: 'ダイアログを閉じる',
      editorBanner: (n) => `サンプルまたは未入力が ${n} 件 — Publish前に確認してください。`,
      sectionFlag: 'サンプル',
      issueTypes: {
        lorem: 'Lorem ipsum / プレースホルダー',
        sampleCompany: 'サンプル名 SAMPLE COMPANY',
        sampleJa: 'サンプルテキスト',
        placeholderJaQuestion: 'FAQ質問のサンプル',
        placeholderJaAnswer: 'FAQ回答のサンプル',
        placeholderJaBody: '説明文のサンプル',
        placeholderDate: 'サンプル日付 2000/00/00',
        placeholderHeading: 'サンプル見出し',
        demoImage: 'デモ/template画像のまま',
        emptyField: '必須項目が空',
        sampleText: 'サンプル内容',
      },
    },
    intake: {
      adsTitle: '採用広告',
      adsSubtitle: 'JD、予算、チャネルを選択するとWSが正確に配信できます。',
      eventTitle: 'セミナー・採用イベント',
      eventSubtitle: '企画前にイベント種別、日程、規模をWSにお知らせください。',
      profileTitle: 'Company Profile',
      profileSubtitle: 'WSがデザインする前に形式、言語、参考資料を選択してください。',
      jdRequired: '広告するJD',
      clearJd: 'JD選択を解除',
      searchJd: 'JD名またはコードで検索...',
      budget: '予算目安（VND/月）',
      budgetPlaceholder: '例: 10,000,000 – 20,000,000',
      channels: '希望広告チャネル',
      eventType: 'イベント種別',
      eventDate: '予定日',
      eventScale: '予定規模',
      eventNote: '追加メモ（任意）',
      eventNotePlaceholder: 'イベント目的、会場、特別要件...',
      profileFormat: '出力形式',
      profileLanguages: '言語',
      profileMaterials: '参考資料 / リンク（任意）',
      profileMaterialsPlaceholder: 'ロゴ、パンフレット、会社サイト、下書き...',
      profileNote: '追加メモ（任意）',
      profileNotePlaceholder: 'トーン、ブランドカラー、希望納期...',
      submit: 'WSに依頼を送信',
      cancel: 'キャンセル',
      untitledJob: '名称未設定JD',
      adChannels: [
        { id: 'facebook', label: 'Facebook' },
        { id: 'instagram', label: 'Instagram' },
        { id: 'linkedin', label: 'LinkedIn' },
        { id: 'google', label: 'Google Ads' },
      ],
      eventTypes: [
        { id: 'online', label: 'オンライン（ウェビナー / ライブ配信）' },
        { id: 'offline', label: 'オフライン（ジョブフェア / セミナー）' },
        { id: 'hybrid', label: 'ハイブリッド' },
      ],
      eventScales: [
        { id: 'under50', label: '50人未満' },
        { id: '50-100', label: '50 – 100人' },
        { id: '100-300', label: '100 – 300人' },
        { id: '300plus', label: '300人以上' },
      ],
      profileFormats: [
        { id: 'pdf', label: 'PDF（印刷 / ファイル）' },
        { id: 'online', label: 'オンライン（Web / マイクロサイト）' },
        { id: 'both', label: 'PDF & オンライン両方' },
      ],
      profileLangs: [
        { id: 'vn', label: 'ベトナム語' },
        { id: 'en', label: 'English' },
        { id: 'jp', label: '日本語' },
      ],
    },
    servicePackages: servicePackagesJa,
  },
};

function resolveLang(language) {
  return brandingI18n[language] ? language : 'vi';
}

export function getBrandingCopy(language = getCurrentUiLocale()) {
  return brandingI18n[resolveLang(language)];
}

export function getBrandingServicePackages(language = getCurrentUiLocale()) {
  return getBrandingCopy(language).servicePackages;
}

export function getLandingPageStatusMeta(status, language = getCurrentUiLocale()) {
  const copy = getBrandingCopy(language);
  const num = Number(status);
  return {
    label: copy.statusLabels[num] || copy.statusLabels[0],
    ...(copy.statusStyle[num] || copy.statusStyle[0]),
  };
}

function extractLandingActivityPageTitle(message) {
  if (!message || typeof message !== 'string') return '';
  const quoted = message.match(/"([^"]+)"/);
  if (quoted?.[1]) return quoted[1];
  const jpQuoted = message.match(/「([^」]+)」/);
  if (jpQuoted?.[1]) return jpQuoted[1];
  return message.trim();
}

function extractLandingActivityViewCount(message) {
  if (!message || typeof message !== 'string') return null;
  const match = message.match(/vượt\s+(\d[\d,]*)/i)
    || message.match(/reached\s+(\d[\d,]*)/i)
    || message.match(/閲覧数が(\d[\d,]*)/)
    || message.match(/(\d[\d,]*)\s*(?:lượt xem|views)/i);
  if (!match?.[1]) return null;
  const n = parseInt(String(match[1]).replace(/,/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

/** Localize stored Vietnamese activity log lines using activity_type + parsed title. */
export function localizeLandingPageActivity(activity, language = getCurrentUiLocale()) {
  const copy = getBrandingCopy(language);
  const templates = copy.landingActivity;
  const rawMessage = activity?.message || '';
  const title = extractLandingActivityPageTitle(rawMessage);
  const type = String(activity?.type || '').toLowerCase();

  switch (type) {
    case 'created':
      if (/trang giới thiệu doanh nghiệp|company intro page|会社紹介ページ/i.test(rawMessage)) {
        return templates.createdCompany(title);
      }
      return templates.createdRecruitment(title);
    case 'published':
      return templates.published(title);
    case 'paused':
      return templates.paused(title);
    case 'closed':
      return templates.closed(title);
    case 'view_milestone': {
      const views = extractLandingActivityViewCount(rawMessage) ?? activity?.metadata?.views ?? '—';
      return templates.viewMilestone(title, views);
    }
    case 'form_submitted':
      return templates.formSubmitted(title);
    default:
      return rawMessage;
  }
}

export function formatBrandingDate(value, language = getCurrentUiLocale()) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString(getDateLocale(language));
  } catch {
    return '—';
  }
}

export function formatBrandingJobLabel(job, language = getCurrentUiLocale()) {
  if (!job) return '';
  const code = job.jobCode ? `[${job.jobCode}] ` : '';
  const title = getLocalizedJobTitle(job, language) || getBrandingCopy(language).intake.untitledJob;
  return `${code}${title}`;
}

export function getBrandingPageTypeLabel(page, language = getCurrentUiLocale()) {
  const copy = getBrandingCopy(language);
  if (page?.builderType === 'company') return copy.pageTypeCompany;
  return copy.pageTypeRecruitment;
}
