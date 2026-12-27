import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#142C45]/45 print:static print:bg-transparent print:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${sizes[size] || sizes.md} bg-surface rounded-xl shadow-[var(--shadow-overlay)] border border-line flex flex-col max-h-[90vh] print:max-h-none print:shadow-none print:border-0`}
      >
        {(title || onClose) && (
          <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line print:hidden">
            <div className="min-w-0">
              <h2 className="text-base font-medium text-ink leading-snug">{title}</h2>
              {subtitle && (
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{subtitle}</p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-ink-muted hover:bg-[#F4F7FA] hover:text-ink transition-colors"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        <div className="p-5 overflow-y-auto flex-1 print:overflow-visible print:p-0">
          {children}
        </div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-line bg-[#F9FAFB] rounded-b-xl flex flex-wrap items-center justify-end gap-2 print:hidden">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
