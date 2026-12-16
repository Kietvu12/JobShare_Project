/**
 * Câu nguồn KHÔNG phải tiếng Việt có dấu (tiếng Anh hoặc tiếng Việt không dấu) — [nguồn, vi, en, ja].
 * Dùng cho middleware auth, errorHandler, public controllers...
 */
export const OTHER_ROWS = [
  // --- Auth middleware ---
  ['No token provided', 'Không có token xác thực', 'No token provided', '認証トークンがありません'],
  ['Authentication required', 'Yêu cầu đăng nhập', 'Authentication required', 'ログインが必要です'],
  ['Authentication required. Please provide a valid token.', 'Yêu cầu đăng nhập. Vui lòng cung cấp token hợp lệ.', 'Authentication required. Please provide a valid token.', 'ログインが必要です。有効なトークンを指定してください。'],
  ['Invalid or expired token', 'Token không hợp lệ hoặc đã hết hạn', 'Invalid or expired token', 'トークンが無効か、有効期限が切れています'],
  ['Invalid token', 'Token không hợp lệ', 'Invalid token', 'トークンが無効です'],
  ['Token expired', 'Token đã hết hạn', 'Token expired', 'トークンの有効期限が切れています'],
  ['jwt expired', 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại', 'Your session has expired. Please log in again', 'ログインセッションの有効期限が切れました。もう一度ログインしてください'],
  ['jwt malformed', 'Token không hợp lệ', 'Invalid token', 'トークンが無効です'],
  ['invalid signature', 'Token không hợp lệ', 'Invalid token', 'トークンが無効です'],
  ['invalid token', 'Token không hợp lệ', 'Invalid token', 'トークンが無効です'],
  ['jwt must be provided', 'Không có token xác thực', 'No token provided', '認証トークンがありません'],
  ['Access denied. Business role required.', 'Truy cập bị từ chối. Cần quyền doanh nghiệp.', 'Access denied. Business role required.', 'アクセスが拒否されました。企業権限が必要です。'],
  ['Access denied. CTV role required.', 'Truy cập bị từ chối. Cần quyền CTV.', 'Access denied. CTV role required.', 'アクセスが拒否されました。CTV権限が必要です。'],
  ['Access denied. Applicant role required.', 'Truy cập bị từ chối. Cần quyền ứng viên.', 'Access denied. Applicant role required.', 'アクセスが拒否されました。候補者権限が必要です。'],
  ['Business account not found', 'Không tìm thấy tài khoản doanh nghiệp', 'Business account not found', '企業アカウントが見つかりません'],
  ['Collaborator not found', 'Không tìm thấy cộng tác viên', 'Collaborator not found', 'CTVが見つかりません'],
  ['Applicant not found', 'Không tìm thấy ứng viên', 'Applicant not found', '候補者が見つかりません'],
  ['Admin not found', 'Không tìm thấy admin', 'Admin not found', '管理者が見つかりません'],
  ['Your account is pending approval', 'Tài khoản của bạn đang chờ duyệt', 'Your account is pending approval', 'アカウントは承認待ちです'],
  ['Your account is inactive', 'Tài khoản của bạn đã bị vô hiệu hóa', 'Your account is inactive', 'アカウントが無効化されています'],
  ['Account is inactive', 'Tài khoản đã bị vô hiệu hóa', 'Account is inactive', 'アカウントが無効化されています'],
  ['You do not have permission to perform this action', 'Bạn không có quyền thực hiện thao tác này', 'You do not have permission to perform this action', 'この操作を実行する権限がありません'],

  // --- errorHandler / route ---
  ['Route not found', 'Không tìm thấy đường dẫn', 'Route not found', 'ルートが見つかりません'],
  ['Validation error', 'Dữ liệu không hợp lệ', 'Validation error', '入力内容が無効です'],
  ['Duplicate entry', 'Dữ liệu đã tồn tại', 'Duplicate entry', 'データが重複しています'],
  ['Invalid reference', 'Tham chiếu không hợp lệ', 'Invalid reference', '参照が無効です'],
  ['Internal server error', 'Lỗi máy chủ nội bộ', 'Internal server error', 'サーバー内部エラーが発生しました'],

  // --- Public controllers (sự kiện / liên hệ / tài liệu) ---
  ['Invalid event id', 'ID sự kiện không hợp lệ', 'Invalid event id', 'イベントIDが無効です'],
  ['Name required', 'Vui lòng nhập tên', 'Name required', '名前を入力してください'],
  ['Invalid email', 'Email không hợp lệ', 'Invalid email', 'メールアドレスが無効です'],
  ['Event not found', 'Không tìm thấy sự kiện', 'Event not found', 'イベントが見つかりません'],
  ['Event has ended', 'Sự kiện đã kết thúc', 'Event has ended', 'イベントは終了しました'],
  ['Already registered', 'Đã đăng ký', 'Already registered', '既に登録済みです'],
  ['Registered', 'Đăng ký thành công', 'Registered', '登録しました'],
  ['Company name is required', 'Vui lòng nhập tên công ty', 'Company name is required', '会社名を入力してください'],
  ['Valid email is required', 'Vui lòng nhập email hợp lệ', 'Valid email is required', '有効なメールアドレスを入力してください'],
  ['Industry / business area is required', 'Vui lòng nhập ngành nghề / lĩnh vực kinh doanh', 'Industry / business area is required', '業種・事業分野を入力してください'],
  ['Message is required', 'Vui lòng nhập nội dung', 'Message is required', 'メッセージを入力してください'],
  ['Document sent', 'Đã gửi tài liệu', 'Document sent', '資料を送信しました'],
  ['Inquiry received', 'Đã nhận yêu cầu liên hệ', 'Inquiry received', 'お問い合わせを受け付けました'],

  // --- Auto parse / email service ---
  ['Auto parse CV started', 'Đã bắt đầu tự động parse CV', 'Auto parse CV started', 'CVの自動解析を開始しました'],
  ['Auto parse CV stopped', 'Đã dừng tự động parse CV', 'Auto parse CV stopped', 'CVの自動解析を停止しました'],
  ['Auto parse already running', 'Tự động parse đang chạy', 'Auto parse already running', '自動解析は既に実行中です'],
  ['Auto parse not running', 'Tự động parse chưa chạy', 'Auto parse not running', '自動解析は実行されていません'],

  // --- Tiếng Việt không dấu ---
  ['Dang ky thanh cong. Vui long kiem tra email de xac thuc tai khoan.', 'Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.', 'Registration successful. Please check your email to verify your account.', '登録が完了しました。メールを確認してアカウントを認証してください。'],
  ['Thieu token xac thuc email', 'Thiếu token xác thực email', 'Email verification token is missing', 'メール認証トークンがありません'],
  ['CV bi trung voi CV da ton tai, khong the dung de tao don tien cu', 'CV bị trùng với CV đã tồn tại, không thể dùng để tạo đơn tiến cử', 'This CV duplicates an existing CV and cannot be used to create a nomination', 'このCVは既存のCVと重複しているため、推薦の作成には使用できません'],
];
