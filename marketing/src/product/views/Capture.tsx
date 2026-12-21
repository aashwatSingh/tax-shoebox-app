'use client';

import Link from 'next/link';
import { type DragEvent, useRef, useState } from 'react';
import { ACCEPT } from '../../lib/demo/ingest.ts';
import { useImage } from '../../lib/demo/images.ts';
import { useLedger } from '../../lib/demo/store.ts';
import { formatDate } from '../../lib/ledger/summary.ts';
import type { Receipt } from '../../lib/ledger/types.ts';
import { Kbd, PageHead, SectionHead } from '../bits';
import { ArrowRightIcon, CameraIcon, ClipboardIcon, FileIcon, MailIcon, UploadIcon } from '../icons';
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
        index="03"
        label="Add receipts"
        title={<>Into the box<em>.</em></>}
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

      <div className={styles.ways}>
        <div className={styles.way}>
          <ClipboardIcon />
          <h2>Paste</h2>
          <p>
            Copy a screenshot, then press <Kbd>Ctrl</Kbd> <Kbd>V</Kbd> (or <Kbd>⌘</Kbd> <Kbd>V</Kbd>) on any screen in the app.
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
            Each account gets its own address, like <span className={styles.address}>u-7f3k2q@inbound.taxshoebox.com</span>.
            Forwarding starts working once accounts are live; the demo can&apos;t receive email.
          </p>
        </div>
      </div>

      {waiting.length > 0 && (
        <section className={styles.waiting}>
          <SectionHead
            title="Waiting for details"
            note={`${waiting.length} ${waiting.length === 1 ? 'upload' : 'uploads'}`}
            action={
              <Link href="/app/receipts?status=needs_review" className={styles.more}>
                All waiting <ArrowRightIcon size={16} />
              </Link>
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

      <section className={`${ui.closing} ts-walnut ${styles.closing}`}>
        <div>
          <p className={ui.closingMeta}>Good to know</p>
          <h2>Every number keeps its receipt.</h2>
          <p>
            The image stays attached to the amount, date and category you confirm, so you can always show where a
            number came from.
          </p>
        </div>
      </section>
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
