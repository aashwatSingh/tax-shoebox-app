import { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { colors, radii, spacing, type } from '@/theme/colors';

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'How does the receipt scanner work?',
    a: "When you take a photo of a receipt, we run it through OCR to extract the vendor, total, tax, and date. We then match the vendor against our category database — usually within a second or two. You can always edit any of the parsed fields by tapping into the receipt.",
  },
  {
    q: 'What if the OCR gets something wrong?',
    a: "Tap the receipt and edit any field — vendor, total, date, or category. When you change a category, we remember that decision for the next receipt from the same vendor. The more you use Tax Shoebox, the smarter it gets.",
  },
  {
    q: 'Can I forward emails too?',
    a: "Yes. From Account → Email forwarding, you'll get a unique address. Forward any receipt email to it (Amazon orders, Uber rides, Stripe receipts) and we'll file them automatically.",
  },
  {
    q: 'How does mileage tracking work?',
    a: "Once enabled, we use your phone's GPS to log trips automatically. Each morning you swipe to mark each trip as Business or Personal. We don't track your location continuously — only when motion is detected. Battery use is roughly 3% per day for typical driving.",
  },
  {
    q: 'Will you sell my data?',
    a: "No. Your receipts and financial data are yours. We never sell, share with advertisers, or use your data to train external models. The only third parties who see your data are the OCR provider (which processes a single image and discards it) and Apple/Stripe for payments.",
  },
  {
    q: 'What happens if I cancel?',
    a: "You keep access until the end of your current billing period. After that, your data stays in your account but new captures are read-only. Re-subscribe and everything is back instantly.",
  },
  {
    q: 'Can I export my data if I leave?',
    a: 'Yes — Account → Export gives you a CSV with everything you’ve ever captured. We never hold your data hostage.',
  },
  {
    q: 'What does the Schedule C summary include?',
    a: "Income totals (line 1), expenses broken down by Schedule C line, vehicle deduction from your tracked miles, and net profit. The PDF mirrors the structure of IRS Form 1040 Schedule C — your accountant will recognize it.",
  },
  {
    q: 'Is this a substitute for an accountant?',
    a: "For simple sole proprietors and side hustles, the export is often enough to file directly via TurboTax or H&R Block. For anything complex — depreciation, multi-state filings, payroll — we recommend handing the export to a CPA.",
  },
  {
    q: "How do I delete my account?",
    a: "Email support@taxshoebox.com from your registered address. We'll permanently delete your account and all data within 7 days. We retain a small audit log (just the deletion event itself) per legal requirements.",
  },
];

export default function HelpScreen() {
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar eyebrow="HELP" title="Common questions" back />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.md,
        }}
      >
        {FAQS.map((faq, i) => {
          const isOpen = expanded === i;
          return (
            <Pressable
              key={i}
              onPress={() => setExpanded(isOpen ? null : i)}
              style={({ pressed }) => ({
                backgroundColor: colors.paperElevated,
                borderColor: colors.rule,
                borderWidth: 1,
                borderRadius: radii.lg,
                padding: spacing.lg,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: spacing.md,
                }}
              >
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: 16,
                    fontWeight: '600',
                    flex: 1,
                  }}
                >
                  {faq.q}
                </Text>
                <Text
                  style={{
                    color: colors.inkFaint,
                    fontSize: 18,
                    marginTop: -2,
                    transform: [{ rotate: isOpen ? '90deg' : '0deg' }],
                  }}
                >
                  ›
                </Text>
              </View>
              {isOpen ? (
                <Text
                  style={[
                    type.body,
                    {
                      color: colors.inkSoft,
                      marginTop: spacing.md,
                      lineHeight: 22,
                    },
                  ]}
                >
                  {faq.a}
                </Text>
              ) : null}
            </Pressable>
          );
        })}

        {/* Contact */}
        <View
          style={{
            backgroundColor: colors.paperElevated,
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.lg,
            padding: spacing.lg,
            marginTop: spacing.lg,
          }}
        >
          <Text style={[type.label, { color: colors.stamp }]}>
            STILL STUCK?
          </Text>
          <Text
            style={[
              type.h2,
              { color: colors.ink, marginTop: spacing.xs },
            ]}
          >
            We answer every email.
          </Text>
          <Text
            style={[
              type.body,
              { color: colors.inkSoft, marginTop: spacing.sm },
            ]}
          >
            Average response time is under 4 hours during business days.
            Send a screenshot if you can — it helps a lot.
          </Text>
          <Button
            label="Email support@taxshoebox.com"
            onPress={() =>
              Linking.openURL(
                'mailto:support@taxshoebox.com?subject=Tax%20Shoebox%20support',
              )
            }
            fullWidth
            style={{ marginTop: spacing.md }}
          />
        </View>

        <Text
          style={{
            color: colors.inkFaint,
            fontSize: 11,
            textAlign: 'center',
            marginTop: spacing.md,
          }}
        >
          Tax Shoebox v0.1 · Built for 1099 workers and small landlords.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
