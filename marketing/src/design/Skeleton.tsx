type Props = {
  width?: string | number;
  height?: string | number;
  radius?: 'input' | 'card' | 'pill';
};

const RADIUS: Record<NonNullable<Props['radius']>, string> = {
  input: 'var(--radius)',
  card: 'var(--radius-lg)',
  pill: 'var(--radius-pill)',
};

/** Matches the shape of the content it replaces — never a generic spinner. */
export function Skeleton({ width = '100%', height = 16, radius = 'input' }: Props) {
  return (
    <div
      className="ts-skeleton"
      aria-hidden="true"
      style={{
        width,
        height,
        borderRadius: RADIUS[radius],
      }}
    />
  );
}
