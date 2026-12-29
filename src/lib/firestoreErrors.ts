import { auth } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function extractErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code.length > 0) return code;
  }
  const message = error instanceof Error ? error.message : String(error);
  const match = message.match(/\(([a-z0-9-]+\/[a-z0-9-]+)\)/i);
  return match ? match[1] : '';
}

export function formatFriendlyFirebaseError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const code = extractErrorCode(error).toLowerCase();
  const lower = `${code} ${message}`.toLowerCase();
  const currentHost =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'tên miền hiện tại';

  // Firebase Auth specific errors (especially common on Vercel / custom domains)
  if (lower.includes('auth/unauthorized-domain')) {
    return `Tên miền "${currentHost}" chưa được cấp phép đăng nhập Google. Vui lòng vào Firebase Console → Authentication → Settings → Authorized domains và thêm "${currentHost}".`;
  }
  if (lower.includes('auth/operation-not-allowed')) {
    return 'Phương thức đăng nhập Google chưa được bật trong Firebase Console → Authentication → Sign-in method.';
  }
  if (lower.includes('auth/configuration-not-found')) {
    return 'Dự án Firebase chưa khởi tạo Authentication. Vui lòng vào Firebase Console → Build → Authentication → Get started.';
  }
  if (lower.includes('auth/invalid-api-key') || lower.includes('auth/api-key-not-valid')) {
    return 'Giá trị VITE_FIREBASE_API_KEY không hợp lệ. Vui lòng kiểm tra lại biến môi trường trên Vercel và Redeploy.';
  }
  if (lower.includes('auth/app-not-authorized')) {
    return 'Ứng dụng web chưa được cấp quyền xác thực trong dự án Firebase hiện tại.';
  }
  if (lower.includes('auth/cancelled-popup-request')) {
    return 'Yêu cầu đăng nhập trước đó đang mở hoặc vừa bị hủy. Vui lòng nhấn thử lại.';
  }
  if (lower.includes('auth/popup-closed-by-user')) {
    return 'Cửa sổ đăng nhập đã được đóng trước khi hoàn tất.';
  }
  if (lower.includes('auth/popup-blocked')) {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup cho trang web này.';
  }
  if (lower.includes('auth/user-disabled')) {
    return 'Tài khoản này đã bị vô hiệu hóa trên hệ thống xác thực.';
  }
  if (lower.includes('auth/account-exists-with-different-credential')) {
    return 'Email này đã liên kết với phương thức đăng nhập khác.';
  }
  if (lower.includes('auth/network-request-failed')) {
    return 'Không thể kết nối tới máy chủ xác thực Google. Vui lòng kiểm tra Internet hoặc tắt trình chặn quảng cáo/popup.';
  }
  if (lower.includes('auth/internal-error')) {
    return `Lỗi cấu hình xác thực Google từ Firebase (${currentHost}). Vui lòng kiểm tra Authorized domains và cấu hình OAuth.`;
  }

  // Firestore errors
  if (lower.includes('quota exceeded')) {
    return 'Hệ thống tạm thời chạm hạn mức truy vấn Firestore trong ngày. Vui lòng thử lại sau.';
  }
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Bạn không có quyền thực hiện thao tác này. Vui lòng kiểm tra tài khoản đăng nhập hoặc Firestore Rules.';
  }
  if (lower.includes('not-found') && lower.includes('database')) {
    return 'Không tìm thấy cơ sở dữ liệu Firestore. Vui lòng kiểm tra biến VITE_FIREBASE_FIRESTORE_DATABASE_ID.';
  }
  if (lower.includes('client is offline') || lower.includes('network')) {
    return 'Không có kết nối mạng tới máy chủ cơ sở dữ liệu. Vui lòng kiểm tra Internet.';
  }
  if (lower.includes('failed-precondition') || lower.includes('requires an index')) {
    return 'Cơ sở dữ liệu cần chỉ mục (composite index) cho truy vấn này. Vui lòng kiểm tra tệp firestore.indexes.json.';
  }

  if (code) {
    return `Không thể hoàn tất kết nối (${code}). Vui lòng kiểm tra lại cấu hình Firebase hoặc thử lại.`;
  }
  return 'Đã xảy ra lỗi khi kết nối dữ liệu. Vui lòng thử lại.';
}
