import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function Dropdown({
  trigger,
  label = 'Actions',
  items = [],
  align = 'right',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      {trigger ? (
        <div
          onClick={() => setOpen((o) => !o)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen((o) => !o);
            }
          }}
        >
          {trigger}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-[#F9FAFB] hover:border-[#cfd7e2] transition-colors"
        >
          <span>{label}</span>
          <ChevronDown
            className={`h-4 w-4 text-ink-muted transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>
      )}

      {open && (
        <div
          role="menu"
          className={`absolute z-40 mt-1.5 min-w-[180px] rounded-lg border border-line bg-surface py-1 shadow-[var(--shadow-overlay)] ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {items.map((item, idx) => {
            if (item.divider) {
              return <div key={`div_${idx}`} className="my-1 border-t border-line" />;
            }
            const Icon = item.icon;
            return (
              <button
                key={item.label || idx}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                  item.danger
                    ? 'text-danger hover:bg-danger-soft'
                    : 'text-ink hover:bg-[#F4F7FA]'
                }`}
              >
                {Icon && (
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      item.danger ? 'text-danger' : 'text-ink-muted'
                    }`}
                  />
                )}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
