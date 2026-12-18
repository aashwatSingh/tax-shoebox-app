'use client';

import { useState } from 'react';
import { useImage } from '../lib/demo/images.ts';
import { formatCents } from '../lib/ledger/money.ts';
import { formatDate } from '../lib/ledger/summary.ts';
import type { Receipt } from '../lib/ledger/types.ts';
import { FileIcon } from './icons';
import styles from './ReceiptVisual.module.css';

/**
 * The receipt itself, on a walnut desk: the uploaded photo or PDF, or for
 * sample receipts a printed slip drawn from the stored fields.
 */
export function ReceiptVisual({ receipt }: { receipt: Receipt }) {
  return (
    <div className={`${styles.desk} ts-walnut`}>
      {receipt.image ? <StoredImage receipt={receipt} /> : <Paper receipt={receipt} />}
    </div>
  );
}

function StoredImage({ receipt }: { receipt: Receipt }) {
  const img = useImage(receipt.image!.id);
  const [broken, setBroken] = useState(false);
  const name = receipt.image!.name;

  if (img.status === 'loading') return <div className={`${styles.photoLoading} ts-skeleton`} aria-label="Loading image" />;
  if (img.status === 'missing') {
    return (
      <FileCard name={name} note="The image is no longer stored in this browser." />
    );
  }
  if (img.type === 'application/pdf' || broken) {
    return (
      <FileCard
        name={name}
        note={broken ? "This browser can't preview this file type." : 'PDF receipt'}
        href={img.url}
      />
    );
  }
  return (
    <a href={img.url} target="_blank" rel="noopener" className={styles.photoLink} title="Open full size">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: URL, nothing to optimize */}
      <img src={img.url} alt={`Receipt image: ${name}`} className={styles.photo} onError={() => setBroken(true)} />
    </a>
  );
}

function FileCard({ name, note, href }: { name: string; note: string; href?: string }) {
  return (
    <div className={styles.fileCard}>
      <FileIcon size={34} />
      <p className={styles.fileName}>{name}</p>
      <p className={styles.fileNote}>{note}</p>
      {href && (
        <a href={href} target="_blank" rel="noopener" className={styles.fileOpen}>
          Open file
        </a>
      )}
    </div>
  );
}

/** A thermal-paper slip. Paper stays paper-colored in dark mode. */
function Paper({ receipt }: { receipt: Receipt }) {
  const total = receipt.totalCents ?? 0;
  const tax = receipt.taxCents ?? 0;
  const items = receipt.items.length ? receipt.items : [{ description: 'Purchase', cents: total - tax }];
  const time = new Date(receipt.createdAt);
  const hh = String(((time.getHours() + 11) % 12) + 1).padStart(2, ' ');
  const mm = String(time.getMinutes()).padStart(2, '0');

  return (
    <div className={styles.paperWrap}>
    <figure className={styles.paper} aria-label={`Printed receipt from ${receipt.vendor || 'an unknown vendor'}`}>
      <p className={styles.paperVendor}>{receipt.vendor || 'Receipt'}</p>
      <p className={styles.paperMeta}>
        {formatDate(receipt.date)} · {hh}:{mm} {time.getHours() < 12 ? 'AM' : 'PM'}
      </p>
      <hr />
      <ul>
        {items.map((it, i) => (
          <li key={i}>
            <span>{it.description}</span>
            <span>{formatCents(it.cents)}</span>
          </li>
        ))}
      </ul>
      <hr />
      <ul>
        <li>
          <span>Subtotal</span>
          <span>{formatCents(total - tax)}</span>
        </li>
        {tax > 0 && (
          <li>
            <span>Tax</span>
            <span>{formatCents(tax)}</span>
          </li>
        )}
        <li className={styles.paperTotal}>
          <span>Total</span>
          <span>{formatCents(total)}</span>
        </li>
      </ul>
      {receipt.payment && <p className={styles.paperPay}>{receipt.payment}</p>}
      <p className={styles.paperThanks}>Thank you</p>
    </figure>
    </div>
  );
}
