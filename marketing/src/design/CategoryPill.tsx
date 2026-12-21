type Props = {
  name: string;
  scheduleCLine?: string | null;
  onClick?: () => void;
};

/** An outlined mono tag. */
export function CategoryPill({ name, scheduleCLine, onClick }: Props) {
  const content = (
    <>
      {name}
      {scheduleCLine && (
        <span style={{ color: 'var(--text-faint)', marginLeft: 6 }}>· Line {scheduleCLine}</span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="ts-pill" style={{ cursor: 'pointer' }}>
        {content}
      </button>
    );
  }
  return <span className="ts-pill">{content}</span>;
}
