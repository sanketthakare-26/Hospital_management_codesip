export function Card({ children, className = '', padding = 'p-5', hover = false }) {
  return (
    <div
      className={`bg-surface rounded-[10px] border border-line shadow-[var(--shadow-card)] ${
        hover ? 'transition-shadow duration-150 hover:shadow-[var(--shadow-card-hover)]' : ''
      } ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 mb-4 ${className}`}>
      <div className="min-w-0">
        <h3 className="text-[15px] font-medium text-ink leading-snug">{title}</h3>
        {subtitle && (
          <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}
