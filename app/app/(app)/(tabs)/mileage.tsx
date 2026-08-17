import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTrips, useMileageTracking } from '@/hooks/useMileage';
import { classifyTrip } from '@/lib/mileage';
import { metersToMiles } from '@/lib/mileageDetector';
import { HeaderBar } from '@/components/HeaderBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { formatShortDate } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme/colors';
import { MileageTrip } from '@/lib/mileage';

export default function MileageScreen() {
  const router = useRouter();
  const { trips, loading, refetch } = useTrips();
  const { enabled, working, enable, disable } = useMileageTracking();
  const [classifying, setClassifying] = useState<string | null>(null);

  // Split: unclassified trips at top, classified trips below
  const { unclassified, classified } = useMemo(() => {
    const u: MileageTrip[] = [];
    const c: MileageTrip[] = [];
    for (const t of trips) {
      if (t.is_business == null) u.push(t);
      else c.push(t);
    }
    return { unclassified: u, classified: c };
  }, [trips]);

  // Year-to-date business miles
  const businessMiles = useMemo(() => {
    const yr = new Date().getFullYear();
    return classified
      .filter(
        (t) =>
          t.is_business === true &&
          new Date(t.started_at).getFullYear() === yr,
      )
      .reduce((sum, t) => sum + metersToMiles(t.distance_meters), 0);
  }, [classified]);

  const handleClassify = async (tripId: string, isBusiness: boolean) => {
    setClassifying(tripId);
    Haptics.impactAsync(
      isBusiness
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => {});
    try {
      await classifyTrip(tripId, isBusiness);
    } catch (e: any) {
      Alert.alert('Update failed', e.message);
    } finally {
      setClassifying(null);
    }
  };

  const handleEnableTracking = async () => {
    const result = await enable();
    if (result.ok) return;
    if (result.reason === 'foreground_denied') {
      Alert.alert(
        'Location access needed',
        "We can't track miles without location access. Open Settings to enable it.",
      );
    } else if (result.reason === 'background_denied') {
      Alert.alert(
        'Background location needed',
        "Tax Shoebox needs 'Always' location access to track trips when the app isn't open. Tap Settings → Tax Shoebox → Location → Always.",
      );
    } else {
      Alert.alert('Couldn\'t start tracking', 'Please try again.');
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar
        eyebrow={`${new Date().getFullYear()} · BUSINESS MILES`}
        title={`${Math.round(businessMiles).toLocaleString()} mi`}
      />

      <FlatList
        data={[
          { kind: 'tracking-banner' as const },
          ...(unclassified.length > 0
            ? [{ kind: 'classify-header' as const, count: unclassified.length }]
            : []),
          ...unclassified.map((t) => ({ kind: 'unclassified' as const, trip: t })),
          ...(classified.length > 0
            ? [{ kind: 'classified-header' as const }]
            : []),
          ...classified.map((t) => ({ kind: 'classified' as const, trip: t })),
        ]}
        keyExtractor={(item, idx) => {
          if ('trip' in item) return item.trip.id;
          return `${item.kind}-${idx}`;
        }}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.sm,
        }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={refetch}
            tintColor={colors.ink}
          />
        }
        ListEmptyComponent={
          loading ? null : <View />
        }
        renderItem={({ item }) => {
          if (item.kind === 'tracking-banner') {
            return (
              <TrackingBanner
                enabled={enabled}
                working={working}
                onEnable={handleEnableTracking}
                onDisable={disable}
              />
            );
          }
          if (item.kind === 'classify-header') {
            return (
              <View style={{ marginTop: spacing.md, marginBottom: spacing.xs }}>
                <Text style={[type.label, { color: colors.stamp }]}>
                  NEEDS YOUR REVIEW · {item.count}
                </Text>
                <Text
                  style={[
                    type.bodySmall,
                    { color: colors.inkSoft, marginTop: 2 },
                  ]}
                >
                  Tap to classify each trip as business or personal.
                </Text>
              </View>
            );
          }
          if (item.kind === 'classified-header') {
            return (
              <View style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>
                <Text style={[type.label, { color: colors.inkSoft }]}>
                  RECENT TRIPS
                </Text>
              </View>
            );
          }
          if (item.kind === 'unclassified') {
            return (
              <UnclassifiedTripCard
                trip={item.trip}
                onClassify={handleClassify}
                pending={classifying === item.trip.id}
              />
            );
          }
          return <ClassifiedTripCard trip={item.trip} onPress={() => router.push(`/trip/${item.trip.id}`)} />;
        }}
        ListFooterComponent={
          !loading && trips.length === 0 && enabled ? (
            <View style={{ marginTop: spacing.xl }}>
              <EmptyState
                title="No trips yet"
                description={
                  "Drive around with the app installed and we'll log trips automatically. Trips shorter than half a mile or one minute are skipped."
                }
              />
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

// -------------------------------------------------------------------------
// Sub-components
// -------------------------------------------------------------------------

function TrackingBanner({
  enabled,
  working,
  onEnable,
  onDisable,
}: {
  enabled: boolean;
  working: boolean;
  onEnable: () => void;
  onDisable: () => void;
}) {
  if (enabled) {
    return (
      <View
        style={{
          backgroundColor: colors.success + '12',
          borderColor: colors.success + '40',
          borderWidth: 1,
          borderRadius: radii.lg,
          padding: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
        }}
      >
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: colors.success,
          }}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.success, fontWeight: '600', fontSize: 14 }}>
            Tracking is on
          </Text>
          <Text style={[type.bodySmall, { color: colors.inkSoft, marginTop: 2 }]}>
            Trips are logged automatically when you drive.
          </Text>
        </View>
        <Pressable
          onPress={onDisable}
          disabled={working}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Text style={[type.label, { color: colors.inkSoft }]}>Pause</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={{
        backgroundColor: colors.paperElevated,
        borderColor: colors.rule,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: spacing.lg,
        gap: spacing.sm,
      }}
    >
      <Text style={[type.label, { color: colors.stamp }]}>OFF</Text>
      <Text
        style={{
          color: colors.ink,
          fontSize: 18,
          fontWeight: '600',
          fontFamily: 'Georgia',
        }}
      >
        Auto-track your business miles
      </Text>
      <Text style={[type.body, { color: colors.inkSoft }]}>
        We'll log trips in the background and let you classify them in the
        morning. Works offline. Battery use is roughly 3% per day for typical
        driving.
      </Text>
      <Button
        label="Turn on tracking"
        onPress={onEnable}
        loading={working}
        fullWidth
        style={{ marginTop: spacing.sm }}
      />
    </View>
  );
}

