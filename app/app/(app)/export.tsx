import { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alert } from '@/lib/alert';
import { useLocalSearchParams } from 'expo-router';
import { useDashboard } from '@/hooks/useDashboard';
import { useIncome } from '@/hooks/useIncome';
import { useSubscription } from '@/hooks/useSubscription';
import { hasPro } from '@/lib/subscription';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { YearSelector } from '@/components/YearSelector';
import { SummaryRow } from '@/components/SummaryRow';
import {
  buildReceiptsCSV,
  generateAndShareScheduleCPDF,
  shareCSV,
} from '@/lib/export';
import { foreignCurrencyNote } from '@/lib/scheduleC';
import { useRouter } from 'expo-router';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function ExportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ year?: string }>();
  const initialYear = params.year ? parseInt(params.year, 10) : new Date().getFullYear();
  const [year, setYear] = useState(initialYear);
  const [working, setWorking] = useState<'pdf' | 'csv' | null>(null);

  const { receipts, summary, loading } = useDashboard(year);
  const { entries: income } = useIncome({ year });
  const { status } = useSubscription();
  const isPro = hasPro(status);

  const handlePDF = async () => {
    if (!summary) return;
    if (!isPro) {
      router.push('/paywall');
      return;
    }
    try {
      setWorking('pdf');
      await generateAndShareScheduleCPDF(summary, receipts, income);
    } catch (e: any) {
      alert('Export failed', e.message);
    } finally {
      setWorking(null);
    }
  };

  const handleCSV = async () => {
    if (!summary) return;
    if (!isPro) {
      router.push('/paywall');
      return;
    }
    try {
      setWorking('csv');
      const csv = buildReceiptsCSV(year, receipts, income);
      await shareCSV(`tax-shoebox-${year}.csv`, csv);
    } catch (e: any) {
      alert('Export failed', e.message);
    } finally {
      setWorking(null);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow="EXPORT"
        title="Year-end package"
        back
        rightSlot={<YearSelector year={year} onChange={setYear} />}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.lg,
        }}
      >
        {/* What's included card */}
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
            INCLUDED IN {year} EXPORT
          </Text>

          {loading ? (
            <ActivityIndicator color={colors.ink} />
          ) : summary ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={[type.body, { color: colors.ink }]}>
                  Income entries
                </Text>
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: 16,
                    fontWeight: '600',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {income.length}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: spacing.sm,
                }}
              >
                <Text style={[type.body, { color: colors.ink }]}>
                  Business receipts
                </Text>
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: 16,
                    fontWeight: '600',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {receipts.filter((r) => r.is_business).length}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: spacing.sm,
                }}
              >
                <Text style={[type.body, { color: colors.ink }]}>
                  Schedule C lines covered
                </Text>
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: 16,
                    fontWeight: '600',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {summary.lines.length}
                </Text>
              </View>
              <SummaryRow
                label="Net profit"
                cents={summary.netProfitCents}
                emphasis="subtotal"
              />
              {summary.foreignCurrencyCount > 0 && (
                <Text style={[type.bodySmall, { color: colors.warning }]}>
                  {foreignCurrencyNote(summary.foreignCurrencyCount)}
                </Text>
              )}
            </>
          ) : null}
        </View>

        {/* PDF action */}
        <View style={{ gap: spacing.md }}>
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
              FOR YOUR ACCOUNTANT
            </Text>
            <Text
              style={{
                color: colors.ink,
                fontSize: 20,
                fontWeight: '600',
                fontFamily: 'Georgia',
                marginTop: spacing.xs,
              }}
            >
              Schedule C summary PDF
            </Text>
            <Text
              style={[
                type.body,
                { color: colors.inkSoft, marginTop: spacing.sm },
              ]}
            >
              A one-page printable summary mirroring Schedule C structure —
              income, deductions by line, net profit. Hand it to your CPA in
              January and you're done.
            </Text>
            <Button
              label={isPro ? 'Generate PDF' : 'Unlock with Pro'}
              onPress={handlePDF}
              loading={working === 'pdf'}
              fullWidth
              style={{ marginTop: spacing.md }}
            />
          </View>

          {/* CSV action */}
          <View
            style={{
              backgroundColor: colors.paperElevated,
              borderColor: colors.rule,
              borderWidth: 1,
              borderRadius: radii.lg,
              padding: spacing.lg,
            }}
          >
            <Text style={[type.label, { color: colors.inkSoft }]}>
              FOR DIY FILERS
            </Text>
            <Text
              style={{
                color: colors.ink,
                fontSize: 20,
                fontWeight: '600',
                fontFamily: 'Georgia',
                marginTop: spacing.xs,
              }}
            >
              Full data CSV
            </Text>
            <Text
              style={[
                type.body,
                { color: colors.inkSoft, marginTop: spacing.sm },
              ]}
            >
              Every income entry and receipt as a flat spreadsheet you can
              import into TurboTax, FreshBooks, or open in Excel.
            </Text>
            <Button
              label={isPro ? 'Generate CSV' : 'Unlock with Pro'}
              variant="secondary"
              onPress={handleCSV}
              loading={working === 'csv'}
              fullWidth
              style={{ marginTop: spacing.md }}
            />
          </View>
        </View>

        <Text
          style={{
            color: colors.inkFaint,
            fontSize: 11,
            textAlign: 'center',
            marginTop: spacing.lg,
          }}
        >
          The export is a working summary, not an official IRS form. Always
          double-check with your accountant before filing.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
