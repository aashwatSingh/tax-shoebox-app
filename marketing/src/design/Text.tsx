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

const DISPLAY: CSSProperties = {
  fontWeight: 900,
  fontStretch: '125%',
  letterSpacing: '-0.035em',
  lineHeight: 0.94,
  textTransform: 'uppercase',
};

// Archivo's expanded black cut is the whole look: big type is loud, and
// everything that isn't a title stays plain and small.
const VARIANT_STYLE: Record<TextVariant, CSSProperties> = {
  // Marketing hero only. In-app screens start at h1.
  display: { ...DISPLAY, fontSize: 'min(11.2vw, 10.4rem)', lineHeight: 0.86 },
  h1: { ...DISPLAY, fontSize: 'clamp(2.1rem, 1.2rem + 3.4vw, 4.4rem)' },
  h2: { ...DISPLAY, fontSize: 'clamp(1.6rem, 1.2rem + 1.7vw, 2.8rem)' },
  h3: {
    ...DISPLAY,
    fontSize: 'clamp(1.05rem, 1rem + 0.3vw, 1.25rem)',
    fontWeight: 800,
    letterSpacing: '-0.02em',
    lineHeight: 1.15,
  },
  bodyLg: { fontSize: '1.0625rem', fontWeight: 400, lineHeight: 1.7 },
  body: { fontSize: '1rem', fontWeight: 400, lineHeight: 1.65 },
  small: { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  // Form labels.
  caption: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.75rem',
    fontWeight: 400,
    letterSpacing: '0.12em',
    lineHeight: 1.4,
    textTransform: 'uppercase',
  },
  // Metadata: receipt IDs, Schedule C lines, section indices. Used where it
  // names a real thing, not as decoration.
  label: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.75rem',
    fontWeight: 400,
    letterSpacing: '0.12em',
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
