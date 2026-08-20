import { CSSProperties, ElementType, ReactNode } from 'react';

export type TextVariant =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bodyLg'
  | 'body'
  | 'small'
  | 'caption'
  | 'mono';

export type TextColor = 'ink0' | 'ink1' | 'ink2' | 'ink3' | 'accent' | 'positive' | 'warning' | 'negative' | 'inherit';

const VARIANT_STYLE: Record<TextVariant, CSSProperties> = {
  display: {
    fontSize: 'clamp(2.75rem, 6vw + 1rem, 5.5rem)',
    fontWeight: 600,
    letterSpacing: '-0.03em',
    lineHeight: 0.95,
  },
  h1: {
    fontSize: 'clamp(2.25rem, 4vw + 0.5rem, 3.5rem)',
    fontWeight: 600,
    letterSpacing: '-0.025em',
    lineHeight: 1.05,
  },
  h2: {
    fontSize: 'clamp(1.75rem, 2vw + 0.75rem, 2.5rem)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    lineHeight: 1.1,
  },
  h3: {
    fontSize: 'clamp(1.25rem, 1vw + 0.75rem, 1.5rem)',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    lineHeight: 1.2,
  },
  bodyLg: { fontSize: '1.125rem', fontWeight: 400, lineHeight: 1.6 },
  body: { fontSize: '1rem', fontWeight: 400, lineHeight: 1.6 },
  small: { fontSize: '0.875rem', fontWeight: 450, lineHeight: 1.5 },
  caption: {
    fontSize: '0.8125rem',
    fontWeight: 500,
    letterSpacing: '0.005em',
    lineHeight: 1.4,
  },
  mono: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.875rem',
    fontWeight: 500,
  },
};

const DEFAULT_TAG: Record<TextVariant, ElementType> = {
  display: 'h1',
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  bodyLg: 'p',
  body: 'p',
  small: 'p',
  caption: 'span',
  mono: 'span',
};

const COLOR_VAR: Record<Exclude<TextColor, 'inherit'>, string> = {
  ink0: 'var(--ink-0)',
  ink1: 'var(--ink-1)',
  ink2: 'var(--ink-2)',
  ink3: 'var(--ink-3)',
  accent: 'var(--accent)',
  positive: 'var(--positive)',
  warning: 'var(--warning-text)',
  negative: 'var(--negative)',
};

type Props = {
  variant?: TextVariant;
  color?: TextColor;
  as?: ElementType;
  balance?: boolean;
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
  id?: string;
};

/**
 * The one text primitive. Every heading/body/label in the app goes through
 * this rather than a raw <h1>/<p> with inline styles, so the type scale in
 * docs/DESIGN.md §3 has exactly one place it's defined.
 */
export function Text({
  variant = 'body',
  color = 'ink1',
  as,
  balance,
  children,
  style,
  className,
  id,
}: Props) {
  const Tag = as ?? DEFAULT_TAG[variant];
  const isHeading = variant === 'display' || variant === 'h1' || variant === 'h2' || variant === 'h3';

  return (
    <Tag
      id={id}
      className={className}
      style={{
        margin: 0,
        fontFamily: variant === 'mono' ? 'var(--font-mono)' : 'var(--font-sans)',
        color: color === 'inherit' ? 'inherit' : COLOR_VAR[color],
        textWrap: balance ?? isHeading ? 'balance' : 'pretty',
        maxWidth: !isHeading && variant !== 'caption' && variant !== 'small' ? '68ch' : undefined,
        ...VARIANT_STYLE[variant],
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
