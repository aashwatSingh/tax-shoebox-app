import { useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useDashboard } from '@/hooks/useDashboard';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { YearSelector } from '@/components/YearSelector';
import { MonthlyChart } from '@/components/MonthlyChart';
import { SummaryRow } from '@/components/SummaryRow';
import { EmptyState } from '@/components/EmptyState';
import { monthlyTotals, deductibilityNote, foreignCurrencyNote } from '@/lib/scheduleC';
import { formatMoney } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function DashboardScreen() {
  const router = useRouter();
  const [year, setYear] = useState(new Date().getFullYear());
  const { receipts, summary, loading, error, refetch } = useDashboard(year);

  const monthly = summary ? monthlyTotals(receipts, year) : new Array(12).fill(0);
  const isEmpty =
    !loading &&
    summary &&
    summary.totalDeductionsCents === 0 &&
    summary.foreignCurrencyCount === 0 &&
    summary.grossIncomeCents === 0;

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow="DASHBOARD"
        title="Tax Year"
        rightSlot={<YearSelector year={year} onChange={setYear} />}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl * 2,
          gap: spacing.lg,
        }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={refetch}
            tintColor={colors.ink}
          />
        }
      >
        {loading ? (
          <View
            style={{
              paddingVertical: spacing.xxl,
              alignItems: 'center',
            }}
          >
            <ActivityIndicator color={colors.ink} />
          </View>
        ) : error ? (
          <EmptyState
            title="Couldn't load dashboard"
            description={error.message}
            action={
              <Button label="Try again" variant="secondary" onPress={refetch} />
            }
          />
        ) : isEmpty ? (
          <EmptyState
            title={`Nothing yet for ${year}`}
            description="Once you log income and capture some receipts, this dashboard will show your year-to-date Schedule C summary."
            action={
              <Button
                label="Capture a receipt"
                onPress={() => router.push('/capture')}
              />
            }
          />
        ) : summary ? (
          <>
            {/* Hero net profit card */}
            <View
              style={{
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.lg,
                padding: spacing.lg,
              }}
            >
              <Text style={[type.label, { color: colors.stamp }]}>
                NET PROFIT (LOSS) · LINE 31
              </Text>
              <Text
                style={{
                  color: colors.ink,
                  fontSize: 40,
                  fontWeight: '700',
                  fontFamily: 'Georgia',
                  letterSpacing: -0.8,
                  marginTop: spacing.sm,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatMoney(summary.netProfitCents)}
              </Text>
              <Text
                style={[
                  type.bodySmall,
                  { color: colors.inkSoft, marginTop: spacing.xs },
                ]}
              >
                Income minus all deductible expenses for {year}.
              </Text>
              {summary.foreignCurrencyCount > 0 && (
                <Text
                  style={[
                    type.bodySmall,
                    { color: colors.warning, marginTop: spacing.sm },
                  ]}
                >
                  {foreignCurrencyNote(summary.foreignCurrencyCount)}
                </Text>
              )}
            </View>

            {/* Income / expense summary */}
            <View
              style={{
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.lg,
                padding: spacing.lg,
              }}
            >
              <Text
                style={[
                  type.label,
                  { color: colors.inkSoft, marginBottom: spacing.sm },
                ]}
              >
                THE YEAR IN NUMBERS
              </Text>

              <SummaryRow
                label="Gross income"
                cents={summary.grossIncomeCents}
                hint="Schedule C line 1"
              />
              <SummaryRow
                label="Total expenses"
                cents={summary.totalDeductionsCents}
                hint="From your receipts"
              />
              <SummaryRow
                label="Vehicle / mileage"
                cents={summary.vehicleDeductionCents}
                hint="Standard mileage rate × business miles"
              />
              <SummaryRow
                label="Net profit"
                cents={summary.netProfitCents}
                emphasis="total"
              />
            </View>

            {/* Monthly trend */}
            <View
              style={{
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.lg,
                padding: spacing.lg,
              }}
            >
              <Text
                style={[
                  type.label,
                  { color: colors.inkSoft, marginBottom: spacing.md },
                ]}
              >
                MONTHLY EXPENSES · {year}
              </Text>
              <MonthlyChart values={monthly} />
            </View>

            {/* Schedule C line breakdown */}
            <View
              style={{
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.lg,
                padding: spacing.lg,
              }}
            >
              <Text
                style={[
                  type.label,
                  { color: colors.inkSoft, marginBottom: spacing.md },
                ]}
              >
                BY SCHEDULE C LINE
              </Text>

              {summary.lines.length === 0 ? (
                <Text style={[type.bodySmall, { color: colors.inkFaint }]}>
                  No expenses logged for this year yet.
                </Text>
              ) : (
                summary.lines.map((line, i) => {
                  const note = deductibilityNote(line.scheduleCLine);
                  const isPartial = line.deductibleCents !== line.grossCents;
                  return (
                    <View
                      key={line.scheduleCLine}
                      style={{
                        flexDirection: 'row',
                        paddingVertical: spacing.sm,
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderTopColor: colors.rule,
                        alignItems: 'flex-start',
                      }}
                    >
                      <View
                        style={{
                          width: 40,
                          paddingTop: 2,
                        }}
                      >
                        <Text
                          style={{
                            color: colors.inkFaint,
                            fontSize: 11,
                            fontWeight: '600',
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {line.scheduleCLine}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: colors.ink,
                            fontSize: 15,
                            fontWeight: '500',
                          }}
                        >
                          {line.lineDescription}
                        </Text>
                        <Text
                          style={[
                            type.bodySmall,
                            {
                              color: colors.inkFaint,
                              marginTop: 2,
                            },
                          ]}
                        >
                          {line.receiptCount} receipt
                          {line.receiptCount === 1 ? '' : 's'}
                          {note ? ` · ${note}` : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text
                          style={{
                            color: colors.ink,
                            fontSize: 15,
                            fontWeight: '600',
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {formatMoney(line.deductibleCents)}
                        </Text>
                        {isPartial && (
                          <Text
                            style={[
                              type.bodySmall,
                              {
                                color: colors.inkFaint,
                                marginTop: 2,
                                fontVariant: ['tabular-nums'],
                              },
                            ]}
                          >
                            of {formatMoney(line.grossCents)}
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* Action row */}
            <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
              <Button
                label="Log income"
                variant="secondary"
                onPress={() => router.push('/income/new')}
                fullWidth
              />
              <Button
                label="Export Schedule C"
                onPress={() =>
                  router.push({ pathname: '/export', params: { year } })
                }
                fullWidth
              />
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
