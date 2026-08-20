'use client';

import { useMemo, useRef, useState, useCallback } from 'react';
import { ExpenseRow, ExpenseRowData, ROW_HEIGHT } from './ExpenseRow';
import { Money } from './Money';
import { Text } from './Text';

const HEADER_HEIGHT = 40;
const OVERSCAN_PX = 300;

type FlatItem =
  | { kind: 'header'; key: string; label: string; subtotalCents: number; offset: number; height: number }
  | { kind: 'row'; key: string; data: ExpenseRowData; offset: number; height: number };

function monthKey(iso: string | null): string {
  if (!iso) return 'undated';
  return iso.slice(0, 7); // YYYY-MM
}

function monthLabel(key: string): string {
  if (key === 'undated') return 'Undated';
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function buildFlatItems(rows: ExpenseRowData[]): { items: FlatItem[]; totalHeight: number } {
  const groups = new Map<string, ExpenseRowData[]>();
  for (const row of rows) {
    const key = monthKey(row.txnDate);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const items: FlatItem[] = [];
  let offset = 0;
  for (const [key, groupRows] of groups) {
    const subtotalCents = groupRows.reduce((sum, r) => sum + (r.totalCents ?? 0), 0);
    items.push({ kind: 'header', key, label: monthLabel(key), subtotalCents, offset, height: HEADER_HEIGHT });
    offset += HEADER_HEIGHT;
    for (const row of groupRows) {
      items.push({ kind: 'row', key: row.id, data: row, offset, height: ROW_HEIGHT });
      offset += ROW_HEIGHT;
    }
  }
  return { items, totalHeight: offset };
}

/** Binary search: index of the first item whose offset+height > y. */
function findStartIndex(items: FlatItem[], y: number): number {
  let lo = 0;
  let hi = items.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid].offset + items[mid].height <= y) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

type Props = {
  rows: ExpenseRowData[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string, shiftKey: boolean) => void;
  onOpen: (id: string) => void;
  height?: number;
};

/**
 * Real virtualization, hand-rolled (fixed row/header heights make this
 * tractable without pulling in a dependency): only the visible slice ever
 * mounts, so 5,000 rows costs the same as 20 — brief §7's hard 60fps
 * target at that row count. Group headers stay pinned via a single
 * separately-rendered header that swaps content on scroll, not via
 * native `position: sticky` per-header (which breaks once a header
 * scrolls outside the virtualized window).
 */
export function ExpenseTable({ rows, selectedIds, onToggleSelect, onOpen, height = 600 }: Props) {
  const { items, totalHeight } = useMemo(() => buildFlatItems(rows), [rows]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const onScroll = useCallback(() => {
    if (containerRef.current) setScrollTop(containerRef.current.scrollTop);
  }, []);

  const startIndex = findStartIndex(items, Math.max(0, scrollTop - OVERSCAN_PX));
  const endY = scrollTop + height + OVERSCAN_PX;
  let endIndex = startIndex;
  while (endIndex < items.length && items[endIndex].offset < endY) endIndex++;

  const visible = items.slice(startIndex, endIndex);

  // Current pinned header = last header item at or above scrollTop.
  let pinned: Extract<FlatItem, { kind: 'header' }> | null = null;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.offset > scrollTop) break;
    if (it.kind === 'header') pinned = it;
  }

  if (rows.length === 0) {
    return (
      <Text variant="body" color="ink3" style={{ padding: 'var(--s-6)' }}>
        No expenses match these filters.
      </Text>
    );
  }

  return (
    <div
      role="table"
      aria-label="Expenses"
      style={{ position: 'relative', border: '1px solid var(--hairline)', borderRadius: 'var(--radius-card)', overflow: 'hidden' }}
    >
      {pinned && (
        <div className="ts-expense-header" style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 }}>
          <Text variant="caption" color="ink2">
            {pinned.label}
          </Text>
          <Money cents={pinned.subtotalCents} size="sm" color="ink2" />
        </div>
      )}
      <div
        ref={containerRef}
        onScroll={onScroll}
        style={{ height, overflowY: 'auto', position: 'relative', paddingTop: HEADER_HEIGHT }}
      >
        <div style={{ height: totalHeight, position: 'relative' }}>
          {visible.map((item) =>
            item.kind === 'header' ? (
              <div
                key={`h-${item.key}`}
                className="ts-expense-header"
                style={{ position: 'absolute', top: item.offset, left: 0, right: 0 }}
              >
                <Text variant="caption" color="ink2">
                  {item.label}
                </Text>
                <Money cents={item.subtotalCents} size="sm" color="ink2" />
              </div>
            ) : (
              <ExpenseRow
                key={item.key}
                row={item.data}
                selected={selectedIds.has(item.data.id)}
                onToggleSelect={onToggleSelect}
                onOpen={onOpen}
                style={{ position: 'absolute', top: item.offset, left: 0, right: 0 }}
              />
            ),
          )}
        </div>
      </div>
    </div>
  );
}
