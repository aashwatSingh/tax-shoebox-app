'use client';

import { useId, useState, useTransition } from 'react';
import { joinWaitlist } from '../app/actions';
import styles from './WaitlistForm.module.css';

const SEGMENTS = [
  { value: 'rideshare', label: 'Rideshare / delivery' },
  { value: 'freelance_creative', label: 'Freelance creative' },
  { value: 'real_estate', label: 'Real estate / landlord' },
  { value: 'etsy_seller', label: 'Etsy / e-commerce' },
  { value: 'consulting', label: 'Consulting' },
  { value: 'other', label: 'Something else' },
];

/** Designed to sit on the forest-green closing block. */
export function WaitlistForm({ id }: { id?: string }) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [segment, setSegment] = useState<string>('');
  const emailId = useId();
  const errorId = useId();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    if (segment) formData.set('segment', segment);

    startTransition(async () => {
      const result = await joinWaitlist(formData);
      if (result.ok) {
        setDone(true);
      } else {
        setError(result.error);
      }
    });
  };

  if (done) {
    return (
      <div id={id} className={styles.done} role="status">
        <span className={styles.check} aria-hidden="true">
          ✓
        </span>
        <p className={styles.doneTitle}>You&apos;re on the list.</p>
        <p className={styles.doneBody}>
          We&apos;ll email you when Tax Shoebox is ready to try. Until then, take a photo of one
          receipt today, just to remember how it feels.
        </p>
      </div>
    );
  }

  return (
    <form id={id} onSubmit={handleSubmit} className={styles.form}>
      <label className={styles.label} htmlFor={emailId}>
        Email
      </label>
      <input
        id={emailId}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@work.email"
        className={styles.input}
        disabled={pending}
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
      />

      <fieldset className={styles.fieldset}>
        <legend className={styles.label}>What kind of work? (optional)</legend>
        <div className={styles.chips}>
          {SEGMENTS.map((s) => {
            const active = segment === s.value;
            return (
              <button
                key={s.value}
                type="button"
                aria-pressed={active}
                className={`${styles.chip} ${active ? styles.chipActive : ''}`}
                onClick={() => setSegment(active ? '' : s.value)}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Saving…' : 'Join the waitlist'} <span aria-hidden="true">↗</span>
      </button>

      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <p className={styles.fine}>No spam, no list selling. One launch email and the occasional update.</p>
    </form>
  );
}
