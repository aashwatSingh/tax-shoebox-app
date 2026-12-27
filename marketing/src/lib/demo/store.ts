'use client';

import { useSyncExternalStore } from 'react';
import { sampleReceipts } from '../ledger/seed.ts';
import type { Receipt } from '../ledger/types.ts';
import { clearImages, deleteImages, imageIds } from './images.ts';

// The demo-mode data store: every receipt lives in this browser's
// localStorage (images in IndexedDB, see images.ts). Screens read it through
// useLedger() and change it through the functions below, so replacing this
// file with a Supabase-backed store is the whole job of connecting the app.
//
// On the server, and during the first client render, the snapshot is null:
// screens render their loading state, then the stored data, which keeps
// hydration consistent.

const KEY = 'shoebox.demo.v1';

export type LedgerState = {
  receipts: Receipt[];
  /** The browser refused the last save (storage full or blocked), so a reload would lose it. */
  unsaved?: boolean;
};

let state: LedgerState | null = null;
const listeners = new Set<() => void>();

function isReceiptList(v: unknown): v is Receipt[] {
  return Array.isArray(v) && v.every((x) => x && typeof x === 'object' && typeof (x as Receipt).id === 'string');
}

function read(): LedgerState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { receipts?: unknown };
      if (isReceiptList(parsed.receipts)) return { receipts: parsed.receipts };
    }
  } catch {
    /* unreadable or blocked storage: fall through to the sample */
  }
  const seeded = { receipts: sampleReceipts(new Date()) };
  write(seeded);
  return seeded;
}

function write(next: LedgerState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ receipts: next.receipts }));
    return true;
  } catch {
    return false;
  }
}

function emit() {
  for (const l of listeners) l();
}

/** Returns false if the change is on screen but the browser wouldn't store it. */
function commit(next: LedgerState): boolean {
  const saved = write(next);
  state = saved ? next : { ...next, unsaved: true };
  emit();
  return saved;
}

function current(): LedgerState {
  if (state === null) state = read();
  return state;
}

// Another tab changed the demo data: pick it up.
function onStorage(e: StorageEvent) {
  if (e.key === KEY) {
    state = read();
    emit();
  }
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

export function useLedger(): LedgerState | null {
  return useSyncExternalStore(subscribe, current, () => null);
}

const now = () => new Date().toISOString();

/** Returns false, and adds nothing, if the browser won't store them. */
export function addReceipts(added: Receipt[]): boolean {
  if (!added.length) return true;
  const next = { receipts: [...added, ...current().receipts] };
  if (!write(next)) return false;
  state = next;
  emit();
  return true;
}

export function updateReceipt(id: string, patch: Partial<Omit<Receipt, 'id' | 'createdAt'>>): boolean {
  return commit({
    receipts: current().receipts.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now() } : r)),
  });
}

/** Removes a receipt and returns it so the caller can offer Undo. */
export function removeReceipt(id: string): Receipt | null {
  const found = current().receipts.find((r) => r.id === id) ?? null;
  if (found) commit({ receipts: current().receipts.filter((r) => r.id !== id) });
  return found;
}

export function restoreReceipt(r: Receipt) {
  if (!current().receipts.some((x) => x.id === r.id)) commit({ receipts: [r, ...current().receipts] });
}

export async function resetToSample() {
  commit({ receipts: sampleReceipts(new Date()) });
  await clearImages().catch(() => {});
}

export async function clearEverything() {
  commit({ receipts: [] });
  await clearImages().catch(() => {});
}

/**
 * Deletes stored images no receipt points at any more (a deleted receipt
 * whose Undo window passed). Run once per visit.
 */
export async function collectOrphanImages() {
  const used = new Set(current().receipts.map((r) => r.image?.id).filter(Boolean));
  const stale = (await imageIds().catch(() => [] as string[])).filter((id) => !used.has(id));
  if (stale.length) await deleteImages(stale).catch(() => {});
}
