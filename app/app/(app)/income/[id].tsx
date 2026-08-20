import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  deleteIncome,
  getIncome,
  IncomeEntry,
  updateIncome,
} from '@/lib/income';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { MoneyInput } from '@/components/MoneyInput';
import { FieldRow } from '@/components/FieldRow';
import { formatShortDate, toLocalISODate } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme/colors';

const SOURCE_TYPES: Array<{ value: IncomeEntry['source_type']; label: string }> = [
  { value: 'invoice', label: 'Invoice' },
  { value: '1099_nec', label: '1099-NEC' },
  { value: '1099_k', label: '1099-K' },
  { value: 'cash', label: 'Cash' },
  { value: 'other', label: 'Other' },
];

export default function IncomeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [entry, setEntry] = useState<IncomeEntry | null>(null);
  const [loading, setLoading] = useState(true);

  // Form state
  const [sourceName, setSourceName] = useState('');
  const [amountCents, setAmountCents] = useState<number | null>(null);
  const [sourceType, setSourceType] = useState<IncomeEntry['source_type']>('invoice');
  const [date, setDate] = useState(toLocalISODate());
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!id) return;
    getIncome(id)
      .then((data) => {
        if (!data) return;
        setEntry(data);
        setSourceName(data.source_name);
        setAmountCents(data.amount_cents);
        setSourceType(data.source_type);
        setDate(data.received_date);
        setNotes(data.notes ?? '');
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Debounced auto-save
  useEffect(() => {
    if (!entry) return;
    const handle = setTimeout(() => {
      const patch: Record<string, unknown> = {};
      if (sourceName !== entry.source_name) patch.source_name = sourceName;
      if (amountCents !== entry.amount_cents) patch.amount_cents = amountCents ?? 0;
      if (sourceType !== entry.source_type) patch.source_type = sourceType;
      if (date !== entry.received_date) patch.received_date = date;
      if (notes !== (entry.notes ?? '')) patch.notes = notes;
      if (Object.keys(patch).length === 0) return;
      updateIncome(entry.id, patch).catch((e) =>
        console.warn('Save income failed:', e),
      );
    }, 800);
    return () => clearTimeout(handle);
  }, [sourceName, amountCents, sourceType, date, notes, entry]);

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
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleDelete = () => {
    if (!entry) return;
    alert('Delete this income entry?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteIncome(entry.id);
            router.back();
          } catch (e: any) {
            alert('Delete failed', e.message);
          }
        },
      },
    ]);
  };

  if (loading || !entry) {
    return (
      <SafeAreaView
        edges={['top']}
        style={{ flex: 1, backgroundColor: colors.paper }}
      >
        <HeaderBar title="" back />
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator color={colors.ink} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar eyebrow="INCOME" title={sourceName || 'Income'} back />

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
          <View>
            <Text style={[type.label, { color: colors.inkSoft, marginBottom: spacing.xs }]}>
              SOURCE
            </Text>
            <TextInput
              value={sourceName}
              onChangeText={setSourceName}
              autoCapitalize="words"
              style={inputStyle}
            />
          </View>

          <MoneyInput
            label="AMOUNT"
            valueCents={amountCents}
            onChangeCents={setAmountCents}
          />

          <View>
            <Text style={[type.label, { color: colors.inkSoft, marginBottom: spacing.xs }]}>
              TYPE
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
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
          </View>

          <FieldRow
            label="RECEIVED ON"
            value={formatShortDate(date)}
            onPress={handleDate}
          />

          <View>
            <Text style={[type.label, { color: colors.inkSoft, marginBottom: spacing.xs }]}>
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
            label="Delete entry"
            variant="secondary"
            onPress={handleDelete}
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
