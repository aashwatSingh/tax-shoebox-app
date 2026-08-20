import { CSSProperties, ElementType, ReactNode } from 'react';

/** Spacing scale only — no arbitrary margins, per brief §6. */
export type Space = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

type StackProps = {
  gap?: Space;
  align?: CSSProperties['alignItems'];
  justify?: CSSProperties['justifyContent'];
  as?: ElementType;
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
};

/** Vertical flex layout. */
export function Stack({
  gap = 4,
  align,
  justify,
  as: Tag = 'div',
  children,
  style,
  className,
}: StackProps) {
  return (
    <Tag
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: `var(--s-${gap})`,
        alignItems: align,
        justifyContent: justify,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

type InlineProps = StackProps & { wrap?: boolean };

/** Horizontal flex layout. */
export function Inline({
  gap = 3,
  align = 'center',
  justify,
  wrap = false,
  as: Tag = 'div',
  children,
  style,
  className,
}: InlineProps) {
  return (
    <Tag
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'row',
        flexWrap: wrap ? 'wrap' : 'nowrap',
        gap: `var(--s-${gap})`,
        alignItems: align,
        justifyContent: justify,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
