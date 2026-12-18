'use client';

import { useEffect, useState } from 'react';

// Raster images and PDFs only. SVG is an image type that can carry script,
// and a stored file is opened at this site's own origin (a blob: URL), so
// anything that isn't a plain picture or a PDF is never stored or rendered.
export const SAFE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
  'application/pdf',
]);

// Receipt images in demo mode live in this browser's IndexedDB, never on a
// server. Swapping this module for Supabase Storage (signed URLs from the
// private `receipts` bucket) is the only change the screens need.

const DB_NAME = 'shoebox-demo';
const STORE = 'images';

let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(
    (d) =>
      new Promise((resolve, reject) => {
        const t = d.transaction(STORE, mode);
        const req = run(t.objectStore(STORE));
        t.oncomplete = () => resolve(req ? req.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

export const putImage = (id: string, blob: Blob) => tx('readwrite', (s) => void s.put(blob, id));
export const getImage = (id: string) => tx<Blob>('readonly', (s) => s.get(id) as IDBRequest<Blob>);
export const clearImages = () => tx('readwrite', (s) => void s.clear());
export const imageIds = () =>
  tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((keys) => (keys ?? []).map(String));
export const deleteImages = (ids: string[]) =>
  tx('readwrite', (s) => {
    for (const id of ids) s.delete(id);
  });

export type ImageState = { status: 'loading' } | { status: 'ready'; url: string; type: string } | { status: 'missing' };

/** An object URL for a stored image, revoked when the component lets go. */
export function useImage(id: string | null): ImageState {
  const [state, setState] = useState<ImageState>({ status: 'loading' });
  useEffect(() => {
    if (!id) {
      setState({ status: 'missing' });
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    setState({ status: 'loading' });
    getImage(id)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) return setState({ status: 'missing' });
        // Defense in depth for anything stored before the allowlist: a type
        // off the list is served as a plain download, never rendered.
        const safe = SAFE_TYPES.has(blob.type) ? blob : new Blob([blob], { type: 'application/octet-stream' });
        url = URL.createObjectURL(safe);
        setState({ status: 'ready', url, type: safe.type });
      })
      .catch(() => !cancelled && setState({ status: 'missing' }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return state;
}
