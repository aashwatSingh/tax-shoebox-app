'use client';

import Link from 'next/link';
import { type DragEvent, useRef, useState } from 'react';
import { ACCEPT } from '../../lib/demo/ingest.ts';
import { useImage } from '../../lib/demo/images.ts';
import { useLedger } from '../../lib/demo/store.ts';
import { formatDate } from '../../lib/ledger/summary.ts';
import type { Receipt } from '../../lib/ledger/types.ts';
import { Kbd, PageHead, SectionHead } from '../bits';
import { CameraIcon, ClipboardIcon, FileIcon, MailIcon, UploadIcon } from '../icons';
import { useIngest } from '../useIngest';
import ui from '../ui.module.css';
import { receiptHref } from '../links';
import styles from './Capture.module.css';

export function CaptureView() {
  const ingest = useIngest();
  const ledger = useLedger();
  const files = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  async function add(list: FileList | null, source: Receipt['source']) {
    if (!list || list.length === 0) return;
    setBusy(true);
    try {
      await ingest(Array.from(list), source);
    } finally {
      setBusy(false);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    void add(e.dataTransfer.files, 'upload');
  }

  // Uploads that still need their details filled in, newest first.
  const waiting = (ledger?.receipts ?? [])
    .filter((r) => r.image && r.status === 'needs_review')
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 8);

  return (
    <>
      <PageHead
        title="Into the box"
        lede="However a receipt shows up, it lands in the same place. Add as many as you like at once."
      />

      <input
        ref={files}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          void add(e.target.files, 'upload');
          e.target.value = '';
        }}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void add(e.target.files, 'camera');
          e.target.value = '';
        }}
      />

      <button
        type="button"
        className={`ts-btn ts-btn-primary ${styles.cameraCta}`}
        data-size="lg"
        onClick={() => camera.current?.click()}
        disabled={busy}
      >
        <CameraIcon size={22} /> Take a photo
      </button>

      <div
        data-dropzone
        className={styles.drop}
        data-over={over || undefined}
        data-busy={busy || undefined}
        role="button"
        tabIndex={0}
        aria-label="Add receipt files: drop them here, or press Enter to browse"
        onClick={() => files.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            files.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={onDrop}
      >
        <span className={styles.dropIcon}>
          <UploadIcon size={28} />
        </span>
        <p className={styles.dropTitle}>
          {busy ? 'Adding…' : over ? 'Let go to add them' : <><span className={styles.fine}>Drop receipts here</span><span className={styles.coarse}>Choose photos or PDFs</span></>}
        </p>
        <p className={styles.dropNote}>
          <span className={styles.fine}>or click to browse · </span>JPG, PNG, HEIC or PDF, up to 20 MB each
        </p>
      </div>

      <div className={`ts-panel ${styles.ways}`}>
        <div className={styles.way}>
          <ClipboardIcon />
          <h2>Paste</h2>
          <p>
            Copy a screenshot, then press{' '}
            <span className={styles.keys}>
              <Kbd>Ctrl</Kbd> <Kbd>V</Kbd>
            </span>{' '}
            or{' '}
            <span className={styles.keys}>
              <Kbd>⌘</Kbd> <Kbd>V</Kbd>
            </span>{' '}
            on any screen in the app.
          </p>
        </div>
        <div className={styles.way}>
          <CameraIcon />
          <h2>Snap</h2>
          <p>On a phone, open the app in your browser and tap Take a photo. Nothing to install.</p>
        </div>
        <div className={styles.way}>
          <MailIcon />
          <h2>Forward</h2>
          <p>
            Each account gets its own address, like{' '}
            <span className={styles.address}>
              <span>u-7f3k2q@</span>
              <wbr />
              <span>inbound.taxshoebox.com</span>
            </span>
            .
            Forwarding starts working once accounts are live; the demo can&apos;t receive email.
          </p>
        </div>
      </div>

      {waiting.length > 0 && (
        <section className={`ts-panel ${ui.card}`}>
          <SectionHead
            title="Waiting for details"
            note={`${waiting.length} ${waiting.length === 1 ? 'upload' : 'uploads'}`}
            action={
              <Link href="/app/receipts?status=needs_review">All waiting</Link>
            }
          />
          <ul className={styles.thumbs}>
            {waiting.map((r) => (
              <li key={r.id}>
                <Link href={receiptHref(r.id)} className={styles.thumb}>
                  <Thumb receipt={r} />
                  <span className={styles.thumbName}>{r.vendor || r.image?.name}</span>
                  <span className={styles.thumbMeta}>{formatDate(r.date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className={styles.note}>
        Every number keeps its receipt. The image stays attached to the amount, date and category you confirm, so you
        can always show where a number came from.
      </p>
    </>
  );
}

function Thumb({ receipt }: { receipt: Receipt }) {
  const img = useImage(receipt.image?.id ?? null);
  if (img.status === 'ready' && img.type.startsWith('image/')) {
    // eslint-disable-next-line @next/next/no-img-element -- local blob: URL
    return <img src={img.url} alt="" className={styles.thumbImg} />;
  }
  return (
    <span className={styles.thumbFile} aria-hidden="true">
      {img.status === 'loading' ? null : <FileIcon size={26} />}
    </span>
  );
}
