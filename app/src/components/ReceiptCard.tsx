import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ReceiptWithCategory } from '@/types/db';
import { formatMoney, formatShortDate } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme/colors';
import { SignedImage } from './SignedImage';
import { StatusBadge } from './StatusBadge';

type Props = {
  receipt: ReceiptWithCategory;
};

export function ReceiptCard({ receipt }: Props) {
  const router = useRouter();
  const isProcessing =
    receipt.ocr_status === 'pending' || receipt.ocr_status === 'processing';

  return (
    <Pressable
      onPress={() => router.push(`/receipt/${receipt.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        backgroundColor: colors.paperElevated,
        borderColor: colors.rule,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: spacing.md,
        gap: spacing.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <SignedImage
        path={receipt.thumbnail_path ?? receipt.image_path}
        containerStyle={{
          width: 56,
          height: 72,
          borderRadius: radii.md,
        }}
      />

      <View style={{ flex: 1, justifyContent: 'space-between' }}>
        <View>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: spacing.sm,
            }}
          >
            <Text
              style={[type.h2, { color: colors.ink, flex: 1 }]}
              numberOfLines={1}
            >
              {receipt.vendor || (isProcessing ? '…' : 'Untitled receipt')}
            </Text>
            <Text
              style={{
                color: colors.ink,
                fontSize: 16,
                fontWeight: '600',
                fontVariant: ['tabular-nums'],
              }}
            >
              {formatMoney(receipt.total_cents, receipt.currency ?? 'USD')}
            </Text>
          </View>

          <Text
            style={[
              type.bodySmall,
              { color: colors.inkSoft, marginTop: 2 },
            ]}
            numberOfLines={1}
          >
            {receipt.category_name ?? '—'}
            {receipt.category_line ? `  ·  Line ${receipt.category_line}` : ''}
          </Text>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={[type.bodySmall, { color: colors.inkFaint }]}>
            {formatShortDate(receipt.txn_date)}
          </Text>
          {receipt.ocr_status !== 'done' && (
            <StatusBadge status={receipt.ocr_status} small />
          )}
        </View>
      </View>
    </Pressable>
  );
}
