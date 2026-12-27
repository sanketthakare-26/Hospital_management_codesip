import { Search, X } from 'lucide-react';

export function SearchField({
  value,
  onChange,
  placeholder = 'Search...',
  shortcut,
  className = '',
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-line bg-surface pl-9 pr-9 py-2 text-sm text-ink placeholder:text-ink-muted/80 hover:border-[#cfd7e2] focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-colors"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-ink-muted hover:text-ink hover:bg-[#F4F7FA] transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : (
        shortcut && (
          <kbd className="hidden sm:inline-flex items-center absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line bg-[#F9FAFB] px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
            {shortcut}
          </kbd>
        )
      )}
    </div>
  );
}
