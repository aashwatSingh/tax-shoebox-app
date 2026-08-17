import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button } from '@/components/Button';
import { markOnboardingComplete } from '@/lib/onboarding';
import { colors, radii, spacing, type } from '@/theme/colors';

type Step = {
  eyebrow: string;
  headline: string;
  body: string;
  illustration: 'shoebox' | 'receipt' | 'ledger' | 'export';
};

const STEPS: Step[] = [
  {
    eyebrow: 'WELCOME',
    headline: "All your receipts.\nOne careful place.",
    body:
      "Tax Shoebox is the year-round home for every business expense, so January isn't a panic.",
    illustration: 'shoebox',
  },
  {
    eyebrow: 'STEP 1',
    headline: 'Snap, and forget.',
    body:
      "Photograph any receipt. We read the vendor, total, and date in seconds — and file it under the right Schedule C line automatically.",
    illustration: 'receipt',
  },
  {
    eyebrow: 'STEP 2',
    headline: 'Log the income.',
    body:
      "Add 1099s, invoices, and cash payments as they come in. Your year-to-date P&L recalculates instantly.",
    illustration: 'ledger',
  },
  {
    eyebrow: 'STEP 3',
    headline: 'Hand it to your accountant.',
    body:
      "When tax time arrives, export a clean Schedule C summary or full CSV. Your CPA will love you.",
    illustration: 'export',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;

  const handleNext = async () => {
    if (isLast) {
      await markOnboardingComplete();
      router.replace('/(app)/(tabs)');
      return;
    }
    setStepIdx(stepIdx + 1);
  };

  const handleSkip = async () => {
    await markOnboardingComplete();
    router.replace('/(app)/(tabs)');
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      {/* Skip + progress */}
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            gap: spacing.xs,
          }}
        >
          {STEPS.map((_, i) => (
            <View
              key={i}
              style={{
                width: 24,
                height: 3,
                borderRadius: 2,
                backgroundColor: i <= stepIdx ? colors.ink : colors.rule,
              }}
            />
          ))}
        </View>
        <Pressable
          onPress={handleSkip}
          hitSlop={12}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Text style={[type.label, { color: colors.inkSoft }]}>Skip</Text>
        </Pressable>
      </View>

      {/* Content */}
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xl,
          paddingBottom: spacing.xl,
        }}
      >
        {/* Illustration */}
        <View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: spacing.xl,
          }}
        >
          <Illustration kind={step.illustration} />
        </View>

        <View style={{ marginTop: spacing.xl }}>
          <Text style={[type.label, { color: colors.stamp }]}>
            {step.eyebrow}
          </Text>
          <Text
            style={{
              color: colors.ink,
              fontSize: 32,
              fontWeight: '600',
              fontFamily: 'Georgia',
              letterSpacing: -0.5,
              marginTop: spacing.sm,
            }}
          >
            {step.headline}
          </Text>
          <View
            style={{
              height: 2,
              width: 48,
              backgroundColor: colors.ink,
              marginTop: spacing.md,
            }}
          />
          <Text
            style={[
              type.body,
              {
                color: colors.inkSoft,
                marginTop: spacing.md,
                fontSize: 16,
                lineHeight: 24,
              },
            ]}
          >
            {step.body}
          </Text>
        </View>
      </ScrollView>

      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.lg,
          paddingTop: spacing.md,
        }}
      >
        <Button
          label={isLast ? 'Get started' : 'Continue'}
          onPress={handleNext}
          fullWidth
          size="lg"
        />
      </View>
    </SafeAreaView>
  );
}

/**
 * Geometric "illustration" — pure View shapes, no images. Maintains
 * the paper aesthetic and keeps the bundle small. Each kind is a
 * different abstract evocation of the step.
 */
