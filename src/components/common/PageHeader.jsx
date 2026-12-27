import { Breadcrumb } from './Breadcrumb';

export function PageHeader({ title, subtitle, breadcrumbs, actions, className = '' }) {
  return (
    <div className={`mb-5 pb-4 border-b border-line ${className}`}>
      {breadcrumbs?.length > 0 && (
        <Breadcrumb items={breadcrumbs} className="mb-2" />
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-[22px] font-medium text-ink tracking-tight leading-snug">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[13px] text-ink-muted mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}
