export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center py-10 px-6 ${className}`}>
      {Icon && (
        <div className="h-10 w-10 rounded-lg border border-line bg-[#F4F7FA] text-ink-muted flex items-center justify-center mb-3">
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </div>
      )}
      <h4 className="text-sm font-medium text-ink">{title}</h4>
      {description && (
        <p className="text-xs text-ink-muted mt-1 max-w-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
