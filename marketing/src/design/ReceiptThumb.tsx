import { CSSProperties } from 'react';
import { Skeleton } from './Skeleton';

export type OcrStatus = 'pending' | 'processing' | 'done' | 'failed' | 'manual';

type Props = {
  src: string | null;
  alt: string;
  status?: OcrStatus;
  size?: number;
  onClick?: () => void;
};

const STATUS_LABEL: Record<OcrStatus, string> = {
  pending: 'Queued',
  processing: 'Reading…',
  done: 'Read',
  failed: 'Failed',
  manual: 'Manual',
};

export function ReceiptThumb({ src, alt, status, size = 64, onClick }: Props) {
  const frameStyle: CSSProperties = {
    position: 'relative',
    width: size,
    height: size,
    borderRadius: 'var(--radius)',
    overflow: 'hidden',
    border: '1px solid var(--line)',
    flexShrink: 0,
    padding: 0,
    background: 'var(--bg-sunk)',
  };

  const content = (
    <>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Skeleton width={size} height={size} radius="input" />
      )}
      {status && status !== 'done' && (
        <span
          style={{
            position: 'absolute',
            bottom: 2,
            left: 2,
            right: 2,
            fontSize: '0.5625rem',
            fontWeight: 600,
            textAlign: 'center',
            padding: '2px 4px',
            borderRadius: 4,
            background:
              status === 'failed'
                ? 'var(--negative)'
                : 'color-mix(in oklch, var(--text) 78%, transparent)',
            color: status === 'failed' ? 'var(--on-negative)' : 'var(--bg)',
          }}
        >
          {STATUS_LABEL[status]}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} style={{ ...frameStyle, cursor: 'pointer' }}>
        {content}
      </button>
    );
  }
  return <div style={frameStyle}>{content}</div>;
}
