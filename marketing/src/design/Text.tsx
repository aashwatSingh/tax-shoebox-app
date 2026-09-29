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
  | 'label'
  | 'mono';

export type TextColor =
  | 'text'
  | 'muted'
  | 'faint'
  | 'accent'
  | 'positive'
  | 'warning'
  | 'negative'
  | 'inherit';

// Geist at weight 500 with tight tracking is the whole look: big type is
// medium, never bold, and gets quieter through letter-spacing not color.
const VARIANT_STYLE: Record<TextVariant, CSSProperties> = {
  // Marketing hero only. In-app screens start at h1.
  display: {
    fontSize: 'clamp(5.6rem, 12.6vw, 11.25rem)',
    fontWeight: 500,
    letterSpacing: '-0.065em',
    lineHeight: 0.92,
  },
  h1: {
    fontSize: 'clamp(2.3rem, 1.82rem + 2.3vw, 4rem)',
    fontWeight: 500,
    letterSpacing: '-0.04em',
    lineHeight: 1.05,
  },
  h2: {
    fontSize: 'clamp(1.86rem, 1.58rem + 1.3vw, 2.8rem)',
    fontWeight: 500,
    letterSpacing: '-0.035em',
    lineHeight: 1.1,
  },
  h3: {
    fontSize: 'clamp(1.18rem, 1.1rem + 0.36vw, 1.38rem)',
    fontWeight: 600,
    letterSpacing: '-0.018em',
    lineHeight: 1.2,
  },
  bodyLg: { fontSize: '1.0625rem', fontWeight: 400, lineHeight: 1.7 },
  body: { fontSize: '1rem', fontWeight: 400, lineHeight: 1.65 },
  small: { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption: {
    fontSize: '0.8125rem',
    fontWeight: 500,
    letterSpacing: '0.005em',
    lineHeight: 1.4,
  },
  // Metadata: receipt IDs, Schedule C lines, section indices. Mono, small,
  // mildly tracked — used where it names a real thing, not as decoration.
  label: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.75rem',
    fontWeight: 400,
    letterSpacing: '0.06em',
    lineHeight: 1.4,
    textTransform: 'uppercase',
  },
  mono: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.875rem',
    fontWeight: 400,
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
  label: 'span',
  mono: 'span',
};

const COLOR_VAR: Record<Exclude<TextColor, 'inherit'>, string> = {
  text: 'var(--text)',
  muted: 'var(--text-muted)',
  faint: 'var(--text-faint)',
  accent: 'var(--accent)',
  positive: 'var(--positive)',
  warning: 'var(--warn-text)',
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
  color = 'text',
  as,
  balance,
  children,
  style,
  className,
  id,
}: Props) {
  const Tag = as ?? DEFAULT_TAG[variant];
  const isHeading = variant === 'display' || variant === 'h1' || variant === 'h2' || variant === 'h3';
  const isMono = variant === 'mono' || variant === 'label';
  const proseWidth =
    variant === 'body' || variant === 'bodyLg' ? '68ch' : undefined;

  return (
    <Tag
      id={id}
      className={className}
      style={{
        margin: 0,
        fontFamily: isMono ? 'var(--font-mono)' : 'var(--font-sans)',
        color: color === 'inherit' ? 'inherit' : COLOR_VAR[color],
        textWrap: (balance ?? isHeading) ? 'balance' : 'pretty',
        maxWidth: proseWidth,
        ...VARIANT_STYLE[variant],
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
