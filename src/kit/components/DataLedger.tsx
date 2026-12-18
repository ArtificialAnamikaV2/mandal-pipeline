import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { LedgerColumn } from '../types';
import { TactileCheckbox } from './Controls';
import { EmptyState } from './Display';

export interface DataLedgerProps<T> {
  rows: T[];
  rowKey: (row: T) => string;
  columns: LedgerColumn<T>[];
  sort?: { key: string; dir: 1 | -1 };
  onSort?: (key: string) => void;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  onRowClick?: (row: T) => void;
  isRowSelected?: (row: T) => boolean;
  emptyState?: ReactNode;
  bulkActions?: ReactNode;
}

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="checkbox"], [role="switch"]';

export function DataLedger<T>({
  rows,
  rowKey,
  columns,
  sort,
  onSort,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  onRowClick,
  isRowSelected,
  emptyState,
  bulkActions,
}: DataLedgerProps<T>) {
  const selectedSet = new Set(selectedIds);
  const visibleKeys = rows.map(rowKey);
  const selectedInViewCount = visibleKeys.filter((k) => selectedSet.has(k)).length;
  const allSelected = rows.length > 0 && selectedInViewCount === rows.length;
  const someSelected = selectedInViewCount > 0 && !allSelected;

  const handleToggleAll = (nextChecked: boolean) => {
    if (!onSelectionChange) return;
    if (!nextChecked || allSelected) {
      const visibleSet = new Set(visibleKeys);
      onSelectionChange(selectedIds.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set(selectedIds);
      visibleKeys.forEach((k) => merged.add(k));
      onSelectionChange(Array.from(merged));
    }
  };

  const handleToggleRow = (key: string, nextChecked: boolean) => {
    if (!onSelectionChange) return;
    if (nextChecked) {
      if (selectedSet.has(key)) return;
      onSelectionChange([...selectedIds, key]);
    } else {
      onSelectionChange(selectedIds.filter((id) => id !== key));
    }
  };

  const handleRowClick = (row: T, e: MouseEvent<HTMLTableRowElement>) => {
    if (!onRowClick) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest(INTERACTIVE_SELECTOR)) {
      return;
    }
    onRowClick(row);
  };

  const handleRowKeyDown = (row: T, e: KeyboardEvent<HTMLTableRowElement>) => {
    if (!onRowClick) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest(INTERACTIVE_SELECTOR)) {
      return;
    }
    e.preventDefault();
    onRowClick(row);
  };

  if (rows.length === 0) {
    return (
      <div className="sk-ledger-wrap">
        {emptyState ?? <EmptyState title="No records found" />}
      </div>
    );
  }

  return (
    <>
      <div className="sk-ledger-wrap">
        <table className="sk-ledger">
          <thead>
            <tr>
              {selectable && (
                <th className="sk-ledger__check-col">
                  <TactileCheckbox
                    checked={allSelected}
                    mixed={someSelected}
                    onChange={handleToggleAll}
                    label="Select all rows"
                    hideLabel
                  />
                </th>
              )}
              {columns.map((col) => {
                const isSorted = sort?.key === col.key;
                const ariaSort = col.sortable
                  ? isSorted
                    ? sort?.dir === 1
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  : undefined;

                return (
                  <th
                    key={col.key}
                    className={col.align === 'right' ? 'is-right' : undefined}
                    style={col.width !== undefined ? { width: col.width } : undefined}
                    aria-sort={ariaSort}
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        className="sk-ledger__sort-btn"
                        onClick={() => onSort(col.key)}
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sort?.dir === 1 ? (
                            <ArrowUp size={12} aria-hidden="true" />
                          ) : (
                            <ArrowDown size={12} aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown
                            size={12}
                            style={{ opacity: 0.45 }}
                            aria-hidden="true"
                          />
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
          <tbody>
            {rows.map((row, index) => {
              const key = rowKey(row);
              const selected = isRowSelected
                ? isRowSelected(row)
                : selectedSet.has(key);

              return (
                <tr
                  key={key}
                  tabIndex={onRowClick ? 0 : undefined}
                  className={[
                    onRowClick ? 'is-clickable' : '',
                    selected ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={(e) => handleRowClick(row, e)}
                  onKeyDown={onRowClick ? (e) => handleRowKeyDown(row, e) : undefined}
                >
                  {selectable && (
                    <td className="sk-ledger__check-col">
                      <TactileCheckbox
                        checked={selected}
                        onChange={(next) => handleToggleRow(key, next)}
                        label={`Select row ${key}`}
                        hideLabel
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={col.align === 'right' ? 'is-right' : undefined}
                    >
                      {col.render(row, index)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {bulkActions && selectedIds.length > 0 && (
        <div
          className="sk-bulk-bar"
          role="region"
          aria-label="Bulk actions"
        >
          <span className="sk-bulk-bar__count">
            {selectedIds.length} selected
          </span>
          {bulkActions}
        </div>
      )}
    </>
  );
}
