'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../design/Button';
import { Toggle } from '../../design/Toggle';
import { useToast } from '../../design/Toast';
import { removeReceipt, restoreReceipt, updateReceipt, useLedger } from '../../lib/demo/store.ts';
import { CATEGORIES, categoryById } from '../../lib/ledger/categories.ts';
import { formatCents } from '../../lib/ledger/money.ts';
import {
  centsToInput,
  EMPTY_FILTER,
  filterReceipts,
  neighbours,
  nextToReview,
  parseMoneyInput,
} from '../../lib/ledger/summary.ts';
import { suggestCategory } from '../../lib/ledger/suggest.ts';
import { LOW_CONFIDENCE, type Receipt } from '../../lib/ledger/types.ts';
import { Kbd, LinkButton, LoadingBlock, StatusBadge } from '../bits';
import { AlertIcon, ArrowLeftIcon, ArrowRightIcon, CheckIcon, TrashIcon } from '../icons';
import { ReceiptVisual } from '../ReceiptVisual';
import { receiptHref } from '../links';
import styles from './Review.module.css';

const SOURCE_LABEL: Record<Receipt['source'], string> = {
  sample: 'Sample receipt',
  upload: 'Uploaded',
  camera: 'Taken with the camera',
  paste: 'Pasted',
  email: 'Forwarded by email',
};

export function ReviewView() {
  const id = useSearchParams().get('id');
  const ledger = useLedger();

  if (!ledger) return <LoadingBlock rows={6} />;

  const sorted = filterReceipts(ledger.receipts, EMPTY_FILTER);
  const receipt = sorted.find((r) => r.id === id);

  if (!receipt) {
    return (
      <div className={styles.missing}>
        <h1>This receipt isn&apos;t here.</h1>
        <p>It may have been deleted, or the demo data was reset.</p>
        <LinkButton href="/app/receipts" variant="primary">
          Back to receipts
        </LinkButton>
      </div>
    );
  }

  return <ReviewForm key={receipt.id} receipt={receipt} sorted={sorted} />;
}

type Errors = Partial<Record<'vendor' | 'date' | 'total' | 'tax' | 'category', string>>;

