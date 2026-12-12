import React from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('TravelLite UI boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#FAF9F4] text-[#18323B] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#18323B]/10 p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-semibold text-[#18323B]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#4A636C]">
              TravelLite hit an unexpected error while rendering this view. Your locally saved trips and notes remain safe.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload TravelLite</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
