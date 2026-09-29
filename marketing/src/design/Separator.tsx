type Props = {
  orientation?: 'horizontal' | 'vertical';
};

export function Separator({ orientation = 'horizontal' }: Props) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      style={
        orientation === 'horizontal'
          ? { height: 1, width: '100%', backgroundColor: 'var(--line)' }
          : { width: 1, alignSelf: 'stretch', backgroundColor: 'var(--line)' }
      }
    />
  );
}
