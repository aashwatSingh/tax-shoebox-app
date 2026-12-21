import { CSSProperties, ElementType, ReactNode } from 'react';

/** Spacing scale only — no arbitrary margins. */
export type Space = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

type RowProps = {
  gap?: Space;
  align?: CSSProperties['alignItems'];
  justify?: CSSProperties['justifyContent'];
  as?: ElementType;
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
};

type InlineProps = RowProps & { wrap?: boolean };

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
