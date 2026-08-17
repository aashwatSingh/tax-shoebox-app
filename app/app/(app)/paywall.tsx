import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  getProducts,
  hasPro,
  ProductOption,
  purchase,
  restorePurchases,
} from '@/lib/subscription';
import { useSubscription } from '@/hooks/useSubscription';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { colors, radii, spacing, type } from '@/theme/colors';

const FEATURES: Array<{ headline: string; detail: string }> = [
  {
    headline: 'Unlimited receipts',
    detail: 'Capture every expense — no monthly cap, no surprise paywall.',
  },
  {
    headline: 'Schedule C export',
    detail: 'PDF and CSV exports your accountant or CPA software will love.',
  },
  {
    headline: 'Smart categorization',
    detail:
      'Vendors auto-classify into the right Schedule C line. The more you use it, the smarter it gets.',
  },
  {
    headline: 'Mileage tracking',
    detail: 'Background trip detection and standard-mileage-rate deductions.',
    // (Coming in v0.2 — listed here so the paywall accurately reflects roadmap.)
  },
  {
    headline: 'Year-round, audit-ready',
    detail:
      'Receipts and substantiation kept together so you can survive an audit without panic.',
  },
];

export default function PaywallScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [working, setWorking] = useState<'purchase' | 'restore' | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const { status } = useSubscription();

  useEffect(() => {
    getProducts()
      .then((opts) => {
        setProducts(opts);
        // Default-select the yearly product (better deal, higher LTV)
        const yearly = opts.find((p) => p.periodLabel.includes('year'));
        setSelected(yearly?.productId ?? opts[0]?.productId ?? null);
      })
      .finally(() => setLoadingProducts(false));
  }, []);

  // If user is already pro, dismiss
  useEffect(() => {
    if (hasPro(status)) {
      router.back();
    }
  }, [status, router]);

  const handlePurchase = async () => {
    if (!selected) return;
    try {
      setWorking('purchase');
      const next = await purchase(selected);
      if (hasPro(next)) {
        router.back();
      } else {
        Alert.alert(
          'Purchase incomplete',
          "We didn't see the entitlement come through. If you were charged, tap Restore.",
        );
      }
    } catch (e: any) {
      // User-cancelled errors are silent
      if (e?.userCancelled || e?.code === '1') return;
      Alert.alert('Purchase failed', e.message ?? 'Please try again.');
    } finally {
      setWorking(null);
    }
  };

  const handleRestore = async () => {
    try {
      setWorking('restore');
      const next = await restorePurchases();
      if (hasPro(next)) {
        Alert.alert('Welcome back', 'Your subscription has been restored.');
        router.back();
      } else {
        Alert.alert(
          'No prior subscription found',
          "We couldn't find an active subscription on this Apple ID.",
        );
      }
    } catch (e: any) {
      Alert.alert('Restore failed', e.message);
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
        eyebrow="UPGRADE"
        title="Tax Shoebox Pro"
        rightSlot={
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Text style={[type.label, { color: colors.inkSoft }]}>Close</Text>
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.lg,
        }}
      >
        {/* Hero */}
        <View>
          <Text
            style={{
              color: colors.ink,
              fontSize: 28,
              fontWeight: '600',
              fontFamily: 'Georgia',
              letterSpacing: -0.4,
            }}
          >
            All your receipts.{'\n'}One Schedule C, ready in January.
          </Text>
          <Text
            style={[
              type.body,
              { color: colors.inkSoft, marginTop: spacing.md },
            ]}
          >
            Free for 7 days. Cancel anytime in Settings → Apple ID.
          </Text>
        </View>

        {/* Features */}
        <View
          style={{
            backgroundColor: colors.paperElevated,
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.lg,
            padding: spacing.lg,
          }}
        >
          {FEATURES.map((f, i) => (
            <View
              key={f.headline}
              style={{
                flexDirection: 'row',
                paddingVertical: spacing.sm,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: colors.rule,
                gap: spacing.md,
                alignItems: 'flex-start',
              }}
            >
              <Text
                style={{
                  color: colors.stamp,
                  fontSize: 18,
                  marginTop: 1,
                }}
              >
                ✓
              </Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: 15,
                    fontWeight: '600',
                  }}
                >
                  {f.headline}
                </Text>
                <Text
                  style={[
                    type.bodySmall,
                    { color: colors.inkSoft, marginTop: 2 },
                  ]}
                >
                  {f.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Product picker */}
        {loadingProducts ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
            <ActivityIndicator color={colors.ink} />
          </View>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {products.map((p) => {
              const isSelected = selected === p.productId;
              const isYearly = p.periodLabel.includes('year');
              return (
                <Pressable
                  key={p.productId}
                  onPress={() => setSelected(p.productId)}
                  style={({ pressed }) => ({
                    backgroundColor: isSelected
                      ? colors.ink
                      : colors.paperElevated,
                    borderColor: isSelected ? colors.ink : colors.rule,
                    borderWidth: 2,
                    borderRadius: radii.lg,
                    padding: spacing.lg,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  <View>
                    <Text
                      style={{
                        color: isSelected ? colors.paper : colors.ink,
                        fontSize: 17,
                        fontWeight: '600',
                      }}
                    >
                      {p.title}
                      {isYearly ? (
                        <Text
                          style={{
                            color: isSelected ? colors.stampSoft : colors.stamp,
                            fontSize: 12,
                            fontWeight: '700',
                            letterSpacing: 0.5,
                          }}
                        >
                          {'   BEST VALUE'}
                        </Text>
                      ) : null}
                    </Text>
                    <Text
                      style={{
                        color: isSelected ? colors.paper + 'AA' : colors.inkFaint,
                        fontSize: 13,
                        marginTop: 2,
                      }}
                    >
                      {p.periodLabel}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: isSelected ? colors.paper : colors.ink,
                      fontSize: 22,
                      fontWeight: '700',
                      fontVariant: ['tabular-nums'],
                      fontFamily: 'Georgia',
                    }}
                  >
                    {p.priceString}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <Button
          label="Start free trial"
          onPress={handlePurchase}
          loading={working === 'purchase'}
          disabled={!selected || loadingProducts}
          fullWidth
          size="lg"
        />

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.lg }}>
          <Pressable
            onPress={handleRestore}
            disabled={working === 'restore'}
            hitSlop={8}
          >
            <Text style={[type.bodySmall, { color: colors.inkSoft, fontWeight: '600' }]}>
              {working === 'restore' ? 'Restoring…' : 'Restore purchases'}
            </Text>
          </Pressable>
          <Text style={[type.bodySmall, { color: colors.inkFaint }]}>·</Text>
          <Pressable
            onPress={() => Linking.openURL('https://taxshoebox.com/terms')}
            hitSlop={8}
          >
            <Text style={[type.bodySmall, { color: colors.inkSoft, fontWeight: '600' }]}>
              Terms
            </Text>
          </Pressable>
          <Text style={[type.bodySmall, { color: colors.inkFaint }]}>·</Text>
          <Pressable
            onPress={() => Linking.openURL('https://taxshoebox.com/privacy')}
            hitSlop={8}
          >
            <Text style={[type.bodySmall, { color: colors.inkSoft, fontWeight: '600' }]}>
              Privacy
            </Text>
          </Pressable>
        </View>

        <Text
          style={{
            color: colors.inkFaint,
            fontSize: 11,
            textAlign: 'center',
            lineHeight: 16,
          }}
        >
          Subscription auto-renews unless cancelled at least 24 hours before
          the end of the current period. Manage or cancel any time in Settings
          → Apple ID → Subscriptions. Charges to your Apple ID account at
          confirmation.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
