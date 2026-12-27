export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';

  const variants = {
    primary:
      'bg-navy-900 text-white hover:bg-navy-800 active:bg-navy-950 focus-visible:ring-navy-800',
    secondary:
      'bg-teal-600 text-white hover:bg-teal-700 active:bg-teal-800 focus-visible:ring-teal-600',
    outline:
      'border border-line bg-surface text-ink hover:bg-[#F9FAFB] hover:border-[#cfd7e2] focus-visible:ring-teal-600',
    ghost:
      'text-ink-muted hover:bg-[#EEF2F6] hover:text-ink focus-visible:ring-teal-600',
    soft:
      'bg-navy-50 text-navy-900 hover:bg-navy-100 focus-visible:ring-navy-700',
    softTeal:
      'bg-teal-50 text-teal-600 hover:bg-teal-100 focus-visible:ring-teal-600',
    danger:
      'bg-danger text-white hover:bg-[#bf4545] focus-visible:ring-danger',
    dangerOutline:
      'border border-danger-border bg-surface text-danger hover:bg-danger-soft focus-visible:ring-danger',
  };

  const sizes = {
    xs: 'px-2.5 py-1 text-xs leading-4',
    sm: 'px-3 py-1.5 text-xs sm:text-[13px] leading-5',
    md: 'px-3.5 py-2 text-sm leading-5',
    lg: 'px-4 py-2.5 text-sm leading-5',
    icon: 'p-2 text-sm',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
      ) : (
        Icon && <Icon className="h-4 w-4 shrink-0" />
      )}
      {children}
      {!loading && IconRight && <IconRight className="h-4 w-4 shrink-0" />}
    </button>
  );
}
