/**
 * Từ điển dịch message API: tiếng Việt (nguồn) → en / ja.
 *
 * Thứ tự tra cứu: (1) câu đầy đủ trong EXACT, (2) mẫu câu CRUD trong PATTERNS (ghép với NOUNS),
 * (3) mẫu có phần động trong DYNAMIC. Không khớp → trả nguyên văn tiếng Việt.
 *
 * Thêm câu mới: ưu tiên thêm vào EXACT `[vi, en, ja]`; chạy `node scripts/check-i18n-coverage.js`
 * để liệt kê message tiếng Việt trong src/ chưa có bản dịch.
 */

import { EXTRA_ROWS } from './dictionary.extra.js';
import { OTHER_ROWS } from './dictionary.other.js';

/** Chuẩn hóa khóa tra cứu: bỏ khoảng trắng thừa và dấu chấm cuối câu. */
export function normalizeKey(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.。]+$/, '')
    .toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Danh từ dùng cho các mẫu câu CRUD                                    */
/* ------------------------------------------------------------------ */
// [vi, en, ja]
const NOUN_ROWS = [
  ['admin', 'Admin', '管理者'],
  ['admin giới thiệu', 'Referring admin', '紹介者の管理者'],
  ['adminbackoffice', 'AdminBackOffice', 'AdminBackOffice'],
  ['bài viết', 'Post', '記事'],
  ['bản ghi gán', 'Assignment record', '割り当てレコード'],
  ['campaign', 'Campaign', 'キャンペーン'],
  ['chiến dịch', 'Campaign', 'キャンペーン'],
  ['công ty', 'Company', '会社'],
  ['ctv', 'Collaborator', 'CTV'],
  ['thông tin ctv', 'Collaborator information', 'CTV情報'],
  ['cv', 'CV', 'CV'],
  ['danh mục', 'Category', 'カテゴリ'],
  ['danh mục cha', 'Parent category', '親カテゴリ'],
  ['danh mục công việc', 'Job category', '求人カテゴリ'],
  ['danh mục việc làm', 'Job category', '求人カテゴリ'],
  ['danh sách', 'List', 'リスト'],
  ['doanh nghiệp', 'Business', '企業'],
  ['tài khoản doanh nghiệp', 'Business account', '企業アカウント'],
  ['thông tin doanh nghiệp', 'Business information', '企業情報'],
  ['đơn tiến cử', 'Nomination', '推薦'],
  ['đơn ứng tuyển', 'Application', '応募'],
  ['email', 'Email', 'メール'],
  ['file', 'File', 'ファイル'],
  ['giá trị', 'Value', '値'],
  ['hồ sơ', 'Profile', 'プロフィール'],
  ['hồ sơ ứng viên', 'Candidate profile', '候補者プロフィール'],
  ['job', 'Job', '求人'],
  ['job gợi ý', 'Suggested job', 'おすすめ求人'],
  ['job pick-up', 'Job pick-up', '求人ピックアップ'],
  ['job pickup', 'Job pick-up', '求人ピックアップ'],
  ['lịch hẹn', 'Appointment', '予定'],
  ['lịch sử tìm kiếm', 'Search history', '検索履歴'],
  ['loại setting', 'Setting type', '設定タイプ'],
  ['memo', 'Memo', 'メモ'],
  ['nhóm', 'Group', 'グループ'],
  ['nhóm quyền', 'Permission group', '権限グループ'],
  ['phân công', 'Assignment', '割り当て'],
  ['phiên chat', 'Chat session', 'チャットセッション'],
  ['sự kiện', 'Event', 'イベント'],
  ['tài khoản', 'Account', 'アカウント'],
  ['tài khoản ứng viên', 'Candidate account', '候補者アカウント'],
  ['thông báo', 'Notification', '通知'],
  ['thông tin', 'Information', '情報'],
  ['tiêu chí đã lưu', 'Saved criteria', '保存した条件'],
  ['tin nhắn', 'Message', 'メッセージ'],
  ['trạng thái', 'Status', 'ステータス'],
  ['trạng thái bài viết', 'Post status', '記事のステータス'],
  ['trạng thái chiến dịch', 'Campaign status', 'キャンペーンのステータス'],
  ['trạng thái đơn tiến cử', 'Nomination status', '推薦のステータス'],
  ['trạng thái đơn ứng tuyển', 'Application status', '応募のステータス'],
  ['trạng thái lịch hẹn', 'Appointment status', '予定のステータス'],
  ['trạng thái việc làm', 'Job status', '求人のステータス'],
  ['việc làm', 'Job', '求人'],
  ['yêu cầu', 'Request', 'リクエスト'],
  ['yêu cầu thanh toán', 'Payment request', '支払いリクエスト'],
  ['yêu cầu nạp credit', 'Credit top-up request', 'クレジットチャージのリクエスト'],
  ['chiến dịch', 'Campaign', 'キャンペーン'],
  ['công việc', 'Job', '求人'],
  ['tên danh sách', 'List name', 'リスト名'],
  ['tên công ty', 'Company name', '会社名'],
  ['tên tiêu chí', 'Criteria name', '条件名'],
  ['tên loại setting', 'Setting type name', '設定タイプ名'],
  ['mật khẩu', 'Password', 'パスワード'],
  ['mật khẩu mới', 'New password', '新しいパスワード'],
  ['lý do từ chối', 'Rejection reason', '却下理由'],
  ['nội dung memo', 'Memo content', 'メモの内容'],
  ['email', 'Email', 'メール'],
];

const NOUNS = new Map(NOUN_ROWS.map(([vi, en, ja]) => [normalizeKey(vi), { en, ja }]));

