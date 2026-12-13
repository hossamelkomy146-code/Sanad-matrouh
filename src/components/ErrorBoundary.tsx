import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { isChunkLoadError } from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** 'fullscreen' wraps the whole app; 'section' isolates sub-pages while keeping header & navigation alive */
  variant?: 'fullscreen' | 'section';
  /** Changing this key (e.g., activePage) automatically clears a caught error */
  resetKey?: string;
  /** Optional handler to return to the store home without reloading the full app */
  onNavigateHome?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, State> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    const message = error?.message || 'حدث خطأ غير متوقع أثناء تشغيل التطبيق.';
    return {
      hasError: true,
      message,
      isChunkError: isChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error) {
    console.error('Sanad App ErrorBoundary caught:', error);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '', isChunkError: false });
    }
  }

  private handleReset = () => {
    if (this.state.isChunkError || this.props.variant !== 'section') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, message: '', isChunkError: false });
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, message: '', isChunkError: false });
    this.props.onNavigateHome?.();
  };

  render() {
    if (this.state.hasError) {
      const isSection = this.props.variant === 'section';
      let friendly =
        'حدث خطأ غير متوقع أثناء عرض هذه الصفحة. يمكنك إعادة المحاولة أو العودة للرئيسية.';
      if (this.state.isChunkError) {
        friendly =
          'يتوفر تحديث جديد للتطبيق أو انقطع الاتصال مؤقتاً أثناء تحميل الصفحة. اضغط تحديث لعرض أحدث نسخة.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'لا تملك صلاحية تنفيذ هذه العملية. تأكد من تسجيل الدخول بحسابك الصحيح.';
      }

      const card = (
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 text-center shadow-sm">
          <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#C86D24]">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#13202C] mb-2">
            {this.state.isChunkError
              ? 'تحديث جديد متاح للصفحة'
              : isSection
                ? 'تعذر تحميل هذا القسم مؤقتاً'
                : 'تنبيه في النظام'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">{friendly}</p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#13202C] text-white text-sm font-semibold rounded-xl hover:bg-[#1E3142] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {this.state.isChunkError || !isSection ? 'تحديث الصفحة' : 'إعادة المحاولة'}
              </span>
            </button>
            {isSection && this.props.onNavigateHome && (
              <button
                type="button"
                onClick={this.handleGoHome}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 text-slate-700 border border-slate-200 text-sm font-semibold rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>
            )}
          </div>
        </div>
      );

      if (isSection) {
        return (
          <div
            dir="rtl"
            className="w-full py-12 px-4 flex items-center justify-center text-[#13202C]"
          >
            {card}
          </div>
        );
      }

      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6 text-[#13202C]"
        >
          {card}
        </div>
      );
    }

    return this.props.children;
  }
}
