'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '../../design/Button';
import { Dialog } from '../../design/Dialog';
import { SegmentedControl } from '../../design/SegmentedControl';
import { useToast } from '../../design/Toast';
import { clearEverything, resetToSample, useLedger } from '../../lib/demo/store.ts';
import { PageHead } from '../bits';
import { isDemoSite } from '../../site';
import styles from './Settings.module.css';

type Theme = 'system' | 'light' | 'dark';

function applyTheme(t: Theme) {
  const root = document.documentElement;
  try {
    if (t === 'system') {
      root.removeAttribute('data-theme');
      localStorage.removeItem('theme');
    } else {
      root.setAttribute('data-theme', t);
      localStorage.setItem('theme', t);
    }
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
}

export function SettingsView() {
  const ledger = useLedger();
  const toast = useToast();
  const [theme, setTheme] = useState<Theme | null>(null);
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null);

  // Read the saved choice after mount; the server can't know it.
  useEffect(() => {
    const t = document.documentElement.getAttribute('data-theme');
    setTheme(t === 'light' || t === 'dark' ? t : 'system');
  }, []);

  const count = ledger?.receipts.length ?? 0;
  const uploads = ledger?.receipts.filter((r) => r.image).length ?? 0;

  return (
    <>
      <PageHead index="05" label="Settings" title={<>Settings<em>.</em></>} />

      <div className={styles.list}>
        <section className={styles.row}>
          <div className={styles.text}>
            <h2>Appearance</h2>
            <p>System follows your device&apos;s light or dark setting.</p>
          </div>
          <div className={styles.control}>
            {theme && (
              <SegmentedControl
                label="Theme"
                value={theme}
                onChange={(v) => {
                  setTheme(v as Theme);
                  applyTheme(v as Theme);
                }}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            )}
          </div>
        </section>

        <section className={styles.row} id="demo">
          <div className={styles.text}>
            <h2>Demo data</h2>
            <p>
              Everything here lives in this browser: {count} {count === 1 ? 'receipt' : 'receipts'}
              {uploads > 0 && (
                <>
                  , {uploads} with {uploads === 1 ? 'an image' : 'images'} you added
                </>
              )}
              . Nothing is sent to a server, and other browsers and devices won&apos;t see it.
            </p>
          </div>
          <div className={styles.control}>
            <Button variant="secondary" onClick={() => setConfirm('reset')}>
              Restore sample receipts
            </Button>
            <Button variant="destructive" onClick={() => setConfirm('clear')} disabled={count === 0}>
              Delete everything
            </Button>
          </div>
        </section>

        {!isDemoSite && (
          <section className={styles.row}>
            <div className={styles.text}>
              <h2>Account</h2>
              <p>
                Accounts aren&apos;t open yet. When they are, you&apos;ll sign in with your email, receipts will be read
                automatically, and everything will sync between your phone and computer.
              </p>
            </div>
            <div className={styles.control}>
              <Link href="/#waitlist" className={`ts-btn ts-btn-secondary ${styles.linkBtn}`}>
                Join the waitlist
              </Link>
            </div>
          </section>
        )}

        <section className={styles.row}>
          <div className={styles.text}>
            <h2>About</h2>
            <p>
              Tax Shoebox organizes your receipts for Schedule C. It isn&apos;t tax advice; your accountant decides what
              goes on the return.
            </p>
          </div>
          <div className={styles.control}>
            <Link href="/" className={styles.plainLink}>
              About Tax Shoebox
            </Link>
          </div>
        </section>
      </div>

      <Dialog
        open={confirm === 'reset'}
        onClose={() => setConfirm(null)}
        title="Restore the sample receipts?"
        footer={
          <>
            <Button variant="plain" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={async () => {
                setConfirm(null);
                await resetToSample();
                toast.show('Sample receipts restored.');
              }}
            >
              Restore samples
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>
          This replaces what&apos;s here now, including anything you added, with the original sample year.
        </p>
      </Dialog>

      <Dialog
        open={confirm === 'clear'}
        onClose={() => setConfirm(null)}
        title={`Delete all ${count} receipts?`}
        footer={
          <>
            <Button variant="plain" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                setConfirm(null);
                await clearEverything();
                toast.show('Everything was deleted from this browser.');
              }}
            >
              Delete everything
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>
          Receipts and images are removed from this browser for good. There&apos;s no undo. You can bring back the
          sample data afterwards.
        </p>
      </Dialog>
    </>
  );
}
