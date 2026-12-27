import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alert } from '@/lib/alert';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useReceipt } from '@/hooks/useReceipt';
import {
  deleteReceipt,
  retryOcr,
  updateReceipt,
} from '@/lib/receipts';
import { deleteReceiptImage } from '@/lib/storage';
import { Button } from '@/components/Button';
import { HeaderBar } from '@/components/HeaderBar';
import { StatusBadge } from '@/components/StatusBadge';
import { MoneyInput } from '@/components/MoneyInput';
import { FieldRow } from '@/components/FieldRow';
import { SignedImage } from '@/components/SignedImage';
import {
  formatMoney,
  formatShortDate,
  toLocalISODate,
} from '@/lib/format';
import { scanState } from '@/lib/ocr';
import { isInDollars } from '@/lib/scheduleC';
import { colors, radii, spacing, type } from '@/theme/colors';

/**
 * Receipt detail. Three modes auto-flip based on OCR state:
 *   - processing  : show "we're reading it" loading shell
 *   - failed      : show error + retry button
 *   - done|manual : full editable form
 *
 * Edits debounce-save 800ms after the last keystroke. Category changes
 * fire a "learning" save that also writes to vendor_cache.
 */
export default function ReceiptDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { receipt, lineItems, loading, refetch } = useReceipt(id);

  // Local draft state (kept in sync with server via debounced saves)
  const [vendor, setVendor] = useState('');
  const [notes, setNotes] = useState('');
  const [totalCents, setTotalCents] = useState<number | null>(null);
  const [taxCents, setTaxCents] = useState<number | null>(null);
  const [txnDate, setTxnDate] = useState<string | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // A scan that never finishes sends no update, so check the clock while waiting.
  const scan = receipt ? scanState(receipt, now) : 'idle';
  useEffect(() => {
    if (scan !== 'reading') return;
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [scan]);

  // Hydrate the form from server state
  useEffect(() => {
    if (!receipt) return;
    setVendor(receipt.vendor ?? '');
    setNotes(receipt.notes ?? '');
    setTotalCents(receipt.total_cents);
    setTaxCents(receipt.tax_cents);
    setTxnDate(receipt.txn_date);
    // Only when the saved row changes, so typing isn't reset on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt?.id, receipt?.updated_at]);

  // Save text and money fields shortly after typing stops, or right away when
  // the screen closes first.
  const pendingSave = useRef<(() => void) | null>(null);
  useEffect(() => () => pendingSave.current?.(), []);
  useEffect(() => {
    if (!receipt) return;
    const save = () => {
      pendingSave.current = null;
      const patch: Record<string, unknown> = {};
      if (vendor !== (receipt.vendor ?? '')) patch.vendor = vendor;
      if (notes !== (receipt.notes ?? '')) patch.notes = notes;
      if (totalCents !== receipt.total_cents) patch.total_cents = totalCents;
      if (taxCents !== receipt.tax_cents) patch.tax_cents = taxCents;
      // The screen asks for dollars, so a new total is in dollars. The old tax
      // is still in the other currency, so it can't stay next to it.
      if (!isInDollars(receipt) && patch.total_cents != null) {
        patch.currency = 'USD';
        if (!('tax_cents' in patch)) patch.tax_cents = null;
      }
      if (Object.keys(patch).length === 0) return;
      updateReceipt(receipt.id, patch).catch((e) =>
        console.warn('Save failed:', e),
      );
    };
    pendingSave.current = save;
    const handle = setTimeout(save, 800);
    return () => clearTimeout(handle);
  }, [vendor, notes, totalCents, taxCents, receipt]);

  if (loading || !receipt) {
    return (
      <SafeAreaView
        edges={['top']}
        style={{ flex: 1, backgroundColor: colors.paper }}
      >
        <HeaderBar title="" back />
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator color={colors.ink} />
        </View>
      </SafeAreaView>
    );
  }

  const isProcessing = scan === 'reading';
  const isFailed = scan === 'needs_retry' || scan === 'needs_details';

  const handleDelete = () => {
    alert(
      'Delete this receipt?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              if (receipt.image_path) {
                await deleteReceiptImage(receipt.image_path).catch(() => {});
              }
              if (receipt.thumbnail_path) {
                await deleteReceiptImage(receipt.thumbnail_path).catch(() => {});
              }
              await deleteReceipt(receipt.id);
              router.back();
            } catch (e: any) {
              alert('Delete failed', e.message);
            }
          },
        },
      ],
    );
  };

  const handlePickCategory = () => {
    router.push({
      pathname: '/category-picker',
      params: { receiptId: receipt.id },
    });
  };

  const handleRetry = async () => {
    try {
      await retryOcr(receipt.id);
    } catch (e: any) {
      alert('Retry failed', e.message);
    } finally {
      refetch();
    }
  };

  const handleDateToggle = () => {
    // Simple toggle: today/yesterday/clear. A real date picker comes in v0.2
    // (it adds a native dependency we don't need yet).
    alert(
      'Set date',
      undefined,
      [
        {
          text: 'Today',
          onPress: () => {
            const today = toLocalISODate();
            setTxnDate(today);
            updateReceipt(receipt.id, { txn_date: today });
          },
        },
        {
          text: 'Yesterday',
          onPress: () => {
            const d = new Date();
            d.setDate(d.getDate() - 1);
            const yesterday = toLocalISODate(d);
            setTxnDate(yesterday);
            updateReceipt(receipt.id, { txn_date: yesterday });
          },
        },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            setTxnDate(null);
            updateReceipt(receipt.id, { txn_date: null });
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow={
          receipt.ocr_provider
            ? `READ BY ${receipt.ocr_provider.toUpperCase()}`
            : 'RECEIPT'
        }
        title={receipt.vendor || 'Untitled'}
        back
        rightSlot={<StatusBadge status={receipt.ocr_status} small />}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl * 2,
          gap: spacing.lg,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Image viewer */}
        {receipt.image_path && (
          <Pressable
            onPress={() => setImageOpen((v) => !v)}
            style={({ pressed }) => ({
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <SignedImage
              path={receipt.image_path}
              containerStyle={{
                width: '100%',
                aspectRatio: imageOpen ? 3 / 4 : 5 / 1,
                borderRadius: radii.lg,
                borderWidth: 1,
                borderColor: colors.rule,
              }}
              contentFit={imageOpen ? 'contain' : 'cover'}
            />
            <Text
              style={[
                type.bodySmall,
                {
                  color: colors.inkFaint,
                  textAlign: 'center',
                  marginTop: spacing.xs,
                },
              ]}
            >
              {imageOpen ? 'Tap to collapse' : 'Tap to expand'}
            </Text>
          </Pressable>
        )}

        {/* Failed banner with retry */}
        {isFailed && (
          <View
            style={{
              padding: spacing.md,
              backgroundColor: colors.danger + '15',
              borderColor: colors.danger + '40',
              borderWidth: 1,
              borderRadius: radii.md,
              gap: spacing.sm,
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: '600' }}>
              Couldn't read this receipt
            </Text>
            <Text style={[type.bodySmall, { color: colors.inkSoft }]}>
              {receipt.ocr_error ??
                (scan === 'needs_retry'
                  ? 'You can fill the fields below manually, or retry the scan.'
                  : "There's no photo to read. Please fill in the fields below.")}
            </Text>
            {scan === 'needs_retry' && (
              <Button
                label="Retry scan"
                variant="secondary"
                onPress={handleRetry}
              />
            )}
          </View>
        )}

        {/* Processing banner */}
        {isProcessing && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              padding: spacing.md,
              backgroundColor: colors.warning + '15',
              borderColor: colors.warning + '40',
              borderWidth: 1,
              borderRadius: radii.md,
              gap: spacing.md,
            }}
          >
            <ActivityIndicator color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.warning, fontWeight: '600' }}>
                Reading the receipt…
              </Text>
              <Text style={[type.bodySmall, { color: colors.inkSoft }]}>
                Vendor, total, and date will appear in a moment.
              </Text>
            </View>
          </View>
        )}

        {/* Editable fields */}
        <View style={{ gap: spacing.md }}>
          {/* Vendor */}
          <View>
            <Text
              style={[
                type.label,
                { color: colors.inkSoft, marginBottom: spacing.xs },
              ]}
            >
              VENDOR
            </Text>
            <TextInput
              value={vendor}
              onChangeText={setVendor}
              placeholder="Where did you spend this?"
              placeholderTextColor={colors.inkFaint}
              style={{
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.md,
                padding: spacing.md,
                color: colors.ink,
                fontSize: 16,
              }}
            />
          </View>

          {/* Another currency: ask for the dollar amount */}
          {!isInDollars(receipt) && receipt.total_cents != null && (
            <Text style={[type.bodySmall, { color: colors.warning }]}>
              This receipt is for{' '}
              {formatMoney(receipt.total_cents, receipt.currency ?? 'USD')} (
              {receipt.currency}), so it isn't in your totals yet. Enter the
              total in US dollars to include it.
            </Text>
          )}

          {/* Money pair */}
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <MoneyInput
                label="TOTAL"
                valueCents={totalCents}
                onChangeCents={setTotalCents}
              />
            </View>
            <View style={{ flex: 1 }}>
              <MoneyInput
                label="TAX"
                valueCents={taxCents}
                onChangeCents={setTaxCents}
              />
            </View>
          </View>

          {/* Date */}
          <FieldRow
            label="DATE"
            value={txnDate ? formatShortDate(txnDate) : null}
            placeholder="Tap to set"
            onPress={handleDateToggle}
          />

          {/* Category */}
          <FieldRow
            label="CATEGORY"
            value={
              receipt.category_name
                ? receipt.category_line
                  ? `${receipt.category_name}  ·  Line ${receipt.category_line}`
                  : receipt.category_name
                : null
            }
            placeholder="Pick a Schedule C category"
            onPress={handlePickCategory}
          />

          {/* Notes */}
          <View>
            <Text
              style={[
                type.label,
                { color: colors.inkSoft, marginBottom: spacing.xs },
              ]}
            >
              NOTES
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional — what was this for?"
              placeholderTextColor={colors.inkFaint}
              multiline
              style={{
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.md,
                padding: spacing.md,
                color: colors.ink,
                fontSize: 16,
                minHeight: 80,
                textAlignVertical: 'top',
              }}
            />
          </View>
        </View>

        {/* Line items */}
        {lineItems.length > 0 && (
          <View>
            <Text
              style={[
                type.label,
                {
                  color: colors.inkSoft,
                  marginBottom: spacing.sm,
                  paddingHorizontal: spacing.xs,
                },
              ]}
            >
              LINE ITEMS · {lineItems.length}
            </Text>
            <View
              style={{
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.lg,
                overflow: 'hidden',
              }}
            >
              {lineItems.map((li, i) => (
                <View
                  key={li.id}
                  style={{
                    flexDirection: 'row',
                    padding: spacing.md,
                    borderBottomWidth: i < lineItems.length - 1 ? 1 : 0,
                    borderBottomColor: colors.rule,
                    gap: spacing.md,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink, fontSize: 14 }}>
                      {li.description || 'Item'}
                    </Text>
                    {li.quantity != null && li.quantity !== 1 ? (
                      <Text
                        style={[
                          type.bodySmall,
                          { color: colors.inkFaint, marginTop: 2 },
                        ]}
                      >
                        Qty {li.quantity}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 14,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {formatMoney(li.total_cents)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Actions */}
        <View style={{ marginTop: spacing.md, gap: spacing.md }}>
          <Button
            label="Delete receipt"
            variant="secondary"
            onPress={handleDelete}
            fullWidth
          />
        </View>

        {/* Tiny metadata footer */}
        <Text
          style={{
            color: colors.inkFaint,
            fontSize: 11,
            textAlign: 'center',
            marginTop: spacing.lg,
          }}
        >
          ID {receipt.id.slice(0, 8)} · created{' '}
          {formatShortDate(receipt.created_at.slice(0, 10))}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
