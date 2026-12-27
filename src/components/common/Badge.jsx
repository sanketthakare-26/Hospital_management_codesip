const TONE_CLASSES = {
  neutral: 'bg-[#F4F7FA] text-ink-muted border-line',
  slate: 'bg-[#F4F7FA] text-ink-muted border-line',
  navy: 'bg-navy-50 text-navy-900 border-navy-200',
  blue: 'bg-navy-50 text-navy-800 border-navy-200',
  teal: 'bg-teal-50 text-teal-600 border-teal-100',
  green: 'bg-success-soft text-success border-success-border',
  success: 'bg-success-soft text-success border-success-border',
  amber: 'bg-warning-soft text-warning border-warning-border',
  warning: 'bg-warning-soft text-warning border-warning-border',
  red: 'bg-danger-soft text-danger border-danger-border',
  danger: 'bg-danger-soft text-danger border-danger-border',
};

const DOT_CLASSES = {
  neutral: 'bg-ink-muted',
  slate: 'bg-ink-muted',
  navy: 'bg-navy-900',
  blue: 'bg-navy-800',
  teal: 'bg-teal-600',
  green: 'bg-success',
  success: 'bg-success',
  amber: 'bg-warning',
  warning: 'bg-warning',
  red: 'bg-danger',
  danger: 'bg-danger',
};

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  size = 'sm',
  className = '',
}) {
  const sizes = {
    xs: 'px-2 py-0.5 text-[11px]',
    sm: 'px-2.5 py-0.5 text-xs',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium leading-4 whitespace-nowrap ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      } ${sizes[size] || sizes.sm} ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
            DOT_CLASSES[tone] || DOT_CLASSES.neutral
          }`}
        />
      )}
      {children}
    </span>
  );
}
