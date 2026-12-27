import { Card } from './Card';

const TONE_MAP = {
  navy: { bg: 'bg-navy-50', text: 'text-navy-900', border: 'border-navy-100' },
  teal: { bg: 'bg-teal-50', text: 'text-teal-600', border: 'border-teal-100' },
  amber: { bg: 'bg-warning-soft', text: 'text-warning', border: 'border-warning-border' },
  green: { bg: 'bg-success-soft', text: 'text-success', border: 'border-success-border' },
  blue: { bg: 'bg-navy-50', text: 'text-navy-800', border: 'border-navy-100' },
  red: { bg: 'bg-danger-soft', text: 'text-danger', border: 'border-danger-border' },
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'navy', onClick }) {
  const palette = TONE_MAP[tone] || TONE_MAP.navy;

  return (
    <Card
      hover={Boolean(onClick)}
      className={onClick ? 'cursor-pointer' : ''}
      padding="p-4 sm:p-5"
    >
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        className="flex items-start justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="text-xs font-medium text-ink-muted">{title}</p>
          <p className="mt-1.5 text-xl font-semibold text-ink tracking-tight tabular-nums truncate">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-ink-muted truncate">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`h-9 w-9 rounded-lg border ${palette.bg} ${palette.text} ${palette.border} flex items-center justify-center shrink-0`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
        )}
      </div>
    </Card>
  );
}
