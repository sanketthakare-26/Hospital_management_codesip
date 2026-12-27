import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

export function Pagination({
  page,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
}) {
  if (totalItems === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line text-xs text-ink-muted">
      <span className="tabular-nums">
        Showing <strong className="font-medium text-ink">{startIndex}</strong>–
        <strong className="font-medium text-ink">{endIndex}</strong> of{' '}
        <strong className="font-medium text-ink">{totalItems}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="xs"
          icon={ChevronLeft}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Prev
        </Button>
        <span className="px-2 text-xs font-medium text-ink-muted tabular-nums">
          Page {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="xs"
          iconRight={ChevronRight}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
