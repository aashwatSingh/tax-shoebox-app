type Props = {
  width?: string | number;
  height?: string | number;
};

/** Matches the shape of the content it replaces — never a generic spinner. */
export function Skeleton({ width = '100%', height = 16 }: Props) {
  return (
    <div
      className="ts-skeleton"
      aria-hidden="true"
      style={{
        width,
        height,
      }}
    />
  );
}