function ReviewForm({ receipt, sorted }: { receipt: Receipt; sorted: Receipt[] }) {
  const router = useRouter();
  const toast = useToast();
  const vendorRef = useRef<HTMLInputElement>(null);

  const [vendor, setVendor] = useState(receipt.vendor);
  const [date, setDate] = useState(receipt.date ?? '');
  const [total, setTotal] = useState(centsToInput(receipt.totalCents));
  const [tax, setTax] = useState(centsToInput(receipt.taxCents));
  const [categoryId, setCategoryId] = useState(receipt.categoryId ?? '');
  const [isBusiness, setIsBusiness] = useState(receipt.isBusiness);
  const [notes, setNotes] = useState(receipt.notes);
  const [errors, setErrors] = useState<Errors>({});
  // A field's error goes away as soon as it is edited.
  const fixed = (k: keyof Errors) => errors[k] && setErrors(({ [k]: _, ...rest }) => rest);

  const dirty =
    vendor !== receipt.vendor ||
    date !== (receipt.date ?? '') ||
    total !== centsToInput(receipt.totalCents) ||
    tax !== centsToInput(receipt.taxCents) ||
    categoryId !== (receipt.categoryId ?? '') ||
    isBusiness !== receipt.isBusiness ||
    notes !== receipt.notes;

  const position = sorted.findIndex((r) => r.id === receipt.id) + 1;
  const { prev, next } = neighbours(sorted, receipt.id);
  const waiting = receipt.status === 'needs_review';

  // The stored suggestion, or (demo stand-in for the categorizer) one made
  // from whatever vendor name is typed in.
  const suggestion = useMemo(() => {
    if (categoryId) return null;
    return receipt.suggestion ?? suggestCategory(vendor);
  }, [categoryId, receipt.suggestion, vendor]);
  const suggested = suggestion && categoryById(suggestion.categoryId);

  // Each receipt starts at the top (the form is keyed by id, so this runs
  // when stepping to the next one, which Next would otherwise leave mid-page
  // with the top tucked under the sticky phone bar).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  // New uploads have nothing filled in: start at the vendor field.
  useEffect(() => {
    if (!receipt.vendor && window.matchMedia('(pointer: fine)').matches) vendorRef.current?.focus();
  }, [receipt.vendor]);

  // J / K step through the list when nothing is being typed or edited.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      if (dirty) return;
      const to = e.key === 'j' ? next : e.key === 'k' ? prev : null;
      if (to) {
        e.preventDefault();
        router.push(receiptHref(to));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dirty, next, prev, router]);

  function collect(requireComplete: boolean): Partial<Receipt> | null {
    const errs: Errors = {};
    const totalCents = parseMoneyInput(total);
    const taxCents = parseMoneyInput(tax);
    if (totalCents === 'invalid') errs.total = 'Enter an amount like 18.40.';
    if (taxCents === 'invalid') errs.tax = 'Enter an amount like 1.52, or leave it empty.';
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errs.date = 'Pick a date.';
    if (requireComplete) {
      if (!vendor.trim()) errs.vendor = 'Who was it paid to?';
      if (!date) errs.date = 'Pick the date on the receipt.';
      if (totalCents === null) errs.total = 'Enter the total.';
      if (isBusiness && !categoryId) errs.category = 'Choose a category, or mark it personal.';
    }
    if (typeof totalCents === 'number' && typeof taxCents === 'number' && taxCents > totalCents)
      errs.tax = 'Tax is more than the total.';
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = (['vendor', 'date', 'total', 'tax', 'category'] as const).find((k) => errs[k]);
      document.getElementById(`f-${first}`)?.focus();
      return null;
    }
    return {
      vendor: vendor.trim(),
      date: date || null,
      totalCents: totalCents as number | null,
      taxCents: taxCents as number | null,
      categoryId: isBusiness ? categoryId || null : null,
      isBusiness,
      notes: notes.trim(),
    };
  }

  function confirm() {
    const patch = collect(true);
    if (!patch) return;
    updateReceipt(receipt.id, { ...patch, status: 'reviewed', suggestion: null });
    const after = nextToReview(sorted, receipt.id);
    if (after) {
      toast.show('Confirmed. Here’s the next one.', { variant: 'success' });
      router.push(receiptHref(after));
    } else {
      toast.show('All caught up. Every receipt is reviewed.', { variant: 'success' });
      router.push('/app/receipts');
    }
  }

  function save() {
    const patch = collect(receipt.status === 'reviewed');
    if (!patch) return;
    // If it wasn't stored, the page already shows a warning (AppShell).
    if (updateReceipt(receipt.id, patch)) toast.show('Changes saved.');
  }

  function remove() {
    const removed = removeReceipt(receipt.id);
    if (!removed) return;
    toast.show('Receipt deleted.', { actionLabel: 'Undo', onAction: () => restoreReceipt(removed) });
    router.push(next ? receiptHref(next) : prev ? receiptHref(prev) : '/app/receipts');
  }

  const cat = categoryById(categoryId);
  const totalPreview = parseMoneyInput(total);

  return (
    <>
      <nav className={styles.topNav} aria-label="Receipt navigation">
        <Link href="/app/receipts" className={styles.back}>
          <ArrowLeftIcon size={18} /> Receipts
        </Link>
        <div className={styles.stepper}>
          <span className={styles.position}>
            {position} of {sorted.length}
          </span>
          <button
            type="button"
            className={styles.step}
            disabled={!prev || dirty}
            onClick={() => prev && router.push(receiptHref(prev))}
            aria-label="Previous receipt"
            title={dirty ? 'Save or confirm first' : 'Previous (K)'}
          >
            <ArrowLeftIcon size={18} />
          </button>
          <button
            type="button"
            className={styles.step}
            disabled={!next || dirty}
            onClick={() => next && router.push(receiptHref(next))}
            aria-label="Next receipt"
            title={dirty ? 'Save or confirm first' : 'Next (J)'}
          >
            <ArrowRightIcon size={18} />
          </button>
        </div>
      </nav>

      <div className={styles.layout}>
        <div className={styles.visual}>
          <ReceiptVisual receipt={receipt} />
          <p className={styles.source}>
            {SOURCE_LABEL[receipt.source]}
            {receipt.image && <> · {receipt.image.name}</>}
          </p>
        </div>

        <form
          className={styles.form}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (waiting) confirm();
            else save();
          }}
        >
          <div className={styles.formHead}>
            <StatusBadge receipt={receipt} />
            <h1 className={styles.heading}>{receipt.vendor || 'New receipt'}</h1>
            {waiting && (
              <p className={styles.hint}>
                {receipt.image
                  ? 'Demo mode doesn’t read images, so fill in what the receipt says.'
                  : 'Check these against the receipt, then confirm.'}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="f-vendor">Vendor</label>
            <input
              id="f-vendor"
              ref={vendorRef}
              className="ts-input"
              value={vendor}
              onChange={(e) => {
                setVendor(e.target.value);
                fixed('vendor');
              }}
              placeholder="e.g. Blue Bottle Coffee"
              autoComplete="off"
              aria-invalid={!!errors.vendor}
              aria-describedby={errors.vendor ? 'e-vendor' : undefined}
            />
            {errors.vendor && <FieldError id="e-vendor">{errors.vendor}</FieldError>}
          </div>

          <div className={styles.row3}>
            <div className={styles.field}>
              <label htmlFor="f-date">Date</label>
              <input
                id="f-date"
                type="date"
                className="ts-input"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  fixed('date');
                }}
                aria-invalid={!!errors.date}
                aria-describedby={errors.date ? 'e-date' : undefined}
              />
              {errors.date && <FieldError id="e-date">{errors.date}</FieldError>}
            </div>
            <div className={styles.field}>
              <label htmlFor="f-total">Total</label>
              <div className={styles.money}>
                <span aria-hidden="true">$</span>
                <input
                  id="f-total"
                  className="ts-input"
                  inputMode="decimal"
                  value={total}
                  onChange={(e) => {
                    setTotal(e.target.value);
                    fixed('total');
                  }}
                  onBlur={() => {
                    const v = parseMoneyInput(total);
                    if (typeof v === 'number') setTotal(centsToInput(v));
                  }}
                  placeholder="0.00"
                  aria-invalid={!!errors.total}
                  aria-describedby={errors.total ? 'e-total' : undefined}
                />
              </div>
              {errors.total && <FieldError id="e-total">{errors.total}</FieldError>}
            </div>
            <div className={styles.field}>
              <label htmlFor="f-tax">
                Tax <span className={styles.optional}>optional</span>
              </label>
              <div className={styles.money}>
                <span aria-hidden="true">$</span>
                <input
                  id="f-tax"
                  className="ts-input"
                  inputMode="decimal"
                  value={tax}
                  onChange={(e) => {
                    setTax(e.target.value);
                    fixed('tax');
                  }}
                  onBlur={() => {
                    const v = parseMoneyInput(tax);
                    if (typeof v === 'number') setTax(centsToInput(v));
                  }}
                  placeholder="0.00"
                  aria-invalid={!!errors.tax}
                  aria-describedby={errors.tax ? 'e-tax' : undefined}
                />
              </div>
              {errors.tax && <FieldError id="e-tax">{errors.tax}</FieldError>}
            </div>
          </div>

          <div className={styles.businessRow}>
            <Toggle
              checked={isBusiness}
              onChange={(v) => {
                setIsBusiness(v);
                fixed('category');
              }}
              label="Business expense"
            />
            {!isBusiness && (
              <p className={styles.helper}>Personal receipts stay here but are left out of totals.</p>
            )}
          </div>

          <div className={styles.field} data-disabled={!isBusiness || undefined}>
            <label htmlFor="f-category">Category</label>
            <div className={styles.selectWrap}>
              <select
                id="f-category"
                className="ts-input ts-select"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  fixed('category');
                }}
                disabled={!isBusiness}
                aria-invalid={!!errors.category}
                aria-describedby={errors.category ? 'e-category' : cat ? 'h-category' : undefined}
              >
                <option value="">Choose a category…</option>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · line {c.line}
                  </option>
                ))}
              </select>
            </div>
            {errors.category && <FieldError id="e-category">{errors.category}</FieldError>}
            {isBusiness && cat && (
              <p className={styles.helper} id="h-category">
                {cat.description}.
                {cat.deductiblePct < 1 && typeof totalPreview === 'number' && (
                  <> {formatCents(Math.round(totalPreview * cat.deductiblePct))} of this counts.</>
                )}
              </p>
            )}
            {isBusiness && suggested && suggestion && (
              <div className={styles.suggestion} data-low={suggestion.confidence < LOW_CONFIDENCE || undefined}>
                {suggestion.confidence < LOW_CONFIDENCE ? <AlertIcon size={16} /> : <CheckIcon size={16} />}
                <span>
                  {suggestion.confidence < LOW_CONFIDENCE ? 'Maybe ' : 'Looks like '}
                  <strong>{suggested.name}</strong> (line {suggested.line})
                  {suggestion.confidence < LOW_CONFIDENCE && <>, but check it</>}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryId(suggested.id);
                    fixed('category');
                  }}
                >
                  Use it
                </button>
              </div>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="f-notes">
              Notes <span className={styles.optional}>optional</span>
            </label>
            <textarea
              id="f-notes"
              className={`ts-input ${styles.notes}`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Who it was with, what it was for"
              rows={3}
              maxLength={500}
            />
          </div>

          <div className={styles.actions}>
            {waiting ? (
              <>
                <Button type="submit" variant="primary" leftIcon={<CheckIcon size={18} />}>
                  Confirm
                </Button>
                <Button type="button" variant="secondary" onClick={save} disabled={!dirty}>
                  Save for later
                </Button>
              </>
            ) : (
              <Button type="button" variant="primary" onClick={save} disabled={!dirty}>
                Save changes
              </Button>
            )}
            <button type="button" className={styles.delete} onClick={remove}>
              <TrashIcon size={17} /> Delete
            </button>
          </div>
          <p className={styles.keys}>
            {waiting && (
              <>
                <Kbd>Enter</Kbd> confirm ·{' '}
              </>
            )}
            <Kbd>J</Kbd> <Kbd>K</Kbd> next and previous
          </p>
        </form>
      </div>
    </>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p className={styles.error} id={id}>
      <AlertIcon size={14} /> {children}
    </p>
  );
}
