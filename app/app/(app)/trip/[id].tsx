import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { classifyTrip, deleteTrip, MileageTrip } from '@/lib/mileage';
import { metersToMiles, haversineMeters } from '@/lib/mileageDetector';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { formatShortDate } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<MileageTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [purpose, setPurpose] = useState('');

  useEffect(() => {
    if (!id) return;
    supabase
      .from('mileage_trips')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data }) => {
        if (data) {
          setTrip(data as MileageTrip);
          setPurpose(data.purpose ?? '');
        }
        setLoading(false);
      });
  }, [id]);

  // Debounced purpose save
  useEffect(() => {
    if (!trip) return;
    if (purpose === (trip.purpose ?? '')) return;
    const handle = setTimeout(async () => {
      await supabase
        .from('mileage_trips')
        .update({ purpose: purpose.trim() || null })
        .eq('id', trip.id);
    }, 800);
    return () => clearTimeout(handle);
  }, [purpose, trip]);

  const handleClassify = async (isBusiness: boolean) => {
    if (!trip) return;
    try {
      await classifyTrip(trip.id, isBusiness);
      setTrip({ ...trip, is_business: isBusiness });
    } catch (e: any) {
      Alert.alert('Update failed', e.message);
    }
  };

  const handleDelete = () => {
    if (!trip) return;
    Alert.alert(
      'Delete this trip?',
      "This won't affect any other trips. Cannot be undone.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTrip(trip.id);
              router.back();
            } catch (e: any) {
              Alert.alert('Delete failed', e.message);
            }
          },
        },
      ],
    );
  };

  if (loading || !trip) {
    return (
      <SafeAreaView
        edges={['top']}
        style={{ flex: 1, backgroundColor: colors.paper }}
      >
        <HeaderBar title="" back />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.ink} />
        </View>
      </SafeAreaView>
    );
  }

  const miles = metersToMiles(trip.distance_meters);
  const startTime = new Date(trip.started_at);
  const endTime = new Date(trip.ended_at);
  const durationMin = Math.max(
    1,
    Math.round((endTime.getTime() - startTime.getTime()) / 60_000),
  );
  const avgMph =
    durationMin > 0 ? miles / (durationMin / 60) : 0;
  const straightLineMeters =
    trip.start_lat != null &&
    trip.start_lng != null &&
    trip.end_lat != null &&
    trip.end_lng != null
      ? haversineMeters(
          trip.start_lat,
          trip.start_lng,
          trip.end_lat,
          trip.end_lng,
        )
      : 0;

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow={formatShortDate(trip.started_at.slice(0, 10)).toUpperCase()}
        title={`${miles.toFixed(1)} mi`}
        back
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xxl,
            gap: spacing.lg,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Stats card */}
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
            <Stat
              label="Started"
              value={startTime.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              })}
            />
            <Stat
              label="Ended"
              value={endTime.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              })}
            />
            <Stat label="Duration" value={`${durationMin} min`} />
            <Stat label="Average speed" value={`${avgMph.toFixed(1)} mph`} />
            {straightLineMeters > 0 && (
              <Stat
                label="Straight-line distance"
                value={`${metersToMiles(straightLineMeters).toFixed(1)} mi`}
                hint={
                  metersToMiles(straightLineMeters) > miles
                    ? 'Path was less than straight-line distance — likely GPS gaps'
                    : undefined
                }
              />
            )}
          </View>

          {/* Classification */}
          <View>
            <Text
              style={[
                type.label,
                {
                  color: colors.inkSoft,
                  marginBottom: spacing.sm,
                  paddingHorizontal: spacing.xs,
                },
              ]}
            >
              CLASSIFICATION
            </Text>
            <View
              style={{ flexDirection: 'row', gap: spacing.sm }}
            >
              <ClassPill
                label="Business"
                active={trip.is_business === true}
                onPress={() => handleClassify(true)}
              />
              <ClassPill
                label="Personal"
                active={trip.is_business === false}
                onPress={() => handleClassify(false)}
              />
            </View>
          </View>

          {/* Purpose */}
          {trip.is_business === true && (
            <View>
              <Text
                style={[
                  type.label,
                  {
                    color: colors.inkSoft,
                    marginBottom: spacing.xs,
                    paddingHorizontal: spacing.xs,
                  },
                ]}
              >
                PURPOSE
              </Text>
              <TextInput
                value={purpose}
                onChangeText={setPurpose}
                placeholder="Why was this a business trip? (e.g. 'Client meeting at Acme HQ')"
                placeholderTextColor={colors.inkFaint}
                multiline
                style={{
                  backgroundColor: colors.paperElevated,
                  borderColor: colors.rule,
                  borderWidth: 1,
                  borderRadius: radii.md,
                  padding: spacing.md,
                  color: colors.ink,
                  fontSize: 15,
                  minHeight: 60,
                  textAlignVertical: 'top',
                }}
              />
              <Text
                style={[
                  type.bodySmall,
                  {
                    color: colors.inkFaint,
                    marginTop: spacing.xs,
                    paddingHorizontal: spacing.xs,
                  },
                ]}
              >
                The IRS requires a contemporaneous record of business purpose
                to substantiate a mileage deduction.
              </Text>
            </View>
          )}

          <Button
            label="Delete trip"
            variant="secondary"
            onPress={handleDelete}
            fullWidth
          />

          <Text
            style={{
              color: colors.inkFaint,
              fontSize: 11,
              textAlign: 'center',
              marginTop: spacing.sm,
            }}
          >
            Logged {formatShortDate(trip.created_at.slice(0, 10))} · ID{' '}
            {trip.id.slice(0, 8)}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
        }}
      >
        <Text style={[type.label, { color: colors.inkSoft }]}>
          {label.toUpperCase()}
        </Text>
        <Text
          style={{
            color: colors.ink,
            fontSize: 16,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
          }}
        >
          {value}
        </Text>
      </View>
      {hint ? (
        <Text
          style={[
            type.bodySmall,
            { color: colors.inkFaint, marginTop: 2 },
          ]}
        >
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function ClassPill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        backgroundColor: active ? colors.ink : 'transparent',
        borderColor: active ? colors.ink : colors.rule,
        borderWidth: 1,
        borderRadius: radii.md,
        paddingVertical: spacing.md,
        alignItems: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        style={{
          color: active ? colors.paper : colors.ink,
          fontSize: 14,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
