import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCategories } from '@/hooks/useCategories';
import { useReceipt } from '@/hooks/useReceipt';
import { useAuth } from '@/hooks/useAuth';
import { setCategoryWithLearning } from '@/lib/receipts';
import { searchCategories } from '@/lib/categories';
import { HeaderBar } from '@/components/HeaderBar';
import { colors, radii, spacing, type } from '@/theme/colors';
import { Category } from '@/types/db';

/**
 * Picks a Schedule C category for a receipt. Selection is "sticky":
 * we save the choice to vendor_cache (scoped to this user) so future
 * receipts from the same vendor land in the same category automatically.
 *
 * That's the "learning" loop: every correction makes the next receipt
 * smarter without any manual training step.
 */
export default function CategoryPickerScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { receiptId } = useLocalSearchParams<{ receiptId: string }>();
  const { receipt } = useReceipt(receiptId ?? null);
  const { categories, loading } = useCategories();

  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  const filtered = useMemo(
    () => searchCategories(categories, query),
    [categories, query],
  );

  const handlePick = async (category: Category) => {
    if (!receipt || !user) return;
    setSaving(category.id);
    try {
      await setCategoryWithLearning({
        receiptId: receipt.id,
        userId: user.id,
        categoryId: category.id,
        vendor: receipt.vendor,
      });
      router.back();
    } catch (e) {
      // We could show an error toast; for v1 just unset the saving spinner
      console.warn('Save category failed:', e);
      setSaving(null);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow={
          receipt?.vendor
            ? `CATEGORIZE  ·  ${receipt.vendor.toUpperCase()}`
            : 'CATEGORIZE'
        }
        title="Schedule C"
        rightSlot={
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Text style={[type.label, { color: colors.inkSoft }]}>Cancel</Text>
          </Pressable>
        }
      />

      {/* Search */}
      <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search categories or line numbers"
          placeholderTextColor={colors.inkFaint}
          autoCorrect={false}
          autoCapitalize="none"
          style={{
            backgroundColor: colors.paperElevated,
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.md,
            padding: spacing.md,
            color: colors.ink,
            fontSize: 15,
          }}
        />
      </View>

      {/* Help text — only when not searching */}
      {query.length === 0 && (
        <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
          <Text style={[type.bodySmall, { color: colors.inkSoft }]}>
            Pick the Schedule C line this receipt belongs on. We'll remember
            your choice for future receipts from this vendor.
          </Text>
        </View>
      )}

      {/* List */}
      {loading ? (
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xxl,
          }}
          ItemSeparatorComponent={() => (
            <View style={{ height: 1, backgroundColor: colors.rule }} />
          )}
          ListEmptyComponent={
            <View style={{ padding: spacing.xl, alignItems: 'center' }}>
              <Text style={[type.body, { color: colors.inkFaint }]}>
                No categories match "{query}".
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSelected = receipt?.category_id === item.id;
            const isSaving = saving === item.id;
            return (
              <Pressable
                onPress={() => handlePick(item)}
                disabled={isSaving}
                style={({ pressed }) => ({
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.lg,
                  marginHorizontal: -spacing.lg,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  opacity: pressed ? 0.6 : 1,
                  backgroundColor: isSelected
                    ? colors.stamp + '10'
                    : 'transparent',
                })}
              >
                {/* Schedule C line number column */}
                <View
                  style={{
                    width: 44,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      color: isSelected ? colors.stamp : colors.inkFaint,
                      fontSize: 12,
                      fontWeight: '600',
                      letterSpacing: 0.5,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {item.schedule_c_line ?? '—'}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 16,
                      fontWeight: isSelected ? '600' : '500',
                    }}
                  >
                    {item.name}
                  </Text>
                  {item.description && (
                    <Text
                      style={[
                        type.bodySmall,
                        { color: colors.inkFaint, marginTop: 2 },
                      ]}
                      numberOfLines={2}
                    >
                      {item.description}
                    </Text>
                  )}
                </View>

                {isSaving ? (
                  <ActivityIndicator color={colors.ink} size="small" />
                ) : isSelected ? (
                  <Text style={{ color: colors.stamp, fontSize: 18 }}>✓</Text>
                ) : null}
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