/** Danh từ lạ nhưng chỉ gồm ký tự ASCII (vd: jobId, ids, filters) → giữ nguyên. */
function resolveNoun(raw) {
  const key = normalizeKey(raw);
  const hit = NOUNS.get(key);
  if (hit) return hit;
  if (/^[\x20-\x7E]+$/.test(String(raw).trim())) {
    const s = String(raw).trim();
    return { en: s, ja: s };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Mẫu câu CRUD: regex (trên chuỗi đã chuẩn hóa) + hàm dựng câu         */
/* ------------------------------------------------------------------ */
const lowerFirst = (s) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const PATTERNS = [
  [/^tạo (.+) thành công$/, (n) => ({ en: `${n.en} created successfully`, ja: `${n.ja}を作成しました` })],
  [/^cập nhật (.+) thành công$/, (n) => ({ en: `${n.en} updated successfully`, ja: `${n.ja}を更新しました` })],
  [/^xóa (.+) thành công$/, (n) => ({ en: `${n.en} deleted successfully`, ja: `${n.ja}を削除しました` })],
  [/^duyệt (.+) thành công$/, (n) => ({ en: `${n.en} approved successfully`, ja: `${n.ja}を承認しました` })],
  [/^từ chối (.+) thành công$/, (n) => ({ en: `${n.en} rejected successfully`, ja: `${n.ja}を却下しました` })],
  [/^đã xóa (.+)$/, (n) => ({ en: `${n.en} deleted`, ja: `${n.ja}を削除しました` })],
  [
    /^không tìm thấy (.+) hoặc bạn không có quyền (truy cập|chỉnh sửa|xóa)$/,
    (n, action) => {
      const map = {
        'truy cập': ['access it', 'アクセスする権限がありません'],
        'chỉnh sửa': ['edit it', '編集する権限がありません'],
        xóa: ['delete it', '削除する権限がありません'],
      };
      const [en, ja] = map[action];
      return {
        en: `${n.en} not found or you do not have permission to ${en}`,
        ja: `${n.ja}が見つからないか、${ja}`,
      };
    },
  ],
  [/^không tìm thấy (.+)$/, (n) => ({ en: `${n.en} not found`, ja: `${n.ja}が見つかりません` })],
  [
    /^(.+) không tồn tại hoặc không thuộc về bạn$/,
    (n) => ({ en: `${n.en} does not exist or does not belong to you`, ja: `${n.ja}が存在しないか、あなたのものではありません` }),
  ],
  [/^(.+) không tồn tại$/, (n) => ({ en: `${n.en} does not exist`, ja: `${n.ja}が存在しません` })],
  [/^một số (.+) không tồn tại$/, (n) => ({ en: `Some ${lowerFirst(n.en)} items do not exist`, ja: `一部の${n.ja}が存在しません` })],
  [/^(.+) là bắt buộc$/, (n) => ({ en: `${n.en} is required`, ja: `${n.ja}は必須です` })],
  [/^(.+) đã tồn tại$/, (n) => ({ en: `${n.en} already exists`, ja: `${n.ja}は既に存在します` })],
  [/^(.+) không hợp lệ$/, (n) => ({ en: `${n.en} is invalid`, ja: `${n.ja}が無効です` })],
];

/* ------------------------------------------------------------------ */
/* Câu đầy đủ [vi, en, ja]                                              */
/* ------------------------------------------------------------------ */
const EXACT_ROWS = [
  // --- Quyền truy cập / phân quyền ---
  ['Bạn không có quyền thao tác đơn ứng tuyển này', 'You do not have permission to operate on this application', 'この応募を操作する権限がありません'],
  ['Bạn không có quyền xem đơn ứng tuyển này', 'You do not have permission to view this application', 'この応募を閲覧する権限がありません'],
  ['Bạn không có quyền xem phân công này', 'You do not have permission to view this assignment', 'この割り当てを閲覧する権限がありません'],
  ['Bạn không có quyền xóa đơn này', 'You do not have permission to delete this application', 'この応募を削除する権限がありません'],
  ['Bạn không có quyền gửi tin nhắn cho đơn này', 'You do not have permission to send messages for this application', 'この応募にメッセージを送信する権限がありません'],
  ['Bạn không có quyền gửi tin nhắn cho đơn ứng tuyển này', 'You do not have permission to send messages for this application', 'この応募にメッセージを送信する権限がありません'],
  ['Bạn không có quyền xem tin nhắn của đơn này', 'You do not have permission to view messages of this application', 'この応募のメッセージを閲覧する権限がありません'],
  ['Bạn không có quyền xem tin nhắn của đơn ứng tuyển này', 'You do not have permission to view messages of this application', 'この応募のメッセージを閲覧する権限がありません'],
  ['Bạn chỉ được xem memo của các đơn mình phụ trách', 'You can only view memos of the applications you handle', '担当している応募のメモのみ閲覧できます'],
  ['Bạn không có quyền cập nhật đơn ứng tuyển này. Chỉ có thể cập nhật đơn của CTV được phân công cho bạn.', 'You do not have permission to update this application. You can only update applications of collaborators assigned to you.', 'この応募を更新する権限がありません。担当に割り当てられたCTVの応募のみ更新できます。'],
  ['Bạn không có quyền cập nhật trạng thái đơn ứng tuyển này. Chỉ có thể cập nhật đơn của CTV được phân công cho bạn.', 'You do not have permission to update the status of this application. You can only update applications of collaborators assigned to you.', 'この応募のステータスを更新する権限がありません。担当に割り当てられたCTVの応募のみ更新できます。'],
  ['Chỉ Super Admin mới được cập nhật phân công', 'Only Super Admin can update assignments', '割り当ての更新はスーパー管理者のみ可能です'],
  ['Chỉ Super Admin mới được hủy phân công', 'Only Super Admin can cancel assignments', '割り当ての取り消しはスーパー管理者のみ可能です'],
  ['Chỉ Super Admin mới được phân công hồ sơ', 'Only Super Admin can assign profiles', 'プロフィールの割り当てはスーパー管理者のみ可能です'],
  ['Chỉ Super Admin mới được sửa memo', 'Only Super Admin can edit memos', 'メモの編集はスーパー管理者のみ可能です'],
  ['Chỉ Super Admin mới được tạo memo', 'Only Super Admin can create memos', 'メモの作成はスーパー管理者のみ可能です'],
  ['Chỉ Super Admin mới được xóa memo', 'Only Super Admin can delete memos', 'メモの削除はスーパー管理者のみ可能です'],
  ['Bạn không thể vô hiệu hóa tài khoản của chính mình', 'You cannot deactivate your own account', '自分自身のアカウントを無効化することはできません'],
  ['Bạn không thể xóa tài khoản của chính mình', 'You cannot delete your own account', '自分自身のアカウントを削除することはできません'],
  ['Bạn chưa được gán vào nhóm nào', 'You have not been assigned to any group', 'どのグループにも割り当てられていません'],
  ['Admin không thuộc nhóm này', 'This admin does not belong to this group', 'この管理者はこのグループに所属していません'],
  ['AdminBackOffice không tồn tại hoặc không hợp lệ', 'AdminBackOffice does not exist or is invalid', 'AdminBackOfficeが存在しないか無効です'],
  ['Hồ sơ hoặc Admin không tồn tại', 'Profile or Admin does not exist', 'プロフィールまたは管理者が存在しません'],
  ['Hồ sơ đã được giao cho AdminBackOffice khác', 'This profile has been assigned to another AdminBackOffice', 'このプロフィールは別のAdminBackOfficeに割り当て済みです'],
  ['Hồ sơ đã được giao cho AdminBackOffice này rồi', 'This profile has already been assigned to this AdminBackOffice', 'このプロフィールは既にこのAdminBackOfficeに割り当て済みです'],
  ['Tất cả hồ sơ đã được phân công', 'All profiles have been assigned', 'すべてのプロフィールが割り当て済みです'],
  ['Không tìm thấy tài khoản super_admin để gán hồ sơ', 'No super_admin account found to assign the profile', 'プロフィールを割り当てるsuper_adminアカウントが見つかりません'],

  // --- Đăng nhập / tài khoản / mật khẩu ---
  ['Đăng nhập thành công', 'Logged in successfully', 'ログインしました'],
  ['Đăng xuất thành công', 'Logged out successfully', 'ログアウトしました'],
  ['Email hoặc mật khẩu không đúng', 'Incorrect email or password', 'メールアドレスまたはパスワードが正しくありません'],
  ['Email và mật khẩu là bắt buộc', 'Email and password are required', 'メールアドレスとパスワードは必須です'],
  ['Email đăng nhập và mật khẩu là bắt buộc', 'Login email and password are required', 'ログインメールアドレスとパスワードは必須です'],
  ['Tên, email và mật khẩu là bắt buộc', 'Name, email and password are required', '氏名、メールアドレス、パスワードは必須です'],
  ['Email chưa được xác thực', 'Email has not been verified', 'メールアドレスが未認証です'],
  ['Email đã được xác thực. Bạn có thể đăng nhập.', 'Email verified. You can now log in.', 'メールアドレスが認証されました。ログインできます。'],
  ['Email đã được gửi', 'Email has been sent', 'メールを送信しました'],
  ['Email đã được sử dụng', 'Email is already in use', 'このメールアドレスは既に使用されています'],
  ['Email đăng nhập đã được sử dụng', 'Login email is already in use', 'このログインメールアドレスは既に使用されています'],
  ['Email hoặc mã số thuế đã tồn tại', 'Email or tax code already exists', 'メールアドレスまたは税番号が既に存在します'],
  ['Email xác thực đã được gửi lại.', 'Verification email has been resent.', '認証メールを再送信しました。'],
  ['Email không tồn tại', 'Email does not exist', 'メールアドレスが存在しません'],
  ['Email là bắt buộc', 'Email is required', 'メールアドレスは必須です'],
  ['Vui lòng xác thực email trước khi đăng nhập. Kiểm tra hộp thư hoặc yêu cầu gửi lại email xác thực.', 'Please verify your email before logging in. Check your inbox or request a new verification email.', 'ログインする前にメールアドレスを認証してください。受信トレイを確認するか、認証メールの再送信をリクエストしてください。'],
  ['Link xác thực đã hết hạn', 'The verification link has expired', '認証リンクの有効期限が切れています'],
  ['Link xác thực không hợp lệ hoặc đã được sử dụng', 'The verification link is invalid or has already been used', '認証リンクが無効か、既に使用されています'],
  ['Thiếu token xác thực email', 'Email verification token is missing', 'メール認証トークンがありません'],
  ['Nếu email tồn tại trong hệ thống, email xác thực sẽ được gửi lại.', 'If the email exists in the system, a verification email will be sent again.', 'メールアドレスがシステムに存在する場合、認証メールが再送信されます。'],
  ['Không thể gửi email xác thực. Vui lòng thử lại sau.', 'Unable to send the verification email. Please try again later.', '認証メールを送信できません。後でもう一度お試しください。'],
  ['Liên kết đặt lại mật khẩu đã được gửi đến email của bạn.', 'A password reset link has been sent to your email.', 'パスワード再設定リンクをメールで送信しました。'],
  ['Nếu email tồn tại trong hệ thống, bạn sẽ nhận được email hướng dẫn đặt lại mật khẩu.', 'If the email exists in the system, you will receive instructions to reset your password.', 'メールアドレスがシステムに存在する場合、パスワード再設定の案内メールが届きます。'],
  ['Không thể gửi email đặt lại mật khẩu. Vui lòng thử lại sau hoặc liên hệ hỗ trợ.', 'Unable to send the password reset email. Please try again later or contact support.', 'パスワード再設定メールを送信できません。後でもう一度お試しいただくか、サポートにお問い合わせください。'],
  ['Không thể gửi email đặt lại mật khẩu. Vui lòng thử lại sau.', 'Unable to send the password reset email. Please try again later.', 'パスワード再設定メールを送信できません。後でもう一度お試しください。'],
  ['Đặt lại mật khẩu thành công', 'Password reset successfully', 'パスワードを再設定しました'],
  ['Đặt lại mật khẩu thành công. Bạn có thể đăng nhập với mật khẩu mới.', 'Password reset successfully. You can now log in with your new password.', 'パスワードを再設定しました。新しいパスワードでログインできます。'],
  ['Đổi mật khẩu thành công', 'Password changed successfully', 'パスワードを変更しました'],
  ['Token đã hết hạn. Vui lòng yêu cầu đặt lại mật khẩu mới.', 'The token has expired. Please request a new password reset.', 'トークンの有効期限が切れています。パスワード再設定を再度リクエストしてください。'],
  ['Token không hợp lệ', 'Invalid token', 'トークンが無効です'],
  ['Token không hợp lệ hoặc đã được sử dụng', 'The token is invalid or has already been used', 'トークンが無効か、既に使用されています'],
  ['Mật khẩu hiện tại không đúng', 'Current password is incorrect', '現在のパスワードが正しくありません'],
  ['Mật khẩu hiện tại và mật khẩu mới là bắt buộc', 'Current password and new password are required', '現在のパスワードと新しいパスワードは必須です'],
  ['Mật khẩu mới là bắt buộc', 'New password is required', '新しいパスワードは必須です'],
  ['Mật khẩu mới phải có ít nhất 8 ký tự', 'New password must be at least 8 characters', '新しいパスワードは8文字以上で入力してください'],
  ['Mật khẩu mới phải khác mật khẩu hiện tại', 'New password must be different from the current password', '新しいパスワードは現在のパスワードと異なる必要があります'],
  ['Mật khẩu phải có ít nhất 8 ký tự', 'Password must be at least 8 characters', 'パスワードは8文字以上で入力してください'],
  ['Tài khoản của bạn chưa được duyệt. Vui lòng chờ quản trị viên duyệt tài khoản.', 'Your account has not been approved yet. Please wait for an administrator to approve it.', 'アカウントはまだ承認されていません。管理者の承認をお待ちください。'],
  ['Tài khoản của bạn đã bị vô hiệu hóa', 'Your account has been deactivated', 'アカウントが無効化されています'],
  ['Tài khoản của bạn đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.', 'Your account has been deactivated. Please contact the administrator.', 'アカウントが無効化されています。管理者にお問い合わせください。'],
  ['Tài khoản của bạn đang chờ duyệt. Chúng tôi sẽ gửi email thông báo khi hồ sơ được phê duyệt.', 'Your account is pending approval. We will email you once your profile is approved.', 'アカウントは承認待ちです。プロフィールが承認されたらメールでお知らせします。'],
  ['Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.', 'The account has been deactivated. Please contact the administrator.', 'アカウントが無効化されています。管理者にお問い合わせください。'],
  ['Tài khoản doanh nghiệp đã bị tạm khóa', 'The business account has been suspended', '企業アカウントは一時停止されています'],
  ['Tài khoản doanh nghiệp đã bị tạm khóa. Vui lòng liên hệ quản trị viên.', 'The business account has been suspended. Please contact the administrator.', '企業アカウントは一時停止されています。管理者にお問い合わせください。'],
  ['Tài khoản doanh nghiệp đang chờ duyệt', 'The business account is pending approval', '企業アカウントは承認待ちです'],
  ['Hồ sơ doanh nghiệp đã bị từ chối', 'The business profile has been rejected', '企業プロフィールは却下されました'],
  ['Hồ sơ doanh nghiệp đã bị từ chối. Vui lòng liên hệ JobShare để biết thêm chi tiết.', 'The business profile has been rejected. Please contact JobShare for more details.', '企業プロフィールは却下されました。詳細はJobShareにお問い合わせください。'],
  ['Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản. Hồ sơ sẽ được xem xét trong 1–2 ngày làm việc.', 'Registration successful. Please check your email to verify your account. Your profile will be reviewed within 1–2 business days.', '登録が完了しました。メールを確認してアカウントを認証してください。プロフィールは1〜2営業日以内に審査されます。'],
  ['Đăng ký tài khoản ứng viên thành công', 'Candidate account registered successfully', '候補者アカウントを登録しました'],
  ['Đăng ký sự kiện thành công', 'Registered for the event successfully', 'イベントに登録しました'],
  ['Đã đăng ký sự kiện', 'Already registered for the event', 'イベントには既に登録済みです'],
  ['Vui lòng đồng ý điều khoản sử dụng', 'Please agree to the terms of use', '利用規約に同意してください'],
  ['Vui lòng nhập email, mật khẩu, tên công ty, mã số thuế và thông tin liên hệ', 'Please enter email, password, company name, tax code and contact information', 'メールアドレス、パスワード、会社名、税番号、連絡先情報を入力してください'],
  ['Tên doanh nghiệp, mã số thuế và địa chỉ là bắt buộc', 'Business name, tax code and address are required', '企業名、税番号、住所は必須です'],
  ['Mã số thuế đã được đăng ký', 'This tax code has already been registered', 'この税番号は既に登録されています'],
  ['Thông tin người liên hệ là bắt buộc', 'Contact person information is required', '担当者情報は必須です'],
  ['Tên, mã nhóm và mã giới thiệu là bắt buộc', 'Name, group code and referral code are required', '名前、グループコード、紹介コードは必須です'],
  ['Một hoặc nhiều lĩnh vực kinh doanh không hợp lệ', 'One or more business fields are invalid', '無効な事業分野が含まれています'],
  ['Vui lòng chọn ít nhất một lĩnh vực kinh doanh (job category)', 'Please select at least one business field (job category)', '事業分野（求人カテゴリ）を1つ以上選択してください'],
  ['Phiên chat đã gắn tài khoản khác', 'This chat session is linked to another account', 'このチャットセッションは別のアカウントに紐づいています'],

  // --- Cập nhật / thao tác thành công (không theo mẫu CRUD) ---
  ['Cập nhật thông tin thành công', 'Information updated successfully', '情報を更新しました'],
  ['Cập nhật hồ sơ thành công', 'Profile updated successfully', 'プロフィールを更新しました'],
  ['Cập nhật email thành công', 'Email updated successfully', 'メールを更新しました'],
  ['Cập nhật phân công thành công', 'Assignment updated successfully', '割り当てを更新しました'],
  ['Phân công hồ sơ thành công', 'Profile assigned successfully', 'プロフィールを割り当てました'],
  ['Hủy phân công thành công', 'Assignment cancelled successfully', '割り当てを取り消しました'],
  ['Gán admin vào nhóm thành công', 'Admin added to the group successfully', '管理者をグループに追加しました'],
  ['Gỡ admin khỏi nhóm thành công', 'Admin removed from the group successfully', '管理者をグループから削除しました'],
  ['Duyệt CTV thành công', 'Collaborator approved successfully', 'CTVを承認しました'],
  ['Từ chối CTV thành công', 'Collaborator rejected successfully', 'CTVを却下しました'],
  ['Duyệt yêu cầu thanh toán thành công', 'Payment request approved successfully', '支払いリクエストを承認しました'],
  ['Từ chối yêu cầu thanh toán thành công', 'Payment request rejected successfully', '支払いリクエストを却下しました'],
  ['Đánh dấu đã thanh toán thành công', 'Marked as paid successfully', '支払い済みにしました'],
  ['Đánh dấu đã đọc thành công', 'Marked as read successfully', '既読にしました'],
  ['Đánh dấu tất cả tin nhắn đã đọc thành công', 'All messages marked as read successfully', 'すべてのメッセージを既読にしました'],
  ['Đã đánh dấu đã đọc', 'Marked as read', '既読にしました'],
  ['Đã đánh dấu tất cả thông báo là đã đọc', 'All notifications marked as read', 'すべての通知を既読にしました'],
  ['Đã đánh dấu tất cả tin nhắn là đã đọc', 'All messages marked as read', 'すべてのメッセージを既読にしました'],
  ['Gửi tin nhắn thành công', 'Message sent successfully', 'メッセージを送信しました'],
  ['Đã gửi tin nhắn', 'Message sent', 'メッセージを送信しました'],
  ['Xóa tin nhắn thành công', 'Message deleted successfully', 'メッセージを削除しました'],
  ['Gửi đơn tiến cử thành công', 'Nomination submitted successfully', '推薦を送信しました'],
  ['Đã gửi hồ sơ ứng tuyển thành công', 'Application submitted successfully', '応募を送信しました'],
  ['Upload file thành công', 'File uploaded successfully', 'ファイルをアップロードしました'],
  ['Xóa file thành công', 'File deleted successfully', 'ファイルを削除しました'],
  ['Đã tải ảnh cover', 'Cover image uploaded', 'カバー画像をアップロードしました'],
  ['Đã cập nhật trạng thái', 'Status updated', 'ステータスを更新しました'],
  ['Đã cập nhật giấy phép', 'License updated', 'ライセンスを更新しました'],
  ['Đã xóa giấy phép', 'License deleted', 'ライセンスを削除しました'],
  ['Đã đồng bộ yêu cầu credit vào chat', 'Credit request synced to chat', 'クレジットリクエストをチャットに同期しました'],
  ['Đã đóng landing page', 'Landing page closed', 'ランディングページを終了しました'],
  ['Đã phát hành landing page', 'Landing page published', 'ランディングページを公開しました'],
  ['Đã tạm dừng landing page', 'Landing page paused', 'ランディングページを一時停止しました'],
  ['Đã rollback CV về snapshot đã chọn', 'CV rolled back to the selected snapshot', 'CVを選択したスナップショットに戻しました'],
  ['Đã tạo đơn tiến cử cho hồ sơ này', 'A nomination has been created for this profile', 'このプロフィールの推薦を作成しました'],
  ['Đã tạo yêu cầu thanh toán cho doanh nghiệp', 'A payment request has been created for the business', '企業向けの支払いリクエストを作成しました'],
  ['Đã ghi nhận quan tâm', 'Interest recorded', '関心を記録しました'],
  ['Đã gắn job vào pick-up', 'Job added to the pick-up', '求人をピックアップに追加しました'],
  ['Đã gỡ job khỏi pick-up', 'Job removed from the pick-up', '求人をピックアップから削除しました'],
  ['Đã xóa job pick-up', 'Job pick-up deleted', '求人ピックアップを削除しました'],
  ['Đã xóa job khỏi danh sách', 'Job removed from the list', '求人をリストから削除しました'],
  ['Đã xóa danh sách', 'List deleted', 'リストを削除しました'],
  ['Đã xóa lịch sử tìm kiếm', 'Search history deleted', '検索履歴を削除しました'],
  ['Đã xóa tất cả lịch sử tìm kiếm', 'All search history deleted', 'すべての検索履歴を削除しました'],
  ['Đã lưu lịch sử tìm kiếm', 'Search history saved', '検索履歴を保存しました'],
  ['Đã xóa tiêu chí đã lưu', 'Saved criteria deleted', '保存した条件を削除しました'],
  ['Đã xóa sự kiện', 'Event deleted', 'イベントを削除しました'],
  ['Đã xóa tài khoản doanh nghiệp', 'Business account deleted', '企業アカウントを削除しました'],
  ['Hồ sơ đã được đánh dấu sẵn sàng parse', 'Profile has been marked as ready to parse', 'プロフィールを解析可能にしました'],
  ['Đã gửi thông báo duyệt bổ sung tới admin.', 'The supplementary approval notice has been sent to the admin.', '追加承認の通知を管理者に送信しました。'],
  ['Đã gửi thư thành công.', 'Email sent successfully.', 'メールを送信しました。'],
  ['Đã đăng xuất Outlook.', 'Signed out of Outlook.', 'Outlookからログアウトしました。'],

  // --- Credit / Scout / Sàn CTV / Dịch vụ ---
  ['Đã duyệt yêu cầu nạp credit', 'Credit top-up request approved', 'クレジットチャージのリクエストを承認しました'],
  ['Đã duyệt và cộng credit cho doanh nghiệp', 'Approved and credits added to the business', '承認し、企業にクレジットを付与しました'],
  ['Đã từ chối yêu cầu nạp credit', 'Credit top-up request rejected', 'クレジットチャージのリクエストを却下しました'],
  ['Đã cập nhật yêu cầu nạp credit', 'Credit top-up request updated', 'クレジットチャージのリクエストを更新しました'],
  ['Đã hủy yêu cầu nạp credit', 'Credit top-up request cancelled', 'クレジットチャージのリクエストをキャンセルしました'],
  ['Đã gửi yêu cầu nạp credit. WS sẽ xử lý trong thời gian sớm nhất.', 'Credit top-up request submitted. WS will process it as soon as possible.', 'クレジットチャージのリクエストを送信しました。WSができるだけ早く対応します。'],
  ['Đã gửi xác nhận thanh toán. WS sẽ kiểm tra và hoàn tất giao dịch.', 'Payment confirmation submitted. WS will verify and complete the transaction.', '支払い確認を送信しました。WSが確認して取引を完了します。'],
  ['Đã gửi yêu cầu dịch vụ. WS sẽ liên hệ xác nhận trong thời gian sớm nhất.', 'Service request submitted. WS will contact you to confirm as soon as possible.', 'サービスリクエストを送信しました。WSができるだけ早くご連絡します。'],
  ['Đã gửi yêu cầu duyệt cho WS', 'Approval request sent to WS', 'WSに承認リクエストを送信しました'],
  ['Đã gửi yêu cầu tìm thêm ứng viên tương tự. JobShare WS sẽ trao đổi qua Tin nhắn.', 'Request for more similar candidates submitted. JobShare WS will follow up via Messages.', '類似候補者の追加リクエストを送信しました。JobShare WSがメッセージでご連絡します。'],
  ['Đã gửi yêu cầu tới JobShare WS. Bạn có thể theo dõi trong mục Tin nhắn.', 'Request sent to JobShare WS. You can follow up in Messages.', 'JobShare WSにリクエストを送信しました。メッセージで進捗を確認できます。'],
  ['Đã mở hồ sơ bằng Scout Performance.', 'Profile unlocked with Scout Performance.', 'Scout Performanceでプロフィールを開きました。'],
  ['Đã chấp nhận yêu cầu Scout Performance', 'Scout Performance request accepted', 'Scout Performanceのリクエストを承認しました'],
  ['Đã duyệt yêu cầu Scout Performance', 'Scout Performance request approved', 'Scout Performanceのリクエストを承認しました'],
  ['Đã duyệt và gửi gợi ý Scout Performance cho doanh nghiệp', 'Approved and Scout Performance suggestions sent to the business', '承認し、企業にScout Performanceの提案を送信しました'],
  ['Đã từ chối yêu cầu Scout Performance', 'Scout Performance request rejected', 'Scout Performanceのリクエストを却下しました'],
  ['Đã duyệt và publish job lên Sàn CTV', 'Approved and job published to the CTV marketplace', '承認し、求人をCTVマーケットプレイスに公開しました'],
  ['Đã duyệt và publish lên sàn CTV', 'Approved and published to the CTV marketplace', '承認し、CTVマーケットプレイスに公開しました'],
  ['Đã từ chối listing', 'Listing rejected', 'リスティングを却下しました'],
  ['Đã từ chối yêu cầu đăng Sàn CTV', 'CTV marketplace listing request rejected', 'CTVマーケットプレイスへの掲載リクエストを却下しました'],
  ['Số credit phải lớn hơn 0', 'Credit amount must be greater than 0', 'クレジット数は0より大きい必要があります'],
  ['Số tiền phải lớn hơn 0', 'Amount must be greater than 0', '金額は0より大きい必要があります'],
  ['Loại dịch vụ không hợp lệ', 'Invalid service type', 'サービスの種類が無効です'],
  ['Lý do từ chối là bắt buộc', 'Rejection reason is required', '却下理由は必須です'],
  ['Việc làm này chưa được công bố', 'This job has not been published yet', 'この求人はまだ公開されていません'],
  ['Việc làm không tồn tại hoặc chưa được xuất bản', 'The job does not exist or has not been published', '求人が存在しないか、公開されていません'],
  ['Job gợi ý không tồn tại', 'Suggested job does not exist', 'おすすめ求人が存在しません'],
  ['Job đã có trong danh sách', 'The job is already in the list', 'この求人は既にリストにあります'],
  ['Job không có trong danh sách', 'The job is not in the list', 'この求人はリストにありません'],
  ['Job đã nằm trong pick-up này', 'The job is already in this pick-up', 'この求人は既にこのピックアップに含まれています'],
  ['Tối đa 100 job mỗi lần', 'A maximum of 100 jobs per request', '1回につき最大100件の求人まで'],
  ['Không tìm thấy post hoặc post chưa được publish', 'Post not found or not published yet', '記事が見つからないか、まだ公開されていません'],
  ['Không tìm thấy campaign hoặc campaign đã bị vô hiệu hóa', 'Campaign not found or has been disabled', 'キャンペーンが見つからないか、無効化されています'],

  // --- Đơn ứng tuyển / tiến cử / thanh toán ---
  ['Bạn chưa có hồ sơ để tiến cử', 'You do not have a profile to nominate yet', '推薦するプロフィールがまだありません'],
  ['Bạn đã ứng tuyển công việc này rồi và đơn đang được xử lý. Không thể tạo lại.', 'You have already applied for this job and the application is being processed. It cannot be created again.', 'この求人には既に応募済みで、処理中です。再度作成することはできません。'],
  ['Đã có đơn ứng tuyển tương tự cho hồ sơ và JD này.', 'A similar application already exists for this profile and JD.', 'このプロフィールとJDには同様の応募が既に存在します。'],
  ['Đơn tiến cử cho ứng viên này với công việc này đã tồn tại và đang được xử lý. Không thể tạo lại.', 'A nomination for this candidate and job already exists and is being processed. It cannot be created again.', 'この候補者とこの求人の推薦は既に存在し、処理中です。再度作成することはできません。'],
  ['Hồ sơ chưa đủ điều kiện tiến cử', 'The profile is not eligible for nomination yet', 'このプロフィールはまだ推薦の条件を満たしていません'],
  ['Hồ sơ khởi tạo thất bại vì thông tin đã trùng với hồ sơ hợp lệ khác.', 'Profile creation failed because the information duplicates another valid profile.', '情報が他の有効なプロフィールと重複しているため、プロフィールを作成できませんでした。'],
  ['Email hoặc số điện thoại trùng với hồ sơ hợp lệ khác. Vẫn tiếp tục tạo ?', 'The email or phone number duplicates another valid profile. Continue creating anyway?', 'メールアドレスまたは電話番号が他の有効なプロフィールと重複しています。このまま作成しますか？'],
  ['CV chưa có file gốc để ứng tuyển', 'This CV has no original file to apply with', 'このCVには応募用の元ファイルがありません'],
  ['CV chưa có template để ứng tuyển', 'This CV has no template to apply with', 'このCVには応募用のテンプレートがありません'],
  ['CV không tồn tại hoặc không thuộc về bạn', 'The CV does not exist or does not belong to you', 'CVが存在しないか、あなたのものではありません'],
  ['cvSource không hợp lệ (original|template)', 'Invalid cvSource (original|template)', 'cvSourceが無効です (original|template)'],
  ['Chỉ có thể cập nhật yêu cầu ở trạng thái "Chờ duyệt" hoặc "Đã duyệt"', 'Only requests in the "Pending" or "Approved" status can be updated', '「承認待ち」または「承認済み」のリクエストのみ更新できます'],
  ['Chỉ có thể cập nhật yêu cầu thanh toán đang chờ duyệt', 'Only pending payment requests can be updated', '承認待ちの支払いリクエストのみ更新できます'],
  ['Chỉ có thể đánh dấu đã thanh toán cho yêu cầu đã được duyệt (status = 1)', 'Only approved requests (status = 1) can be marked as paid', '承認済みのリクエスト (status = 1) のみ支払い済みにできます'],
  ['Chỉ có thể duyệt yêu cầu ở trạng thái "Chờ duyệt" (status = 0)', 'Only requests in the "Pending" status (status = 0) can be approved', '「承認待ち」(status = 0) のリクエストのみ承認できます'],
  ['Chỉ có thể từ chối yêu cầu ở trạng thái "Chờ duyệt" (status = 0)', 'Only requests in the "Pending" status (status = 0) can be rejected', '「承認待ち」(status = 0) のリクエストのみ却下できます'],
  ['Chỉ có thể xóa yêu cầu thanh toán đang chờ duyệt', 'Only pending payment requests can be deleted', '承認待ちの支払いリクエストのみ削除できます'],
  ['Chỉ có thể gửi yêu cầu thanh toán sau khi ứng viên đã vào công ty', 'A payment request can only be submitted after the candidate has joined the company', '候補者が入社した後にのみ支払いリクエストを送信できます'],
  ['Đã có yêu cầu thanh toán đang chờ duyệt cho đơn ứng tuyển này', 'A pending payment request already exists for this application', 'この応募には承認待ちの支払いリクエストが既に存在します'],
  ['jobApplicationId và amount là bắt buộc', 'jobApplicationId and amount are required', 'jobApplicationIdとamountは必須です'],
  ['Vui lòng nhập số tiền thanh toán hợp lệ', 'Please enter a valid payment amount', '有効な支払い金額を入力してください'],
  ['Không thể lưu thông tin thanh toán', 'Unable to save payment information', '支払い情報を保存できません'],
  ['Không thể tạo đơn thanh toán: đơn ứng tuyển chưa có CTV. Vui lòng gán CTV trước khi chuyển sang trạng thái Đã thanh toán.', 'Cannot create a payment: the application has no collaborator. Please assign a collaborator before changing the status to Paid.', '支払いを作成できません：応募にCTVが割り当てられていません。「支払い済み」に変更する前にCTVを割り当ててください。'],
  ['Không thể xóa đơn ứng tuyển ở trạng thái này. Vui lòng liên hệ admin.', 'The application cannot be deleted in this status. Please contact the admin.', 'このステータスの応募は削除できません。管理者にお問い合わせください。'],
  ['Hồ sơ chưa gán CTV — không thể gửi yêu cầu bổ sung thông tin', 'The profile has no assigned collaborator — cannot send a request for additional information', 'プロフィールにCTVが割り当てられていないため、追加情報のリクエストを送信できません'],
  ['Chưa có đánh dấu bổ sung từ admin — không thể gửi duyệt.', 'No supplementary marks from the admin yet — cannot submit for approval.', '管理者からの追加マークがまだないため、承認申請を送信できません。'],
  ['Vui lòng đánh dấu ít nhất một vùng cần bổ sung', 'Please mark at least one area that needs to be supplemented', '補足が必要な箇所を1つ以上マークしてください'],
  ['Ứng viên chỉ gửi với senderType 4', 'Candidates can only send with senderType 4', '候補者はsenderType 4でのみ送信できます'],
  ['Loại người gửi không hợp lệ (1: Admin, 2: Collaborator, 3: System)', 'Invalid sender type (1: Admin, 2: Collaborator, 3: System)', '送信者の種類が無効です (1: Admin, 2: Collaborator, 3: System)'],
  ['Loại người gửi không hợp lệ (2: Collaborator, 3: System)', 'Invalid sender type (2: Collaborator, 3: System)', '送信者の種類が無効です (2: Collaborator, 3: System)'],
  ['Chỉ có thể gửi tin nhắn đến Super Admin hoặc Admin Backoffice', 'Messages can only be sent to Super Admin or Admin Backoffice', 'メッセージはスーパー管理者またはAdmin Backofficeにのみ送信できます'],
  ['Nội dung hoặc tệp đính kèm là bắt buộc', 'Content or an attachment is required', '内容または添付ファイルは必須です'],
  ['ID đơn ứng tuyển và nội dung hoặc tệp đính kèm là bắt buộc', 'Application ID and content or an attachment are required', '応募IDと内容または添付ファイルは必須です'],
  ['ID đơn tiến cử và nội dung hoặc tệp đính kèm là bắt buộc', 'Nomination ID and content or an attachment are required', '推薦IDと内容または添付ファイルは必須です'],
  ['ID đơn ứng tuyển, tiêu đề và thời gian bắt đầu là bắt buộc', 'Application ID, title and start time are required', '応募ID、タイトル、開始時刻は必須です'],
  ['Tiêu đề và thời gian bắt đầu là bắt buộc', 'Title and start time are required', 'タイトルと開始時刻は必須です'],
  ['Thời gian kết thúc phải sau thời gian bắt đầu', 'End time must be after start time', '終了時刻は開始時刻より後である必要があります'],
  ['Ngày kết thúc phải sau ngày bắt đầu', 'End date must be after start date', '終了日は開始日より後である必要があります'],
  ['Tên, mô tả, ngày bắt đầu và ngày kết thúc là bắt buộc', 'Name, description, start date and end date are required', '名前、説明、開始日、終了日は必須です'],
  ['Tiêu đề, chủ đề và nội dung email là bắt buộc', 'Email title, subject and content are required', 'メールのタイトル、件名、内容は必須です'],
  ['Không thể chỉnh sửa email đã gửi', 'Sent emails cannot be edited', '送信済みのメールは編集できません'],
  ['Không có người nhận', 'There are no recipients', '受信者がいません'],
  ['Không có email nào để gửi. Vui lòng kiểm tra lại danh sách công ty và email đã chọn.', 'There are no emails to send. Please check the selected companies and emails.', '送信するメールがありません。選択した会社とメールアドレスを確認してください。'],
  ['Không có email nào để gửi. Vui lòng kiểm tra lại danh sách CTV.', 'There are no emails to send. Please check the collaborator list.', '送信するメールがありません。CTVのリストを確認してください。'],
  ['Không có email nào để gửi. Vui lòng kiểm tra lại danh sách nhóm và CTV trong nhóm.', 'There are no emails to send. Please check the groups and the collaborators in them.', '送信するメールがありません。グループとグループ内のCTVを確認してください。'],

  // --- Danh sách / ID / tham số ---
  ['Admin ID là bắt buộc', 'Admin ID is required', '管理者IDは必須です'],
  ['ID admin là bắt buộc', 'Admin ID is required', '管理者IDは必須です'],
  ['Danh sách ID admin là bắt buộc', 'The list of admin IDs is required', '管理者IDのリストは必須です'],
  ['CV Storage ID và Admin ID là bắt buộc', 'CV Storage ID and Admin ID are required', 'CV Storage IDと管理者IDは必須です'],
  ['CV Storage ID và Admin ID phải là số hợp lệ', 'CV Storage ID and Admin ID must be valid numbers', 'CV Storage IDと管理者IDは有効な数値である必要があります'],
  ['Danh sách CV Storage IDs là bắt buộc', 'The list of CV Storage IDs is required', 'CV Storage IDのリストは必須です'],
  ['Danh sách công ty là bắt buộc', 'The list of companies is required', '会社のリストは必須です'],
  ['Danh sách hồ sơ trống', 'The profile list is empty', 'プロフィールのリストが空です'],
  ['ID CTV hoặc danh sách ID CTV là bắt buộc', 'Collaborator ID or a list of collaborator IDs is required', 'CTVIDまたはCTVIDのリストは必須です'],
  ['ID nhóm hoặc danh sách ID nhóm là bắt buộc', 'Group ID or a list of group IDs is required', 'グループIDまたはグループIDのリストは必須です'],
  ['ID đơn ứng tuyển là bắt buộc', 'Application ID is required', '応募IDは必須です'],
  ['ID hồ sơ không hợp lệ', 'Invalid profile ID', 'プロフィールIDが無効です'],
  ['ID việc làm là bắt buộc', 'Job ID is required', '求人IDは必須です'],
  ['ID yêu cầu không hợp lệ', 'Invalid request ID', 'リクエストIDが無効です'],
  ['ID không hợp lệ', 'Invalid ID', 'IDが無効です'],
  ['ids phải là mảng không rỗng', 'ids must be a non-empty array', 'idsは空でない配列である必要があります'],
  ['jobIds (mảng) là bắt buộc', 'jobIds (array) is required', 'jobIds（配列）は必須です'],
  ['Thiếu jobId', 'jobId is missing', 'jobIdがありません'],
  ['Thiếu tham số key', 'The key parameter is missing', 'keyパラメータがありません'],
  ['Thiếu srcDateTime (YYYY-MM-DD_HH-mm-ss)', 'srcDateTime is missing (YYYY-MM-DD_HH-mm-ss)', 'srcDateTime (YYYY-MM-DD_HH-mm-ss) がありません'],
  ['Thiếu file excelFile (.xlsx)', 'excelFile (.xlsx) is missing', 'excelFile (.xlsx) がありません'],
  ['startDate và endDate không hợp lệ', 'startDate and endDate are invalid', 'startDateとendDateが無効です'],
  ['Tên (name) là bắt buộc', 'Name is required', '名前 (name) は必須です'],
  ['Tên và slug là bắt buộc', 'Name and slug are required', '名前とslugは必須です'],
  ['Mã việc làm, danh mục, tiêu đề và slug là bắt buộc', 'Job code, category, title and slug are required', '求人コード、カテゴリ、タイトル、slugは必須です'],
  ['Loại setting và tên giá trị là bắt buộc', 'Setting type and value name are required', '設定タイプと値の名前は必須です'],
  ['Trạng thái là bắt buộc', 'Status is required', 'ステータスは必須です'],
  ['Cần ít nhất một ngôn ngữ cho tiêu đề, nội dung và slug (VI)', 'At least one language is required for title, content and slug (VI)', 'タイトル、内容、slugには少なくとも1つの言語（VI）が必要です'],
  ['Chọn ít nhất một nơi hiển thị bài viết', 'Select at least one place to display the post', '記事の表示場所を1つ以上選択してください'],
  ['Không thể đặt danh mục cha là chính nó', 'A category cannot be its own parent', 'カテゴリを自分自身の親にすることはできません'],
  ['Trường data không phải JSON hợp lệ', 'The data field is not valid JSON', 'dataフィールドが有効なJSONではありません'],
  ['Trường data phải là object JSON hợp lệ', 'The data field must be a valid JSON object', 'dataフィールドは有効なJSONオブジェクトである必要があります'],
  ['Phải có từ khóa hoặc điều kiện lọc', 'A keyword or filter condition is required', 'キーワードまたはフィルター条件が必要です'],
  ['filters (object) là bắt buộc', 'filters (object) is required', 'filters（オブジェクト）は必須です'],
  ['Filters không phải là JSON hợp lệ', 'Filters is not valid JSON', 'filtersが有効なJSONではありません'],
  ['Filters phải là object hoặc JSON string hợp lệ', 'Filters must be an object or a valid JSON string', 'filtersはオブジェクトまたは有効なJSON文字列である必要があります'],
  ['Giá trị kết thúc là bắt buộc cho toán tử "between"', 'An end value is required for the "between" operator', '「between」演算子には終了値が必要です'],
  ['Giá trị so sánh là bắt buộc khi có toán tử so sánh', 'A comparison value is required when a comparison operator is used', '比較演算子を使用する場合は比較値が必要です'],
  ['Tên giá trị đã tồn tại cho loại setting này', 'This value name already exists for this setting type', 'この設定タイプには同じ値の名前が既に存在します'],
  ['Mã công ty đã tồn tại', 'Company code already exists', '会社コードは既に存在します'],
  ['Mã CTV đã tồn tại', 'Collaborator code already exists', 'CTVコードは既に存在します'],
  ['Mã CV đã tồn tại', 'CV code already exists', 'CVコードは既に存在します'],
  ['Mã giới thiệu đã tồn tại', 'Referral code already exists', '紹介コードは既に存在します'],
  ['Mã nhóm đã tồn tại', 'Group code already exists', 'グループコードは既に存在します'],
  ['Mã việc làm đã tồn tại', 'Job code already exists', '求人コードは既に存在します'],
  ['Slug đã tồn tại', 'Slug already exists', 'slugは既に存在します'],
  ['Không thể xóa công ty có việc làm. Vui lòng xóa hoặc chuyển việc làm trước.', 'Cannot delete a company that has jobs. Please delete or move the jobs first.', '求人がある会社は削除できません。先に求人を削除または移動してください。'],
  ['Không thể xóa danh mục có bài viết. Vui lòng xóa hoặc chuyển bài viết trước.', 'Cannot delete a category that has posts. Please delete or move the posts first.', '記事があるカテゴリは削除できません。先に記事を削除または移動してください。'],
  ['Không thể xóa danh mục có danh mục con. Vui lòng xóa hoặc chuyển danh mục con trước.', 'Cannot delete a category that has subcategories. Please delete or move the subcategories first.', 'サブカテゴリがあるカテゴリは削除できません。先にサブカテゴリを削除または移動してください。'],
  ['Không thể xóa danh mục có việc làm. Vui lòng xóa hoặc chuyển việc làm trước.', 'Cannot delete a category that has jobs. Please delete or move the jobs first.', '求人があるカテゴリは削除できません。先に求人を削除または移動してください。'],
  ['Không thể xóa nhóm quyền đang có admin. Vui lòng chuyển admin sang nhóm khác trước.', 'Cannot delete a permission group that has admins. Please move the admins to another group first.', '管理者がいる権限グループは削除できません。先に管理者を別のグループに移動してください。'],
  ['Không thể xóa việc làm có ứng viên đã ứng tuyển. Vui lòng đóng việc làm trước.', 'Cannot delete a job that has applicants. Please close the job first.', '応募者がいる求人は削除できません。先に求人を終了してください。'],
  ['Không có file CV gốc', 'There is no original CV file', '元のCVファイルがありません'],
  ['Không có file CV template', 'There is no CV template file', 'CVテンプレートファイルがありません'],
  ['Không có file để nén', 'There are no files to compress', '圧縮するファイルがありません'],
  ['Template không hợp lệ (Common|IT|Technical)', 'Invalid template (Common|IT|Technical)', 'テンプレートが無効です (Common|IT|Technical)'],
  ['Đường dẫn CV không hợp lệ hoặc không thuộc hồ sơ này', 'The CV path is invalid or does not belong to this profile', 'CVのパスが無効か、このプロフィールのものではありません'],
  ['Snapshot không tồn tại hoặc không thuộc CV này', 'The snapshot does not exist or does not belong to this CV', 'スナップショットが存在しないか、このCVのものではありません'],
  ['year không hợp lệ', 'year is invalid', 'yearが無効です'],
  ['Không tìm thấy tài khoản', 'Account not found', 'アカウントが見つかりません'],

  // --- File / S3 / PDF ---
  ['File không tồn tại', 'File does not exist', 'ファイルが存在しません'],
  ['File không tồn tại trên server', 'File does not exist on the server', 'サーバー上にファイルが存在しません'],
  ['File quá lớn', 'File is too large', 'ファイルが大きすぎます'],
  ['File giấy phép quá lớn (tối đa 10MB)', 'License file is too large (max 10MB)', 'ライセンスファイルが大きすぎます（最大10MB）'],
  ['Vui lòng chọn file ảnh', 'Please select an image file', '画像ファイルを選択してください'],
  ['Vui lòng chọn file để upload', 'Please select a file to upload', 'アップロードするファイルを選択してください'],
  ['Vui lòng chọn file giấy phép', 'Please select a license file', 'ライセンスファイルを選択してください'],
  ['File lưu trên S3. Vui lòng cấu hình AWS S3 (bucket, keyPrefix, credentials) trong .env.', 'The file is stored on S3. Please configure AWS S3 (bucket, keyPrefix, credentials) in .env.', 'ファイルはS3に保存されています。.envにAWS S3（bucket、keyPrefix、credentials）を設定してください。'],
  ['File lưu trên S3. Vui lòng cấu hình AWS S3 trong .env.', 'The file is stored on S3. Please configure AWS S3 in .env.', 'ファイルはS3に保存されています。.envにAWS S3を設定してください。'],
  ['Không đọc được file từ S3.', 'Unable to read the file from S3.', 'S3からファイルを読み込めません。'],
  ['Không phải key S3 hợp lệ', 'Not a valid S3 key', '有効なS3キーではありません'],
  ['S3 chưa cấu hình', 'S3 is not configured', 'S3が設定されていません'],
  ['Không tạo được URL xem', 'Unable to create the view URL', '表示用URLを作成できません'],
  ['Không tạo được JD PDF. Kiểm tra Chromium/Puppeteer.', 'Unable to generate the JD PDF. Check Chromium/Puppeteer.', 'JDのPDFを生成できません。Chromium/Puppeteerを確認してください。'],
  ['Không tạo được PDF (cần Chromium/Chrome trên server).', 'Unable to generate the PDF (Chromium/Chrome is required on the server).', 'PDFを生成できません（サーバーにChromium/Chromeが必要です）。'],
  ['Không tạo được PDF (cần Chromium/Chrome trên server: PUPPETEER_EXECUTABLE_PATH hoặc cài Chrome).', 'Unable to generate the PDF (Chromium/Chrome is required on the server: PUPPETEER_EXECUTABLE_PATH or install Chrome).', 'PDFを生成できません（サーバーにChromium/Chromeが必要です：PUPPETEER_EXECUTABLE_PATHを設定するかChromeをインストールしてください）。'],
  ['Tài liệu PDF chưa được cấu hình trên server. Vui lòng đặt file vào backend/assets/business hoặc BUSINESS_DOCUMENT_PDF_PATH.', 'The PDF document has not been configured on the server. Please place the file in backend/assets/business or set BUSINESS_DOCUMENT_PDF_PATH.', 'PDFドキュメントがサーバーに設定されていません。backend/assets/businessにファイルを置くか、BUSINESS_DOCUMENT_PDF_PATHを設定してください。'],

  // --- Outlook / thông báo ---
  ['Chưa kết nối Outlook', 'Outlook is not connected', 'Outlookに接続されていません'],
  ['Chưa kết nối Outlook. Vui lòng kết nối trước.', 'Outlook is not connected. Please connect first.', 'Outlookに接続されていません。先に接続してください。'],
  ['Tài khoản chưa có quyền đọc thư (Mail.Read). Vui lòng bấm "Kết nối lại" và đồng ý quyền khi Microsoft hỏi.', 'The account does not have mail read permission (Mail.Read). Please click "Reconnect" and grant the permission when Microsoft asks.', 'アカウントにメール読み取り権限 (Mail.Read) がありません。「再接続」をクリックし、Microsoftの確認で権限を許可してください。'],
  ['Token Outlook hết hạn hoặc không hợp lệ. Vui lòng bấm "Kết nối lại" để đăng nhập lại Microsoft.', 'The Outlook token has expired or is invalid. Please click "Reconnect" to sign in to Microsoft again.', 'Outlookのトークンが期限切れか無効です。「再接続」をクリックしてMicrosoftに再ログインしてください。'],
  ['Token Outlook hết hạn. Vui lòng bấm "Kết nối lại" để đăng nhập lại Microsoft.', 'The Outlook token has expired. Please click "Reconnect" to sign in to Microsoft again.', 'Outlookのトークンが期限切れです。「再接続」をクリックしてMicrosoftに再ログインしてください。'],
  ['Chưa hỗ trợ thông báo admin — chạy migration collaborator_notifications (admin_id)', 'Admin notifications are not supported yet — run the collaborator_notifications migration (admin_id)', '管理者通知は未対応です — collaborator_notificationsのマイグレーション (admin_id) を実行してください'],
  ['Chưa hỗ trợ thông báo business — chạy migration business_id', 'Business notifications are not supported yet — run the business_id migration', '企業通知は未対応です — business_idのマイグレーションを実行してください'],
  ['OK (schema chưa có admin_id)', 'OK (schema has no admin_id yet)', 'OK（スキーマにadmin_idがまだありません）'],
  ['OK (schema chưa có business_id)', 'OK (schema has no business_id yet)', 'OK（スキーマにbusiness_idがまだありません）'],
  ['collaboratorId không hợp lệ', 'collaboratorId is invalid', 'collaboratorIdが無効です'],
  ['sessionId không hợp lệ', 'sessionId is invalid', 'sessionIdが無効です'],
  ['sessionToken không hợp lệ', 'sessionToken is invalid', 'sessionTokenが無効です'],
  ['jobId không hợp lệ', 'jobId is invalid', 'jobIdが無効です'],
  ['jobIds không hợp lệ', 'jobIds is invalid', 'jobIdsが無効です'],
  ['jobId là bắt buộc', 'jobId is required', 'jobIdは必須です'],

  // --- Lỗi chung (errorHandler / middleware, đã là tiếng Anh nên bổ sung bản en→vi/ja không cần) ---
  ['Không tìm thấy việc làm', 'Job not found', '求人が見つかりません'],
];

const EXACT = new Map();
for (const [vi, en, ja] of [...EXACT_ROWS, ...EXTRA_ROWS]) {
  EXACT.set(normalizeKey(vi), { en, ja });
}

const OTHER = new Map();
for (const [src, vi, en, ja] of OTHER_ROWS) {
  OTHER.set(normalizeKey(src), { vi, en, ja });
}

/* ------------------------------------------------------------------ */
/* Mẫu có phần động                                                     */
/* ------------------------------------------------------------------ */
const DYNAMIC = [
  [/^lỗi khi gửi email: (.+)$/i, (m) => ({ en: `Failed to send email: ${m[1]}`, ja: `メール送信に失敗しました: ${m[1]}` })],
  [/^tối đa (\d+) (.+) mỗi lần$/i, (m) => ({ en: `A maximum of ${m[1]} items per request`, ja: `1回につき最大${m[1]}件まで` })],
  [/^không thể xóa cv vì đã có (\d+) đơn ứng tuyển liên quan$/i, (m) => ({ en: `Cannot delete the CV because it has ${m[1]} related application(s)`, ja: `関連する応募が${m[1]}件あるため、CVを削除できません` })],
  [/^đã tạo trang giới thiệu doanh nghiệp "(.+)"$/i, (m) => ({ en: `Business introduction page "${m[1]}" created`, ja: `企業紹介ページ「${m[1]}」を作成しました` })],
  [/^đã tạo landing page "(.+)"$/i, (m) => ({ en: `Landing page "${m[1]}" created`, ja: `ランディングページ「${m[1]}」を作成しました` })],
  [/^landing page "(.+)" đã được phát hành$/i, (m) => ({ en: `Landing page "${m[1]}" has been published`, ja: `ランディングページ「${m[1]}」を公開しました` })],
  [/^landing page "(.+)" đã tạm dừng$/i, (m) => ({ en: `Landing page "${m[1]}" has been paused`, ja: `ランディングページ「${m[1]}」を一時停止しました` })],
  [/^landing page "(.+)" đã đóng$/i, (m) => ({ en: `Landing page "${m[1]}" has been closed`, ja: `ランディングページ「${m[1]}」を終了しました` })],
  [/^landing page "(.+)" vượt (\d+) lượt xem$/i, (m) => ({ en: `Landing page "${m[1]}" has exceeded ${m[2]} views`, ja: `ランディングページ「${m[1]}」が${m[2]}回の閲覧を超えました` })],
  [/^có form ứng tuyển mới từ landing page "(.+)"$/i, (m) => ({ en: `New application form received from landing page "${m[1]}"`, ja: `ランディングページ「${m[1]}」から新しい応募フォームが届きました` })],
  [/^trạng thái không hợp lệ \(phải từ 1 đến (\d+)\)$/i, (m) => ({ en: `Invalid status (must be between 1 and ${m[1]})`, ja: `ステータスが無効です（1〜${m[1]}の範囲で指定してください）` })],
  [/^đã xử lý (\d+) dòng: (\d+) tạo mới, (\d+) bỏ qua, (\d+) lỗi tạo bản ghi$/i, (m) => ({ en: `Processed ${m[1]} rows: ${m[2]} created, ${m[3]} skipped, ${m[4]} failed to create`, ja: `${m[1]}行を処理しました：新規作成${m[2]}件、スキップ${m[3]}件、作成エラー${m[4]}件` })],
  [/^email hoặc số điện thoại trùng với hồ sơ hợp lệ khác \(mã: (.+)\)\. vui lòng chỉnh lại\.?$/i, (m) => ({ en: `The email or phone number duplicates another valid profile (code: ${m[1]}). Please correct it.`, ja: `メールアドレスまたは電話番号が他の有効なプロフィール（コード: ${m[1]}）と重複しています。修正してください。` })],
  [/^đã đánh dấu (\d+) cv quá hạn, chuyển (\d+) cv trùng sang hồ sơ mới$/i, (m) => ({ en: `Marked ${m[1]} CV(s) as overdue and moved ${m[2]} duplicate CV(s) to New profiles`, ja: `${m[1]}件のCVを期限切れにし、${m[2]}件の重複CVを新規プロフィールに移動しました` })],
  [/^đã phê duyệt (\d+) ctv(?:\. không tìm thấy: (\d+))?$/i, (m) => ({ en: `Approved ${m[1]} collaborator(s)${m[2] ? `. Not found: ${m[2]}` : ''}`, ja: `${m[1]}名のCTVを承認しました${m[2] ? `。見つからなかった件数: ${m[2]}` : ''}` })],
  [/^(kích hoạt|vô hiệu hóa) (ctv|admin|công ty) thành công$/i, (m) => {
    const on = /^kích/i.test(m[1]);
    const target = { ctv: ['Collaborator', 'CTV'], admin: ['Admin', '管理者'], 'công ty': ['Company', '会社'] }[m[2].toLowerCase()];
    return { en: `${target[0]} ${on ? 'activated' : 'deactivated'} successfully`, ja: `${target[1]}を${on ? '有効化' : '無効化'}しました` };
  }],
  [/^(ghim|bỏ ghim) việc làm thành công$/i, (m) => {
    const on = /^ghim/i.test(m[1]);
    return { en: `Job ${on ? 'pinned' : 'unpinned'} successfully`, ja: `求人のピン留めを${on ? '設定' : '解除'}しました` };
  }],
  [/^(đánh dấu|bỏ đánh dấu) việc làm hot thành công$/i, (m) => {
    const on = /^đánh/i.test(m[1]);
    return { en: `Job ${on ? 'marked' : 'unmarked'} as hot successfully`, ja: `求人のホット設定を${on ? 'オン' : 'オフ'}にしました` };
  }],
  [/^lỗi validation: (.+)$/i, (m) => ({ en: `Validation error: ${m[1]}`, ja: `バリデーションエラー: ${m[1]}` })],
  [/^phân công thành công (\d+) hồ sơ$/i, (m) => ({ en: `Assigned ${m[1]} profile(s) successfully`, ja: `${m[1]}件のプロフィールを割り当てました` })],
  [/^đã xử lý (\d+)\/(\d+) hồ sơ$/i, (m) => ({ en: `Processed ${m[1]}/${m[2]} profiles`, ja: `${m[1]}/${m[2]}件のプロフィールを処理しました` })],
  [/^toán tử so sánh không hợp lệ\. chỉ chấp nhận: (.+)$/i, (m) => ({ en: `Invalid comparison operator. Accepted values: ${m[1]}`, ja: `比較演算子が無効です。使用できる値: ${m[1]}` })],
  [/^cvfield không hợp lệ\. chỉ chấp nhận: (.+)$/i, (m) => ({ en: `Invalid cvField. Accepted values: ${m[1]}`, ja: `cvFieldが無効です。使用できる値: ${m[1]}` })],
  [/^gửi email thành công: (\d+)\/(\d+)$/i, (m) => ({ en: `Emails sent successfully: ${m[1]}/${m[2]}`, ja: `メールを送信しました: ${m[1]}/${m[2]}` })],
  [/^đã gán (\d+) admin vào nhóm thành công$/i, (m) => ({ en: `Added ${m[1]} admin(s) to the group successfully`, ja: `${m[1]}名の管理者をグループに追加しました` })],
];

/**
 * Dịch message theo ngôn ngữ client. Nguồn là tiếng Việt (EXACT/PATTERNS/DYNAMIC) hoặc
 * tiếng Anh/không dấu (OTHER). Trả về nguyên văn nếu chưa có bản dịch.
 * @param {string} message
 * @param {'en'|'ja'|'vi'} lang
 */
export function translateViMessage(message, lang) {
  if (lang !== 'vi' && lang !== 'en' && lang !== 'ja') return message;
  const original = String(message);
  const key = normalizeKey(original);
  if (!key) return message;

  // Câu nguồn tiếng Anh / không dấu (vd. middleware auth): dịch cho cả vi.
  const other = OTHER.get(key);
  if (other) return other[lang] || message;

  // Câu nguồn tiếng Việt: giữ nguyên khi client dùng vi.
  if (lang === 'vi') return message;

  const exact = EXACT.get(key);
  if (exact) return exact[lang];

  for (const [re, build] of PATTERNS) {
    const m = key.match(re);
    if (!m) continue;
    const noun = resolveNoun(m[1]);
    if (!noun) continue;
    const out = build(noun, m[2]);
    if (out && out[lang]) return out[lang];
  }

  for (const [re, build] of DYNAMIC) {
    const m = original.trim().match(re);
    if (m) return build(m)[lang];
  }

  return message;
}

export const __testing = { EXACT, NOUNS, PATTERNS };
