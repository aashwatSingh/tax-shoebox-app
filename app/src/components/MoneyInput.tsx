import { useEffect, useRef, useState } from 'react';
import { TextInput, View, Text } from 'react-native';
import { colors, radii, spacing, type } from '@/theme/colors';
import { parseMoneyToCents } from '@/lib/format';

type Props = {
  label?: string;
  valueCents: number | null;
  onChangeCents: (cents: number | null) => void;
  placeholder?: string;
  autoFocus?: boolean;
};

/**
 * Currency input that stores the canonical value as cents but lets the user
 * type a friendly "12.34" format. Uses a controlled raw string while
 * editing, then snaps to a formatted display on blur.
 */
export function MoneyInput({
  label,
  valueCents,
  onChangeCents,
  placeholder = '0.00',
  autoFocus,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(centsToDraft(valueCents));
  const ref = useRef<TextInput>(null);

  useEffect(() => {
    if (!editing) setDraft(centsToDraft(valueCents));
  }, [valueCents, editing]);

  return (
    <View>
      {label ? (
        <Text style={[type.label, { color: colors.inkSoft, marginBottom: spacing.xs }]}>
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.paperElevated,
          borderWidth: 1,
          borderColor: colors.rule,
          borderRadius: radii.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
        }}
      >
        <Text
          style={{
            color: colors.inkSoft,
            fontSize: 16,
            marginRight: spacing.xs,
          }}
        >
          $
        </Text>
        <TextInput
          ref={ref}
          autoFocus={autoFocus}
          value={draft}
          onChangeText={(t) => {
            setEditing(true);
            // Allow only digits and one decimal point
            const cleaned = t.replace(/[^0-9.]/g, '').replace(/(\..*?)\..*/g, '$1');
            setDraft(cleaned);
            onChangeCents(parseMoneyToCents(cleaned));
          }}
          onBlur={() => {
            setEditing(false);
            setDraft(centsToDraft(valueCents));
          }}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          placeholderTextColor={colors.inkFaint}
          style={{
            flex: 1,
            color: colors.ink,
            fontSize: 16,
            fontVariant: ['tabular-nums'],
          }}
        />
      </View>
    </View>
  );
}

function centsToDraft(cents: number | null): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}
