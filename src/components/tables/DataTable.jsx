import { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';

export function DataTable({
  columns = [],
  data = [],
  keyField = 'id',
  emptyIcon,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  onRowClick,
  dense = false,
  className = '',
}) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const handleSort = (col) => {
    if (!col.sortable) return;
    setSortConfig((prev) => {
      if (prev.key !== col.key) return { key: col.key, direction: 'asc' };
      if (prev.direction === 'asc') return { key: col.key, direction: 'desc' };
      return { key: null, direction: 'asc' };
    });
  };

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return data;
    const col = columns.find((c) => c.key === sortConfig.key);
    if (!col) return data;

    return [...data].sort((a, b) => {
      const valA = col.sortValue ? col.sortValue(a) : a[col.key];
      const valB = col.sortValue ? col.sortValue(b) : b[col.key];
      if (valA == null && valB == null) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;

      const cmp =
        typeof valA === 'number' && typeof valB === 'number'
          ? valA - valB
          : String(valA).localeCompare(String(valB), undefined, { numeric: true });
      return sortConfig.direction === 'asc' ? cmp : -cmp;
    });
  }, [data, columns, sortConfig]);

  if (!data.length) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const cellPadding = dense ? 'py-2.5 px-3' : 'py-3 px-3';

  return (
    <div className={`overflow-x-auto rounded-lg border border-line bg-surface ${className}`}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-[#F9FAFB] border-b border-line">
            {columns.map((col) => {
              const isSorted = sortConfig.key === col.key;
              const alignClass =
                col.align === 'right'
                  ? 'text-right justify-end'
                  : col.align === 'center'
                    ? 'text-center justify-center'
                    : 'text-left justify-start';

              return (
                <th
                  key={col.key}
                  className={`py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-ink-muted whitespace-nowrap ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  } ${col.headerClassName || ''}`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col)}
                      className={`inline-flex items-center gap-1 hover:text-ink transition-colors ${alignClass}`}
                    >
                      <span>{col.label}</span>
                      {isSorted ? (
                        sortConfig.direction === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 text-teal-600" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-teal-600" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-ink-muted/60" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sortedData.map((row) => (
            <tr
              key={row[keyField]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors duration-100 ${
                onRowClick
                  ? 'hover:bg-[#F9FAFB] cursor-pointer'
                  : 'hover:bg-[#F9FAFB]/70'
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`${cellPadding} text-sm text-ink align-middle ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
