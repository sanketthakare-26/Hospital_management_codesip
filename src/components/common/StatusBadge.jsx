import { STATUS_META } from '../../utils/constants';
import { capitalize } from '../../utils/formatters';
import { Badge } from './Badge';

export function StatusBadge({ status, label, tone, dot = true, className = '' }) {
  const meta = STATUS_META[status] || { label: capitalize(status), tone: 'neutral' };
  const resolvedTone = tone || meta.tone;
  const resolvedLabel = label || meta.label;

  return (
    <Badge tone={resolvedTone} dot={dot} className={className}>
      {resolvedLabel}
    </Badge>
  );
}
