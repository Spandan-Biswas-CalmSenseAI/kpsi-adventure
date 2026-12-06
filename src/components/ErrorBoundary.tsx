import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('KPSI Adventure ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B111C] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#131C2B] border border-[#F8FAFC]/12 rounded-xl p-8 space-y-5">
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
              Basecamp Connection Interrupted
            </h1>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Something interrupted the session. Your cloud Kuhh Points remain safely stored on the leaderboard.
            </p>
            <div className="text-xs font-mono text-[#EF6461] bg-[#0B111C] border border-[#EF6461]/25 rounded-lg p-3 break-words">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#F5B73B] text-[#0B111C] font-bold text-sm rounded-lg hover:bg-[#FBC95A] transition-colors cursor-pointer"
            >
              Reload KPSI Adventure
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
