import { useMemo } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useReceipts } from '@/hooks/useReceipts';
import { ReceiptCard } from '@/components/ReceiptCard';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/Button';
import { HeaderBar } from '@/components/HeaderBar';
import { TrialBanner } from '@/components/TrialBanner';
import { isInDollars } from '@/lib/scheduleC';
import { colors, radii, spacing, type } from '@/theme/colors';
import { ReceiptWithCategory } from '@/types/db';
import { formatMoney } from '@/lib/format';

type Section = {
  monthKey: string; // "2026-04"
  monthLabel: string; // "April 2026"
  totalCents: number;
  receipts: ReceiptWithCategory[];
};

export default function ReceiptsScreen() {
  const router = useRouter();
  const { receipts, loading, refreshing, error, refetch } = useReceipts();

  const sections = useMemo(() => groupByMonth(receipts), [receipts]);

  const yearTotal = useMemo(() => {
    const thisYear = new Date().getFullYear();
    return receipts
      .filter(
        (r) =>
          r.is_business &&
          // Compared as text: new Date('2026-01-01') is still 2025 in the US
          r.txn_date?.startsWith(`${thisYear}-`) &&
          isInDollars(r),
      )
      .reduce((sum, r) => sum + (r.total_cents ?? 0), 0);
  }, [receipts]);

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow={`${new Date().getFullYear()} · BUSINESS DEDUCTIONS`}
        title={formatMoney(yearTotal)}
      />

      <FlatList
        data={sections}
        keyExtractor={(s) => s.monthKey}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: 120, // room for FAB
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refetch}
            tintColor={colors.ink}
          />
        }
        ListHeaderComponent={
          <View style={{ marginBottom: spacing.md }}>
            <TrialBanner />
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ marginBottom: spacing.xl }}>
            <SectionHeader
              monthLabel={item.monthLabel}
              totalCents={item.totalCents}
              count={item.receipts.length}
            />
            <View style={{ gap: spacing.sm }}>
              {item.receipts.map((r) => (
                <ReceiptCard key={r.id} receipt={r} />
              ))}
            </View>
          </View>
        )}
        ListEmptyComponent={
          loading ? null : error ? (
            <EmptyState
              title="Couldn't load receipts"
              description={error.message}
              action={
                <Button label="Try again" variant="secondary" onPress={refetch} />
              }
            />
          ) : (
            <EmptyState
              title="No receipts yet"
              description="Snap your first business receipt to get started. We'll read it, categorize it, and file it for you."
              action={
                <Button
                  label="Capture a receipt"
                  onPress={() => router.push('/capture')}
                />
              }
            />
          )
        }
      />

      {/* Floating capture button */}
      <Pressable
        onPress={() => router.push('/capture')}
        style={({ pressed }) => ({
          position: 'absolute',
          right: spacing.lg,
          bottom: spacing.xl,
          height: 56,
          paddingHorizontal: spacing.lg,
          backgroundColor: colors.ink,
          borderRadius: radii.pill,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.2,
          shadowRadius: 8,
          elevation: 6,
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <Text style={{ color: colors.paper, fontSize: 22, lineHeight: 22 }}>+</Text>
        <Text
          style={{ color: colors.paper, fontSize: 15, fontWeight: '600' }}
        >
          Capture
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

function SectionHeader({
  monthLabel,
  totalCents,
  count,
}: {
  monthLabel: string;
  totalCents: number;
  count: number;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xs,
        marginBottom: spacing.sm,
      }}
    >
      <Text style={[type.label, { color: colors.inkSoft }]}>
        {monthLabel.toUpperCase()}
      </Text>
      <Text
        style={{
          color: colors.inkSoft,
          fontSize: 12,
          fontVariant: ['tabular-nums'],
        }}
      >
        {count} · {formatMoney(totalCents)}
      </Text>
    </View>
  );
}

function groupByMonth(receipts: ReceiptWithCategory[]): Section[] {
  const map = new Map<string, Section>();
  for (const r of receipts) {
    const date = r.txn_date ? new Date(`${r.txn_date}T00:00:00`) : new Date(r.created_at);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const label = date.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
    if (!map.has(key)) {
      map.set(key, {
        monthKey: key,
        monthLabel: label,
        totalCents: 0,
        receipts: [],
      });
    }
    const section = map.get(key)!;
    section.receipts.push(r);
    if (isInDollars(r)) section.totalCents += r.total_cents ?? 0;
  }
  return Array.from(map.values()).sort((a, b) =>
    a.monthKey < b.monthKey ? 1 : -1,
  );
}