function UnclassifiedTripCard({
  trip,
  onClassify,
  pending,
}: {
  trip: MileageTrip;
  onClassify: (id: string, isBusiness: boolean) => void;
  pending: boolean;
}) {
  const miles = metersToMiles(trip.distance_meters);
  const startTime = new Date(trip.started_at);

  return (
    <View
      style={{
        backgroundColor: colors.paperElevated,
        borderColor: colors.stamp + '40',
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: spacing.md,
        gap: spacing.sm,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
        }}
      >
        <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '600' }}>
          {miles.toFixed(1)} mi
        </Text>
        <Text style={[type.bodySmall, { color: colors.inkFaint }]}>
          {formatShortDate(trip.started_at.slice(0, 10))} ·{' '}
          {startTime.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.sm,
          marginTop: spacing.xs,
        }}
      >
        <Pressable
          onPress={() => onClassify(trip.id, true)}
          disabled={pending}
          style={({ pressed }) => ({
            flex: 1,
            backgroundColor: colors.ink,
            borderRadius: radii.md,
            paddingVertical: spacing.md,
            alignItems: 'center',
            opacity: pressed || pending ? 0.7 : 1,
          })}
        >
          {pending ? (
            <ActivityIndicator color={colors.paper} size="small" />
          ) : (
            <Text style={{ color: colors.paper, fontSize: 14, fontWeight: '600' }}>
              Business
            </Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => onClassify(trip.id, false)}
          disabled={pending}
          style={({ pressed }) => ({
            flex: 1,
            backgroundColor: 'transparent',
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.md,
            paddingVertical: spacing.md,
            alignItems: 'center',
            opacity: pressed || pending ? 0.7 : 1,
          })}
        >
          <Text style={{ color: colors.inkSoft, fontSize: 14, fontWeight: '600' }}>
            Personal
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function ClassifiedTripCard({
  trip,
  onPress,
}: {
  trip: MileageTrip;
  onPress: () => void;
}) {
  const miles = metersToMiles(trip.distance_meters);
  const startTime = new Date(trip.started_at);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: colors.paperElevated,
        borderColor: colors.rule,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 36,
          paddingVertical: spacing.xs,
          alignItems: 'center',
          borderRadius: radii.sm,
          backgroundColor:
            trip.is_business === true ? colors.ink + '12' : 'transparent',
          borderWidth: 1,
          borderColor:
            trip.is_business === true ? colors.ink + '30' : colors.rule,
        }}
      >
        <Text
          style={{
            color: trip.is_business === true ? colors.ink : colors.inkFaint,
            fontSize: 9,
            fontWeight: '700',
            letterSpacing: 0.5,
          }}
        >
          {trip.is_business === true ? 'BIZ' : 'PERS'}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: colors.ink,
            fontSize: 15,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
          }}
        >
          {miles.toFixed(1)} mi
        </Text>
        <Text style={[type.bodySmall, { color: colors.inkFaint, marginTop: 2 }]}>
          {formatShortDate(trip.started_at.slice(0, 10))} ·{' '}
          {startTime.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </Pressable>
  );
}
