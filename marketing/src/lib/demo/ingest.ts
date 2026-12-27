'use client';

import { localDateString } from '../ledger/summary.ts';
import type { Receipt, ReceiptSource } from '../ledger/types.ts';
import { deleteImages, putImage, SAFE_TYPES } from './images.ts';
import { addReceipts } from './store.ts';

// Turns files from a drop, paste, file picker or camera into receipts. In
// demo mode nothing reads them: each one arrives as "needs review" with its
// image attached, and the person fills in vendor, amount and category. With
// the backend connected, this is where the upload and the process-receipt
// call go instead.

export const MAX_BYTES = 20 * 1024 * 1024;
// Raster images and PDFs only (SAFE_TYPES, in images.ts).
export const ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,image/avif,.heic,.heif,application/pdf';
const MAX_EDGE = 2400;
const NO_ROOM = "this browser's storage is full or blocked";

export type Rejected = { name: string; reason: string };

/** The type to store the file under, or null to reject it. Some systems send
 *  HEIC and PDF with no type at all, so those fall back to the extension. */
function safeType(f: File): string | null {
  if (SAFE_TYPES.has(f.type)) return f.type;
  if (f.type) return null;
  const ext = /\.(heic|heif|pdf)$/i.exec(f.name)?.[1].toLowerCase();
  if (ext === 'pdf') return 'application/pdf';
  return ext ? `image/${ext}` : null;
}

/**
 * Phone photos are often 4000+ px and several MB; storing them whole would
 * fill the browser's storage quickly. Shrink anything the browser can decode;
 * keep the original when it can't (HEIC outside Safari, PDFs).
 */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.86));
    return blob ?? file;
  } catch {
    return file;
  }
}

function newId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function ingestFiles(files: File[], source: ReceiptSource): Promise<{ added: Receipt[]; rejected: Rejected[] }> {
  const added: Receipt[] = [];
  const rejected: Rejected[] = [];

  for (const file of files) {
    const name = file.name && file.name !== 'image.png' ? file.name : 'Pasted image';
    const type = safeType(file);
    if (!type) {
      rejected.push({ name, reason: 'not a photo or PDF' });
      continue;
    }
    if (file.size > MAX_BYTES) {
      rejected.push({ name, reason: 'larger than 20 MB' });
      continue;
    }
    const shrunk = await shrink(file);
    // Stored under a type from the allowlist, never one the file claims.
    const blob = new Blob([shrunk], { type: shrunk === file ? type : 'image/jpeg' });
    const imageId = newId();
    try {
      await putImage(imageId, blob);
    } catch {
      rejected.push({ name, reason: NO_ROOM });
      continue;
    }
    const stamp = new Date().toISOString();
    added.push({
      id: newId(),
      vendor: '',
      totalCents: null,
      taxCents: null,
      // A photo's file date is usually the day it was taken. It's only a
      // starting point; the receipt still waits for review.
      date: file.lastModified ? localDateString(new Date(file.lastModified)) : localDateString(new Date()),
      categoryId: null,
      suggestion: null,
      isBusiness: true,
      notes: '',
      status: 'needs_review',
      source,
      image: { id: imageId, name, type: blob.type },
      items: [],
      payment: null,
      createdAt: stamp,
      updatedAt: stamp,
    });
  }

  if (!addReceipts(added)) {
    await deleteImages(added.map((r) => r.image!.id)).catch(() => {});
    return { added: [], rejected: [...added.map((r) => ({ name: r.image!.name, reason: NO_ROOM })), ...rejected] };
  }
  return { added, rejected };
}
