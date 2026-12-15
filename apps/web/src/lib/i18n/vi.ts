import type { MessageKey } from './en';

export const vi: Record<MessageKey, string> = {
  // common
  'common.genericError': 'Đã xảy ra lỗi',
  'common.dismiss': 'Bỏ qua',
  'common.close': 'Đóng',
  'common.language': 'Ngôn ngữ',

  // auth
  'login.subtitleLogin': 'Đăng nhập vào không gian làm việc của bạn',
  'login.subtitleRegister': 'Tạo tài khoản của bạn',
  'login.fullName': 'Họ và tên',
  'login.email': 'Email',
  'login.password': 'Mật khẩu',
  'login.passwordHint': 'Ít nhất 8 ký tự',
  'login.submitLogin': 'Đăng nhập',
  'login.submitRegister': 'Tạo tài khoản',
  'login.noAccount': 'Chưa có tài khoản?',
  'login.haveAccount': 'Đã có tài khoản?',
  'login.signUp': 'Đăng ký',
  'login.signIn': 'Đăng nhập',

  // navigation
  'nav.projects': 'Dự án',
  'nav.signOut': 'Đăng xuất',
  'nav.openMenu': 'Mở menu',

  // dashboard
  'projects.title': 'Dự án',
  'projects.subtitle': 'Mỗi dự án gom các tệp và dữ liệu của một không gian làm việc.',
  'projects.cancel': 'Huỷ',
  'projects.new': '+ Dự án mới',
  'projects.createTitle': 'Tạo dự án',
  'projects.name': 'Tên',
  'projects.namePlaceholder': 'ví dụ: Acme Marketing',
  'projects.timezone': 'Múi giờ',
  'projects.create': 'Tạo dự án',
  'projects.empty': 'Chưa có dự án nào. Hãy tạo dự án đầu tiên để bắt đầu.',
  'projects.meta': '{tz} · tạo ngày {date}',
  'projects.loadFailed': 'Không tải được danh sách dự án',
  'projects.createFailed': 'Không tạo được dự án',

  // statuses (media)
  'status.PENDING': 'đang chờ',
  'status.SYNCED': 'sẵn sàng',
  'status.FAILED': 'thất bại',
  'status.PURGED': 'đã xoá',

  // project page
  'project.notFound': 'Không tìm thấy dự án.',
  'project.backToProjects': 'Về danh sách dự án',
  'project.back': '← Dự án',
  'project.subtitle': '{tz}',
  'project.loadFailed': 'Không tải được dự án',

  // media
  'media.title': 'Tệp',
  'media.upload': 'Tải tệp lên',
  'media.uploading': 'Đang tải lên… {pct}%',
  'media.empty': 'Chưa có tệp nào. Hãy tải lên một tệp để bắt đầu.',
  'media.uploadFailed': 'Tải lên thất bại',
  'media.loadFailed': 'Không tải được danh sách tệp',

  // api / network
  'api.unreachable': 'Không kết nối được API. API có đang chạy ở :4000 không?',
  'api.uploadHttp': 'Tải lên thất bại (HTTP {status})',
  'api.uploadNetwork': 'Tải lên thất bại (mạng hoặc CORS của kho lưu trữ).',
};
