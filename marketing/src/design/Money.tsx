import { CSSProperties } from 'react';

type Props = {
  /** Amount in cents — the schema stores every money value this way. */
  cents: number;
  currency?: string;
  /** Show a leading +/- explicitly, e.g. for a running total delta. */
  signed?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: 'ink0' | 'ink1' | 'ink2' | 'positive' | 'negative' | 'inherit';
  style?: CSSProperties;
};

const SIZE_PX: Record<NonNullable<Props['size']>, string> = {
  sm: '0.875rem',
  md: '1rem',
  lg: '1.25rem',
  xl: 'clamp(2rem, 4vw, 3rem)',
};

/**
 * The only way money renders in this product. Always tabular-nums so a
 * changing total never shifts width — brief §4: "the loudest amateur
 * signal in a finance product."
 */
export function Money({
  cents,
  currency = 'USD',
  signed = false,
  size = 'md',
  color = 'inherit',
  style,
}: Props) {
  const value = cents / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    signDisplay: signed ? 'always' : 'auto',
  }).format(value);

  const colorVar =
    color === 'inherit'
      ? 'inherit'
      : color === 'positive'
      ? 'var(--positive)'
      : color === 'negative'
      ? 'var(--negative)'
      : `var(--${color === 'ink0' ? 'ink-0' : color === 'ink1' ? 'ink-1' : 'ink-2'})`;

  return (
    <span
      style={{
        fontFamily: 'var(--font-sans)',
        fontVariantNumeric: 'tabular-nums',
        fontSize: SIZE_PX[size],
        fontWeight: size === 'xl' ? 600 : 500,
        color: colorVar,
        letterSpacing: size === 'xl' ? '-0.02em' : undefined,
        ...style,
      }}
    >
      {formatted}
    </span>
  );
}
