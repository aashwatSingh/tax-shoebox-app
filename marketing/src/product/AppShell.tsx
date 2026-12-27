'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Glitch } from '../design/Glitch';
import { ThemeToggle } from '../design/ThemeToggle';
import { ToastProvider } from '../design/Toast';
import { collectOrphanImages, useLedger } from '../lib/demo/store.ts';
import { BoxIcon, ExportIcon, PlusIcon, ReceiptIcon, SlidersIcon, UploadIcon } from './icons';
import { useIngest } from './useIngest';
import styles from './AppShell.module.css';

const NAV = [
  { href: '/app', label: 'Overview', short: 'Overview', Icon: BoxIcon },
  { href: '/app/receipts', label: 'Receipts', short: 'Receipts', Icon: ReceiptIcon },
  { href: '/app/capture', label: 'Add receipts', short: 'Add', Icon: PlusIcon },
  { href: '/app/export', label: 'Export', short: 'Export', Icon: ExportIcon },
  { href: '/app/settings', label: 'Settings', short: 'Settings', Icon: SlidersIcon },
] as const;

function isActive(pathname: string, href: string) {
  if (href === '/app/receipts' && pathname === '/app/receipt') return true;
  return pathname === href;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <Shell>{children}</Shell>
    </ToastProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  // The GitHub Pages build serves folders, so its paths end in a slash.
  const pathname = usePathname().replace(/(.)\/$/, '$1');
  const ledger = useLedger();
  const waiting = ledger?.receipts.filter((r) => r.status === 'needs_review').length ?? 0;

  useEffect(() => {
    void collectOrphanImages();
  }, []);

  return (
    <div className={styles.shell} data-app-shell>
      <a className={styles.skip} href="#app-main">
        Skip to content
      </a>

      <aside className={`${styles.sidebar} ts-night`} aria-label="App">
        <Link href="/app" className={styles.brand} aria-label="Tax Shoebox overview">
          shoebox<span aria-hidden="true">.</span>
        </Link>
        <nav className={styles.sideNav} aria-label="Main">
          {NAV.map(({ href, label, Icon }, i) => {
            const active = isActive(pathname, href);
            return (
              <Link key={href} href={href} className={`ts-glitch-host ${styles.sideLink}`} aria-current={active ? 'page' : undefined}>
                <Icon size={18} />
                <Glitch>{label}</Glitch>
                {href === '/app/receipts' && waiting > 0 && (
                  <span className={styles.count} aria-label={`${waiting} need review`}>
                    {waiting}
                  </span>
                )}
                <span className={styles.index} aria-hidden="true">
                  0{i + 1}
                </span>
              </Link>
            );
          })}
        </nav>
        <div className={styles.sideFoot}>
          <div className={styles.demoCard}>
            <p className={styles.demoTitle}>
              <i aria-hidden="true" /> Demo mode
            </p>
            <p>Receipts are saved in this browser only. Nothing is uploaded or read automatically.</p>
            <Link href="/app/settings#demo">Demo settings</Link>
          </div>
          <div className={styles.sideRow}>
            <ThemeToggle tone="deep" />
            <Link href="/" className={styles.siteLink}>
              Back to site
            </Link>
          </div>
        </div>
      </aside>

      <div className={styles.column}>
        <header className={styles.topbar}>
          <Link href="/app" className={styles.topBrand} aria-label="Tax Shoebox overview">
            shoebox<span aria-hidden="true">.</span>
          </Link>
          <div className={styles.topRight}>
            <Link href="/app/settings#demo" className={styles.demoPill}>
              <i aria-hidden="true" /> Demo
            </Link>
            <ThemeToggle compact />
          </div>
        </header>

        <p className={styles.banner}>
          <i aria-hidden="true" />
          <span>
            <strong>Demo mode.</strong> Receipts stay in this browser and aren&apos;t read automatically, so you fill in the
            details.
          </span>
        </p>

        {ledger?.unsaved && (
          <p className={styles.unsaved} role="alert">
            <strong>Not saved.</strong> This browser&apos;s storage is full or blocked, so your latest changes will be lost when
            you close this page. Delete some receipts to make room.
          </p>
        )}

        <main id="app-main" className={styles.main} tabIndex={-1}>
          <div key={pathname} className={styles.page}>
            {children}
          </div>
        </main>
      </div>

      <nav className={`${styles.tabbar} ts-night`} aria-label="Main">
        {NAV.map(({ href, short, Icon }) => {
          const active = isActive(pathname, href);
          const add = href === '/app/capture';
          return (
            <Link
              key={href}
              href={href}
              className={`${styles.tab} ${add ? styles.tabAdd : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <span className={styles.tabIcon}>
                <Icon size={add ? 24 : 22} />
                {href === '/app/receipts' && waiting > 0 && <span className={styles.dot} aria-hidden="true" />}
              </span>
              <span>{short}</span>
            </Link>
          );
        })}
      </nav>

      <WindowIngest />
    </div>
  );
}

/**
 * Drop files anywhere in the app, or paste an image from the clipboard,
 * and they become receipts. The overlay only appears while files are being
 * dragged over the window.
 */
function WindowIngest() {
  const ingest = useIngest();
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);

  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current += 1;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDragging(false);
      // The capture page's own drop zone handles drops on itself.
      if ((e.target as Element | null)?.closest?.('[data-dropzone]')) return;
      void ingest(Array.from(e.dataTransfer?.files ?? []), 'upload');
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter(
        (f) => f.type.startsWith('image/') || f.type === 'application/pdf',
      );
      if (files.length === 0) return;
      e.preventDefault();
      void ingest(files, 'paste');
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [ingest]);

  if (!dragging) return null;
  return (
    <div className={styles.dropOverlay} aria-hidden="true">
      <div className={styles.dropCard}>
        <UploadIcon size={30} />
        <p>Drop to add receipts</p>
        <span>Images or PDFs, as many as you like</span>
      </div>
    </div>
  );
}
