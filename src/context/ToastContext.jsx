import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const TONE_STYLES = {
  success: {
    wrap: 'border-success-border bg-surface text-ink',
    icon: CheckCircle2,
    iconColor: 'text-success',
    bar: 'bg-success',
  },
  warning: {
    wrap: 'border-warning-border bg-surface text-ink',
    icon: AlertTriangle,
    iconColor: 'text-warning',
    bar: 'bg-warning',
  },
  error: {
    wrap: 'border-danger-border bg-surface text-ink',
    icon: AlertCircle,
    iconColor: 'text-danger',
    bar: 'bg-danger',
  },
  info: {
    wrap: 'border-navy-200 bg-surface text-ink',
    icon: Info,
    iconColor: 'text-navy-800',
    bar: 'bg-navy-800',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, tone = 'success', duration = 3500) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div
        className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none print:hidden"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const style = TONE_STYLES[toast.tone] || TONE_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto relative overflow-hidden flex items-start gap-2.5 rounded-lg border px-3.5 py-3 shadow-[var(--shadow-overlay)] ${style.wrap}`}
            >
              <span className={`absolute left-0 top-0 bottom-0 w-1 ${style.bar}`} />
              <Icon className={`h-4 w-4 shrink-0 mt-0.5 ml-1 ${style.iconColor}`} />
              <p className="text-[13px] font-medium text-ink flex-1 leading-snug">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="text-ink-muted hover:text-ink p-0.5 rounded transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
