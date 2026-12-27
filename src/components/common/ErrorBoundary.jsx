import { Component } from 'react';
import { ShieldCheck, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/login';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-page flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface rounded-[10px] border border-line shadow-[var(--shadow-card)] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-navy-900 flex items-center justify-center">
                <ShieldCheck className="h-5 w-5 text-white" strokeWidth={1.85} />
              </div>
              <div>
                <h1 className="text-base font-medium text-ink">SmartCare</h1>
                <p className="text-xs text-ink-muted">Something went wrong</p>
              </div>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              The view encountered an unexpected error. Reloading usually fixes
              this after an update.
            </p>
            {this.state.error?.message && (
              <pre className="text-[11px] text-danger bg-danger-soft border border-danger-border rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">
                {this.state.error.message}
              </pre>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-navy-800 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reload Page
              </button>
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-[#F9FAFB] transition-colors"
              >
                Go to Login
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
