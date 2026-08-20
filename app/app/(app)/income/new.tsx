import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alert } from '@/lib/alert';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { createIncome } from '@/lib/income';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { MoneyInput } from '@/components/MoneyInput';
import { FieldRow } from '@/components/FieldRow';
import { toLocalISODate, formatShortDate } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme/colors';
import { IncomeEntry } from '@/lib/income';

const SOURCE_TYPES: Array<{
  value: IncomeEntry['source_type'];
  label: string;
  hint: string;
}> = [
  { value: 'invoice', label: 'Invoice', hint: 'Direct client billing' },
  { value: '1099_nec', label: '1099-NEC', hint: 'Independent contractor' },
  { value: '1099_k', label: '1099-K', hint: 'Payment processors (Stripe, PayPal)' },
  { value: 'cash', label: 'Cash', hint: 'Untracked cash payments' },
  { value: 'other', label: 'Other', hint: 'Anything else' },
];

export default function AddIncomeScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [sourceName, setSourceName] = useState('');
  const [amountCents, setAmountCents] = useState<number | null>(null);
  const [sourceType, setSourceType] = useState<IncomeEntry['source_type']>('invoice');
  const [date, setDate] = useState(toLocalISODate());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleDate = () => {
    alert('Set date', undefined, [
      { text: 'Today', onPress: () => setDate(toLocalISODate()) },
      {
        text: 'Yesterday',
        onPress: () => {
          const d = new Date();
          d.setDate(d.getDate() - 1);
          setDate(toLocalISODate(d));
        },
      },
      {
        text: 'A week ago',
        onPress: () => {
          const d = new Date();
          d.setDate(d.getDate() - 7);
          setDate(toLocalISODate(d));
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!sourceName.trim()) {
      alert('Add a source', 'Who paid you?');
      return;
    }
    if (!amountCents || amountCents <= 0) {
      alert('Add an amount', 'How much did you receive?');
      return;
    }
    try {
      setSubmitting(true);
      await createIncome({
        userId: user.id,
        sourceName: sourceName.trim(),
        amountCents,
        receivedDate: date,
        sourceType,
        notes: notes.trim() || undefined,
      });
      router.back();
    } catch (e: any) {
      alert('Save failed', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar eyebrow="INCOME" title="Log a payment" back />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xxl,
            gap: spacing.md,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Source */}
          <View>
            <Text
              style={[
                type.label,
                { color: colors.inkSoft, marginBottom: spacing.xs },
              ]}
            >
              SOURCE
            </Text>
            <TextInput
              value={sourceName}
              onChangeText={setSourceName}
              placeholder="Who paid you?"
              placeholderTextColor={colors.inkFaint}
              autoCapitalize="words"
              style={inputStyle}
            />
          </View>

          {/* Amount */}
          <MoneyInput
            label="AMOUNT"
            valueCents={amountCents}
            onChangeCents={setAmountCents}
            autoFocus={false}
          />

          {/* Source type pills */}
          <View>
            <Text
              style={[
                type.label,
                { color: colors.inkSoft, marginBottom: spacing.xs },
              ]}
            >
              TYPE
            </Text>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: spacing.xs,
              }}
            >
              {SOURCE_TYPES.map((t) => {
                const active = sourceType === t.value;
                return (
                  <Pressable
                    key={t.value}
                    onPress={() => setSourceType(t.value)}
                    style={({ pressed }) => ({
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                      borderRadius: radii.pill,
                      backgroundColor: active ? colors.ink : 'transparent',
                      borderWidth: 1,
                      borderColor: active ? colors.ink : colors.rule,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <Text
                      style={{
                        color: active ? colors.paper : colors.ink,
                        fontSize: 13,
                        fontWeight: '600',
                      }}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text
              style={[
                type.bodySmall,
                {
                  color: colors.inkFaint,
                  marginTop: spacing.xs,
                },
              ]}
            >
              {SOURCE_TYPES.find((t) => t.value === sourceType)?.hint}
            </Text>
          </View>

          {/* Date */}
          <FieldRow
            label="RECEIVED ON"
            value={formatShortDate(date)}
            onPress={handleDate}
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
              placeholder="Optional"
              placeholderTextColor={colors.inkFaint}
              multiline
              style={[inputStyle, { minHeight: 80, textAlignVertical: 'top' }]}
            />
          </View>

          <Button
            label="Save income"
            onPress={handleSubmit}
            loading={submitting}
            fullWidth
            style={{ marginTop: spacing.md }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const inputStyle = {
  backgroundColor: colors.paperElevated,
  borderColor: colors.rule,
  borderWidth: 1,
  borderRadius: radii.md,
  padding: spacing.md,
  color: colors.ink,
  fontSize: 16,
} as const;