function Illustration({ kind }: { kind: Step['illustration'] }) {
  const size = 220;

  switch (kind) {
    case 'shoebox':
      // A box with a lifted lid showing slips of paper inside
      return (
        <View
          style={{
            width: size,
            height: size,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Lid */}
          <View
            style={{
              width: size,
              height: 24,
              backgroundColor: colors.ink,
              borderRadius: radii.sm,
              transform: [{ rotate: '-3deg' }, { translateY: -32 }],
            }}
          />
          {/* Receipts inside */}
          <View
            style={{
              position: 'absolute',
              top: 50,
              gap: 6,
              alignItems: 'center',
            }}
          >
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={{
                  width: size - 60 - i * 10,
                  height: 14,
                  backgroundColor: colors.paperElevated,
                  borderColor: colors.rule,
                  borderWidth: 1,
                  borderRadius: 2,
                  transform: [{ rotate: `${(i - 1) * 4}deg` }],
                }}
              />
            ))}
          </View>
          {/* Box body */}
          <View
            style={{
              width: size,
              height: size - 60,
              borderColor: colors.ink,
              borderWidth: 2,
              borderTopWidth: 0,
              borderRadius: radii.sm,
              marginTop: -12,
              backgroundColor: colors.paperElevated,
            }}
          />
          {/* Stamp */}
          <View
            style={{
              position: 'absolute',
              right: 16,
              bottom: 24,
              borderColor: colors.stamp,
              borderWidth: 2,
              paddingHorizontal: 6,
              paddingVertical: 2,
              transform: [{ rotate: '-8deg' }],
            }}
          >
            <Text
              style={{
                color: colors.stamp,
                fontSize: 10,
                fontWeight: '700',
                letterSpacing: 1,
              }}
            >
              FILED
            </Text>
          </View>
        </View>
      );

    case 'receipt':
      // A single receipt with a few line items
      return (
        <View
          style={{
            width: 160,
            height: size,
            backgroundColor: colors.paperElevated,
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.sm,
            padding: spacing.md,
            transform: [{ rotate: '-4deg' }],
          }}
        >
          <View
            style={{ height: 12, backgroundColor: colors.ink, marginBottom: 8 }}
          />
          {[0.6, 0.5, 0.7, 0.4, 0.55].map((w, i) => (
            <View
              key={i}
              style={{
                flexDirection: 'row',
                marginVertical: 4,
                justifyContent: 'space-between',
              }}
            >
              <View
                style={{
                  width: `${w * 100}%`,
                  height: 6,
                  backgroundColor: colors.rule,
                  borderRadius: 1,
                }}
              />
              <View
                style={{
                  width: 24,
                  height: 6,
                  backgroundColor: colors.rule,
                  borderRadius: 1,
                }}
              />
            </View>
          ))}
          <View
            style={{
              height: 1,
              backgroundColor: colors.ink,
              marginTop: 12,
            }}
          />
          <View
            style={{
              flexDirection: 'row',
              marginTop: 8,
              justifyContent: 'space-between',
            }}
          >
            <View
              style={{
                width: 32,
                height: 8,
                backgroundColor: colors.ink,
              }}
            />
            <View
              style={{
                width: 36,
                height: 8,
                backgroundColor: colors.ink,
              }}
            />
          </View>
        </View>
      );

    case 'ledger':
      // Stacked horizontal rules suggesting a ledger
      return (
        <View
          style={{
            width: size,
            height: size - 40,
            backgroundColor: colors.paperElevated,
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.md,
            padding: spacing.md,
          }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <View
              key={i}
              style={{
                flexDirection: 'row',
                paddingVertical: spacing.sm,
                borderBottomWidth: i < 4 ? 1 : 0,
                borderBottomColor: colors.rule,
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: i % 2 === 0 ? colors.success : colors.ink,
                }}
              />
              <View
                style={{
                  flex: 1,
                  marginLeft: 8,
                  height: 6,
                  backgroundColor: colors.rule,
                  borderRadius: 1,
                  width: `${50 + i * 8}%`,
                }}
              />
              <View
                style={{
                  width: 32,
                  height: 8,
                  backgroundColor:
                    i % 2 === 0 ? colors.success : colors.ink,
                  marginLeft: 8,
                  borderRadius: 1,
                }}
              />
            </View>
          ))}
        </View>
      );

    case 'export':
      // A document being handed off — a paper with an arrow
      return (
        <View
          style={{
            width: size,
            height: size,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: 140,
              height: size - 40,
              backgroundColor: colors.paperElevated,
              borderColor: colors.ink,
              borderWidth: 2,
              borderRadius: radii.sm,
              padding: spacing.md,
            }}
          >
            <Text
              style={{
                fontSize: 10,
                color: colors.stamp,
                fontWeight: '700',
                letterSpacing: 1,
              }}
            >
              SCHEDULE C
            </Text>
            <View
              style={{
                height: 1,
                backgroundColor: colors.ink,
                marginVertical: 8,
              }}
            />
            {[0.7, 0.5, 0.6, 0.4, 0.65, 0.45].map((w, i) => (
              <View
                key={i}
                style={{
                  width: `${w * 100}%`,
                  height: 4,
                  backgroundColor: colors.rule,
                  marginBottom: 6,
                  borderRadius: 1,
                }}
              />
            ))}
          </View>
          {/* Arrow */}
          <View
            style={{
              position: 'absolute',
              right: 0,
              top: '50%',
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <View
              style={{
                width: 30,
                height: 2,
                backgroundColor: colors.stamp,
              }}
            />
            <Text style={{ color: colors.stamp, fontSize: 18 }}>→</Text>
          </View>
        </View>
      );
  }
}
