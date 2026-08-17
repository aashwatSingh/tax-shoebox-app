import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useIncome } from '@/hooks/useIncome';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { formatMoney, formatShortDate } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function IncomeListScreen() {
  const router = useRouter();
  const { entries, loading, refetch } = useIncome();

  const total = entries.reduce((sum, e) => sum + e.amount_cents, 0);

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow="INCOME"
        title={formatMoney(total)}
        back
        rightSlot={
          <Pressable
            onPress={() => router.push('/income/new')}
            hitSlop={12}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Text style={[type.label, { color: colors.stamp }]}>+ Add</Text>
          </Pressable>
        }
      />

      <FlatList
        data={entries}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.sm,
        }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={refetch}
            tintColor={colors.ink}
          />
        }
        ListEmptyComponent={
          loading ? null : (
            <EmptyState
              title="No income logged"
              description="Add your 1099 income, invoices, and cash payments. They'll feed your Schedule C automatically."
              action={
                <Button
                  label="Log income"
                  onPress={() => router.push('/income/new')}
                />
              }
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/income/${item.id}`)}
            style={({ pressed }) => ({
              backgroundColor: colors.paperElevated,
              borderColor: colors.rule,
              borderWidth: 1,
              borderRadius: radii.lg,
              padding: spacing.md,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text
                style={[type.h2, { color: colors.ink, flex: 1 }]}
                numberOfLines={1}
              >
                {item.source_name}
              </Text>
              <Text
                style={{
                  color: colors.success,
                  fontSize: 16,
                  fontWeight: '600',
                  fontVariant: ['tabular-nums'],
                }}
              >
                +{formatMoney(item.amount_cents)}
              </Text>
            </View>
            <Text
              style={[
                type.bodySmall,
                { color: colors.inkFaint, marginTop: 2 },
              ]}
            >
              {sourceTypeLabel(item.source_type)} ·{' '}
              {formatShortDate(item.received_date)}
            </Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

function sourceTypeLabel(t: string): string {
  switch (t) {
    case '1099_nec':
      return '1099-NEC';
    case '1099_k':
      return '1099-K';
    case 'invoice':
      return 'Invoice';
    case 'cash':
      return 'Cash';
    default:
      return 'Other';
  }
}
