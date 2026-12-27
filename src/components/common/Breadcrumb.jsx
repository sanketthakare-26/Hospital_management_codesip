import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export function Breadcrumb({ items = [], className = '' }) {
  if (!items.length) return null;

  return (
    <nav aria-label="Breadcrumb" className={`flex items-center flex-wrap gap-1.5 text-xs ${className}`}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <div key={item.label || idx} className="inline-flex items-center gap-1.5">
            {idx > 0 && (
              <ChevronRight className="h-3.5 w-3.5 text-ink-muted/60 shrink-0" aria-hidden="true" />
            )}
            {isLast ? (
              <span className="font-medium text-ink" aria-current="page">
                {item.label}
              </span>
            ) : item.to ? (
              <Link
                to={item.to}
                className="text-ink-muted hover:text-navy-900 transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span className="text-ink-muted">{item.label}</span>
            )}
          </div>
        );
      })}
    </nav>
  );
}
