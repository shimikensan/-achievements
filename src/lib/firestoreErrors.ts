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

export function formatFriendlyFirebaseError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (lower.includes('quota exceeded')) {
    return 'Hệ thống tạm thời chạm hạn mức truy vấn Firestore trong ngày. Vui lòng thử lại sau.';
  }
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Bạn không có quyền thực hiện thao tác này. Vui lòng kiểm tra tài khoản đăng nhập.';
  }
  if (lower.includes('client is offline') || lower.includes('network')) {
    return 'Không có kết nối mạng tới máy chủ cơ sở dữ liệu. Vui lòng kiểm tra Internet.';
  }
  if (lower.includes('popup-closed-by-user')) {
    return 'Cửa sổ đăng nhập đã được đóng trước khi hoàn tất.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập. Vui lòng cho phép popup cho trang web này.';
  }
  if (lower.includes('failed-precondition') || lower.includes('requires an index')) {
    return 'Cơ sở dữ liệu cần chỉ mục (composite index) cho truy vấn này. Vui lòng kiểm tra tệp firestore.indexes.json.';
  }
  return 'Đã xảy ra lỗi khi kết nối dữ liệu. Vui lòng thử lại.';
}
