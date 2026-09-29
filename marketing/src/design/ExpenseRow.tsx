import { Money } from './Money';
import { ReceiptThumb, OcrStatus } from './ReceiptThumb';
import { CategoryPill } from './CategoryPill';
import { Text } from './Text';

export type ExpenseRowData = {
  id: string;
  txnDate: string | null; // ISO yyyy-mm-dd
  vendor: string | null;
  totalCents: number | null;
  categoryName: string | null;
  categoryLine: string | null;
  thumbnailUrl: string | null;
  ocrStatus: OcrStatus;
  isBusiness: boolean;
};

type Props = {
  row: ExpenseRowData;
  selected: boolean;
  onToggleSelect: (id: string, shiftKey: boolean) => void;
  onOpen: (id: string) => void;
  style?: React.CSSProperties;
};

const ROW_HEIGHT = 64;

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export { ROW_HEIGHT };

export function ExpenseRow({ row, selected, onToggleSelect, onOpen, style }: Props) {
  return (
    <div
      className="ts-expense-row"
      style={{ height: ROW_HEIGHT, ...style }}
      data-selected={selected || undefined}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => onToggleSelect(row.id, (e.nativeEvent as MouseEvent).shiftKey)}
        aria-label={`Select ${row.vendor ?? 'receipt'}`}
        style={{ marginRight: 'var(--s-3)' }}
      />
      <div style={{ width: 56, flexShrink: 0 }}>
        <Text variant="small" color="muted">
          {formatDate(row.txnDate)}
        </Text>
      </div>
      <ReceiptThumb
        src={row.thumbnailUrl}
        alt={`Receipt from ${row.vendor ?? 'unknown vendor'}`}
        status={row.ocrStatus}
        size={40}
      />
      <button
        type="button"
        onClick={() => onOpen(row.id)}
        className="ts-expense-row-vendor"
      >
        {row.vendor ?? 'Unnamed receipt'}
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>
        {row.categoryName ? (
          <CategoryPill name={row.categoryName} scheduleCLine={row.categoryLine} />
        ) : (
          <Text variant="caption" color="faint">
            Uncategorized
          </Text>
        )}
      </div>
      {/* Always reserve the slot so the category column lines up whether or
          not a row is marked personal. */}
      <div style={{ width: 64, flexShrink: 0 }}>
        {!row.isBusiness && (
          <Text variant="caption" color="faint">
            Personal
          </Text>
        )}
      </div>
      <div style={{ width: 96, textAlign: 'right', flexShrink: 0 }}>
        {row.totalCents != null ? (
          <Money cents={row.totalCents} />
        ) : (
          <Text variant="small" color="faint">
            —
          </Text>
        )}
      </div>
    </div>
  );
}
