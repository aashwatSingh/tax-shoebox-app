'use client';

import { useState, useTransition } from 'react';
import { joinWaitlist } from '../app/actions';

const SEGMENTS = [
  { value: 'rideshare', label: 'Rideshare / delivery' },
  { value: 'freelance_creative', label: 'Freelance creative' },
  { value: 'real_estate', label: 'Real estate / landlord' },
  { value: 'etsy_seller', label: 'Etsy / e-commerce' },
  { value: 'consulting', label: 'Consulting' },
  { value: 'other', label: 'Something else' },
];

export function WaitlistForm({ id }: { id?: string }) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [segment, setSegment] = useState<string>('');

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
      <div
        id={id}
        style={{
          padding: '32px 28px',
          background: 'var(--paper-elevated)',
          border: '1px solid var(--rule)',
          borderRadius: 'var(--r-lg)',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            width: 56,
            height: 56,
            borderRadius: '50%',
            border: '2px solid var(--success)',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--success)',
            fontSize: 24,
            marginBottom: 20,
          }}
        >
          ✓
        </div>
        <h3 style={{ marginBottom: 8 }}>You're on the list.</h3>
        <p style={{ color: 'var(--ink-soft)', maxWidth: 380, margin: '0 auto' }}>
          We'll email you when Tax Shoebox is ready for testing. Until then —
          take a photo of one receipt today, just to remember how it feels.
        </p>
      </div>
    );
  }

  return (
    <form
      id={id}
      onSubmit={handleSubmit}
      style={{
        padding: '28px 24px',
        background: 'var(--paper-elevated)',
        border: '1px solid var(--rule)',
        borderRadius: 'var(--r-lg)',
        boxShadow: '0 1px 0 var(--rule), 0 12px 40px -16px rgba(14, 20, 20, 0.08)',
      }}
    >
      <div style={{ marginBottom: 16 }}>
        <label className="label" htmlFor="email" style={{ display: 'block', marginBottom: 8 }}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@work.email"
          className="input"
          disabled={pending}
        />
      </div>

      <div style={{ marginBottom: 20 }}>
        <span className="label" style={{ display: 'block', marginBottom: 10 }}>
          What kind of work? (optional)
        </span>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          {SEGMENTS.map((s) => {
            const active = segment === s.value;
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setSegment(active ? '' : s.value)}
                style={{
                  padding: '7px 12px',
                  background: active ? 'var(--ink)' : 'transparent',
                  color: active ? 'var(--paper)' : 'var(--ink)',
                  border: `1px solid ${active ? 'var(--ink)' : 'var(--rule)'}`,
                  borderRadius: '999px',
                  fontFamily: 'var(--sans)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <button type="submit" className="btn" disabled={pending} style={{ width: '100%' }}>
        {pending ? 'Saving…' : 'Join the waitlist'}
      </button>

      {error && (
        <p
          style={{
            color: 'var(--stamp)',
            fontSize: 13,
            marginTop: 12,
            textAlign: 'center',
          }}
        >
          {error}
        </p>
      )}

      <p
        style={{
          fontSize: 11,
          color: 'var(--ink-faint)',
          marginTop: 14,
          textAlign: 'center',
          lineHeight: 1.5,
        }}
      >
        No spam, no list selling. One launch email and an occasional update.
      </p>
    </form>
  );
}
