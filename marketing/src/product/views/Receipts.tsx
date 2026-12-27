'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';
import { SegmentedControl } from '../../design/SegmentedControl';
import { useLedger } from '../../lib/demo/store.ts';
import { CATEGORIES } from '../../lib/ledger/categories.ts';
import { formatCents } from '../../lib/ledger/money.ts';
import {
  availableYears,
  filterReceipts,
  formatDate,
  groupByMonth,
  type ReceiptFilter,
} from '../../lib/ledger/summary.ts';
import type { ReceiptStatus } from '../../lib/ledger/types.ts';
import { CategoryLabel, Kbd, LinkButton, LoadingBlock, PageHead, StatusBadge } from '../bits';
import { PlusIcon, SearchIcon } from '../icons';
import { receiptHref } from '../links';
import styles from './Receipts.module.css';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'needs_review', label: 'To review' },
  { value: 'reviewed', label: 'Reviewed' },
];

/** Filters live in the URL so a filtered list can be linked, refreshed and gone back to. */
function useFilter(): [ReceiptFilter, (patch: Partial<ReceiptFilter>) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const filter: ReceiptFilter = {
    query: params.get('q') ?? '',
    categoryId: params.get('category') ?? 'all',
    status: (['needs_review', 'reviewed'].includes(params.get('status') ?? '') ? params.get('status') : 'all') as
      | 'all'
      | ReceiptStatus,
    year: /^\d{4}$/.test(params.get('year') ?? '') ? Number(params.get('year')) : 'all',
  };

  const set = (patch: Partial<ReceiptFilter>) => {
    const next = { ...filter, ...patch };
    const p = new URLSearchParams();
    if (next.query) p.set('q', next.query);
    if (next.categoryId !== 'all') p.set('category', next.categoryId);
    if (next.status !== 'all') p.set('status', next.status);
    if (next.year !== 'all') p.set('year', String(next.year));
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return [filter, set];
}

export function ReceiptsView() {
  const ledger = useLedger();
  const router = useRouter();
  const [filter, setFilter] = useFilter();
  const search = useRef<HTMLInputElement>(null);
  const today = useMemo(() => new Date(), []);

  // "/" jumps to search, like most list screens.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || t.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      search.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const head = (
    <PageHead
      title="Every receipt"
      actions={
        <LinkButton href="/app/capture" variant="primary" icon={<PlusIcon size={18} />}>
          Add receipts
        </LinkButton>
      }
    />
  );

  if (!ledger) {
    return (
      <>
        {head}
        <LoadingBlock rows={8} />
      </>
    );
  }

  const list = filterReceipts(ledger.receipts, filter);
  const groups = groupByMonth(list);
  const total = list.reduce((s, r) => s + (r.isBusiness && r.totalCents ? r.totalCents : 0), 0);
  const filtered = filter.query !== '' || filter.categoryId !== 'all' || filter.status !== 'all' || filter.year !== 'all';
  const years = availableYears(ledger.receipts, today.getFullYear());

  return (
    <>
      {head}

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <SearchIcon size={18} />
          <span className="sr-only">Search receipts</span>
          <input
            className="ts-input"
            ref={search}
            type="search"
            placeholder="Search vendor, notes, amount"
            value={filter.query}
            onChange={(e) => setFilter({ query: e.target.value })}
            aria-label="Search receipts"
          />
          <span className={styles.searchKey} aria-hidden="true">
            <Kbd>/</Kbd>
          </span>
        </label>
        <div className={styles.filters}>
          <SegmentedControl
            label="Status"
            options={STATUS_OPTIONS}
            value={filter.status}
            onChange={(v) => setFilter({ status: v as ReceiptFilter['status'] })}
          />
          <select
            className="ts-input ts-select"
            aria-label="Category"
            value={filter.categoryId}
            onChange={(e) => setFilter({ categoryId: e.target.value })}
          >
            <option value="all">All categories</option>
            <option value="none">Not categorized</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (line {c.line})
              </option>
            ))}
          </select>
          <select
            className="ts-input ts-select"
            aria-label="Year"
            value={String(filter.year)}
            onChange={(e) => setFilter({ year: e.target.value === 'all' ? 'all' : Number(e.target.value) })}
          >
            <option value="all">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className={styles.count} aria-live="polite">
        {list.length} {list.length === 1 ? 'receipt' : 'receipts'}
        {total > 0 && <> · {formatCents(total)} business</>}
        {filtered && (
          <button
            type="button"
            className={styles.clear}
            onClick={() => setFilter({ query: '', categoryId: 'all', status: 'all', year: 'all' })}
          >
            Clear filters
          </button>
        )}
      </p>

      {list.length === 0 ? (
        <div className={`ts-panel ${styles.empty}`}>
          {ledger.receipts.length === 0 ? (
            <>
              <h2>No receipts yet.</h2>
              <p>Add a photo, PDF or screenshot and it will show up here.</p>
              <LinkButton href="/app/capture" variant="primary" icon={<PlusIcon size={18} />}>
                Add receipts
              </LinkButton>
            </>
          ) : (
            <>
              <h2>Nothing matches.</h2>
              <p>Try a different search, or clear the filters.</p>
            </>
          )}
        </div>
      ) : (
        <div className={`ts-panel ${styles.sheet}`}>
          <table className={styles.table} role="table">
            <caption className="sr-only">Receipts, newest first, grouped by month</caption>
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Date</th>
                <th role="columnheader" scope="col">Vendor</th>
                <th role="columnheader" scope="col">Category</th>
                <th role="columnheader" scope="col">Status</th>
                <th role="columnheader" scope="col" className={styles.num}>
                  Amount
                </th>
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.key} role="rowgroup" className={styles.group}>
                <tr role="row" className={styles.monthRow}>
                  <th role="rowheader" scope="rowgroup" colSpan={4}>
                    {g.label}
                  </th>
                  <td role="cell" className={styles.num}>
                    {g.totalCents > 0 ? formatCents(g.totalCents) : ''}
                  </td>
                </tr>
                {g.receipts.map((r) => (
                  <tr
                    key={r.id}
                    role="row"
                    className={styles.row}
                    data-personal={!r.isBusiness || undefined}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('a')) return;
                      router.push(receiptHref(r.id));
                    }}
                  >
                    <td role="cell" className={styles.date}>
                      {formatDate(r.date, { year: false })}
                    </td>
                    <td role="cell" className={styles.vendor}>
                      <Link href={receiptHref(r.id)}>{r.vendor || <em>Untitled receipt</em>}</Link>
                      {r.notes && <span className={styles.notes}>{r.notes}</span>}
                    </td>
                    <td role="cell" className={styles.category}>
                      <CategoryLabel receipt={r} />
                    </td>
                    <td role="cell" className={styles.status}>
                      <StatusBadge receipt={r} />
                    </td>
                    <td role="cell" className={`${styles.num} ${styles.amount}`}>
                      {r.totalCents === null ? <span className={styles.missing}>No amount</span> : formatCents(r.totalCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </>
  );
}
