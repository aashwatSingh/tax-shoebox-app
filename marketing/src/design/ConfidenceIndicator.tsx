import { Text } from './Text';
import { Inline } from './Layout';

type Props = {
  confidence: number; // 0-1
  label?: string;
};

/**
 * Low confidence gets an icon AND a label, never color alone — brief §9.
 */
export function ConfidenceIndicator({ confidence, label }: Props) {
  const isLow = confidence < 0.7;
  const text = label ?? (isLow ? 'Needs review' : 'Confirmed');

  return (
    <Inline gap={2}>
      {isLow ? (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path
            d="M7 1L13 12H1L7 1Z"
            stroke="var(--warning-text)"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M7 5.5V8" stroke="var(--warning-text)" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="7" cy="10" r="0.75" fill="var(--warning-text)" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <circle cx="7" cy="7" r="6" stroke="var(--positive)" strokeWidth="1.3" />
          <path d="M4.5 7L6.2 8.7L9.5 5" stroke="var(--positive)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <Text variant="caption" color={isLow ? 'warning' : 'positive'}>
        {text}
      </Text>
    </Inline>
  );
}
