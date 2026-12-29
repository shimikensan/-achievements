import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Đã xảy ra lỗi hiển thị không mong muốn.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Ứng dụng gặp sự cố kết nối hoặc hiển thị dữ liệu. Vui lòng tải lại trang.';
      if (this.state.message.toLowerCase().includes('permission')) {
        friendly = 'Phiên làm việc hiện tại không có quyền truy cập tài nguyên này.';
      }
      return (
        <div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-[#7A1216]/5 flex items-center justify-center text-[#7A1216]">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-xl font-semibold text-[#7A1216] mb-2">
              Không thể hiển thị nội dung
            </h1>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#7A1216] text-white text-sm font-medium rounded-lg hover:bg-[#93171C] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
