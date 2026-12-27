export function Tabs({ tabs = [], activeTab, onChange, className = '' }) {
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-line bg-[#F4F7FA] p-0.5 ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = tab.value === activeTab;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-[13px] font-medium transition-colors ${
              isActive
                ? 'bg-surface text-ink shadow-[var(--shadow-card)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                  isActive
                    ? 'bg-teal-50 text-teal-600'
                    : 'bg-[#E4E9EF]/80 text-ink-muted'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
