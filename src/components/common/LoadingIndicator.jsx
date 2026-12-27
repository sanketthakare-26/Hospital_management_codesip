import { Loader2 } from 'lucide-react';

export function LoadingIndicator({
  label = 'Loading...',
  size = 'md',
  variant = 'inline',
  className = '',
}) {
  const sizes = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-7 w-7',
  };

  if (variant === 'panel') {
    return (
      <div
        role="status"
        className={`flex flex-col items-center justify-center py-12 px-6 text-center ${className}`}
      >
        <Loader2 className={`${sizes[size] || sizes.lg} text-teal-600 animate-spin`} />
        {label && <p className="mt-3 text-sm text-ink-muted">{label}</p>}
      </div>
    );
  }

  if (variant === 'skeleton') {
    return (
      <div role="status" aria-label={label} className={`space-y-3 ${className}`}>
        <div className="h-4 w-1/3 rounded bg-[#E9EEF3] animate-pulse" />
        <div className="h-3 w-full rounded bg-[#EFF3F7] animate-pulse" />
        <div className="h-3 w-5/6 rounded bg-[#EFF3F7] animate-pulse" />
      </div>
    );
  }

  return (
    <span role="status" className={`inline-flex items-center gap-2 text-sm text-ink-muted ${className}`}>
      <Loader2 className={`${sizes[size] || sizes.sm} text-teal-600 animate-spin`} />
      {label && <span>{label}</span>}
    </span>
  );
}
