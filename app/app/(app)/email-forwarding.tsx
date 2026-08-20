import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alert } from '@/lib/alert';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useEmailAddress } from '@/hooks/useEmailAddress';
import { Button } from '@/components/Button';
import { HeaderBar } from '@/components/HeaderBar';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function EmailForwardingScreen() {
  const { address, loading, error } = useEmailAddress();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!address) return;
    await Clipboard.setStringAsync(address.fullAddress);
    setCopied(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!address) return;
    try {
      await Share.share({
        message: address.fullAddress,
        title: 'Tax Shoebox forwarding address',
      });
    } catch (e: any) {
      alert('Share failed', e.message);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow="EMAIL FORWARDING"
        title="Your shoebox address"
        back
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.lg,
        }}
      >
        <Text style={[type.body, { color: colors.inkSoft }]}>
          Forward any receipt email to this address — Amazon orders, Uber
          rides, Stripe receipts — and we'll file them automatically.
        </Text>

        {/* Address card */}
        <View
          style={{
            backgroundColor: colors.paperElevated,
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.lg,
            padding: spacing.lg,
            gap: spacing.md,
          }}
        >
          <Text style={[type.label, { color: colors.stamp }]}>
            YOUR ADDRESS
          </Text>

          {loading ? (
            <ActivityIndicator color={colors.ink} />
          ) : error ? (
            <Text style={[type.body, { color: colors.danger }]}>
              {error.message}
            </Text>
          ) : address ? (
            <>
              <Text
                selectable
                style={{
                  color: colors.ink,
                  fontSize: 18,
                  fontWeight: '600',
                  fontFamily: 'Courier',
                  letterSpacing: -0.3,
                }}
              >
                {address.fullAddress}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  gap: spacing.sm,
                  marginTop: spacing.xs,
                }}
              >
                <Pressable
                  onPress={handleCopy}
                  style={({ pressed }) => ({
                    flex: 1,
                    backgroundColor: copied ? colors.success : colors.ink,
                    borderRadius: radii.md,
                    paddingVertical: spacing.md,
                    alignItems: 'center',
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  <Text
                    style={{
                      color: colors.paper,
                      fontSize: 14,
                      fontWeight: '600',
                    }}
                  >
                    {copied ? '✓ Copied' : 'Copy address'}
                  </Text>
                </Pressable>
                <Button
                  label="Share"
                  variant="secondary"
                  onPress={handleShare}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : null}
        </View>

        {/* How it works */}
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
            HOW IT WORKS
          </Text>
          {STEPS.map((s, i) => (
            <View
              key={i}
              style={{
                flexDirection: 'row',
                marginBottom: i < STEPS.length - 1 ? spacing.md : 0,
                gap: spacing.md,
                alignItems: 'flex-start',
              }}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: colors.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    color: colors.paper,
                    fontSize: 12,
                    fontWeight: '700',
                  }}
                >
                  {i + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: 15,
                    fontWeight: '600',
                  }}
                >
                  {s.title}
                </Text>
                <Text
                  style={[
                    type.bodySmall,
                    { color: colors.inkSoft, marginTop: 2 },
                  ]}
                >
                  {s.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Supported senders */}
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
            INSTANT-PARSE SENDERS
          </Text>
          <Text style={[type.bodySmall, { color: colors.inkSoft }]}>
            We extract vendor and total directly from emails sent by:
            Amazon, Uber, Uber Eats, Lyft, DoorDash, Apple, and Stripe.
          </Text>
          <Text
            style={[
              type.bodySmall,
              { color: colors.inkFaint, marginTop: spacing.sm },
            ]}
          >
            Other senders work too — emails with a PDF or image attachment
            run through our normal OCR pipeline.
          </Text>
        </View>

        <Text
          style={{
            color: colors.inkFaint,
            fontSize: 11,
            textAlign: 'center',
            marginTop: spacing.md,
          }}
        >
          Forwarded receipts appear in your Receipts list within a few
          seconds. If something looks wrong, tap the receipt to edit.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const STEPS = [
  {
    title: 'Open the receipt email',
    detail:
      "On your phone, in any email app, open the order confirmation or receipt you want to keep.",
  },
  {
    title: 'Forward it to your shoebox',
    detail:
      "Tap Forward, paste your address, and send. No subject or body needed — just hit send.",
  },
  {
    title: "We'll do the rest",
    detail:
      "Within seconds the receipt appears in your list, fully filed and categorized.",
  },
];
