import { AlertCircle, ArrowLeft, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { EmblemIcon } from '../EmblemLogo';

interface AdminLoginPageProps {
  onBackToPublic: () => void;
}

export function AdminLoginPage({ onBackToPublic }: AdminLoginPageProps) {
  const { firebaseUser, authLoading, authError, signInWithGoogle, signOut, clearAuthError } =
    useAuth();

  return (
    <div className="min-h-screen bg-[#4A090C] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-8 sm:p-10">
        <div className="flex flex-col items-center text-center mb-8">
          <EmblemIcon className="h-14 w-auto mb-4" />
          <h1 className="font-serif text-2xl font-semibold text-[#7A1216]">
            Khu vực quản trị
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Gương sáng Kỹ thuật Bảo vệ
          </p>
        </div>

        {authError && (
          <div className="mb-6 p-4 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-3 text-sm text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
            <div className="flex-1">
              <p className="leading-relaxed">{authError}</p>
              {firebaseUser && (
                <button
                  type="button"
                  onClick={signOut}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-900 underline"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Đăng xuất tài khoản ({firebaseUser.email})
                </button>
              )}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <button
            type="button"
            disabled={authLoading}
            onClick={() => {
              clearAuthError();
              void signInWithGoogle();
            }}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            <Lock className="w-4 h-4 text-[#E5C158]" />
            <span>{authLoading ? 'Đang xác thực...' : 'Đăng nhập bằng tài khoản Google'}</span>
          </button>

          <div className="pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#9A6B16] shrink-0 mt-0.5" />
            <p>
              Hệ thống không cho phép tự đăng ký tài khoản quản trị. Chỉ Quản trị viên gốc hoặc các email đã được ủy quyền trước mới có thể truy cập khu vực nhập liệu và phê duyệt.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToPublic}
          className="w-full mt-6 inline-flex items-center justify-center gap-2 text-sm font-medium text-slate-600 hover:text-[#7A1216] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay về trang vinh danh công khai
        </button>
      </div>
    </div>
  );
}
