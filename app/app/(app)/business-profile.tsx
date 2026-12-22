import { useEffect, useRef, useState } from 'react';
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
import { useProfile } from '@/hooks/useProfile';
import {
  BUSINESS_TYPE_LABELS,
  BusinessType,
  FILER_STATUS_LABELS,
  FilerStatus,
} from '@/lib/profile';
import { HeaderBar } from '@/components/HeaderBar';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function BusinessProfileScreen() {
  const { profile, loading, update } = useProfile();

  const [displayName, setDisplayName] = useState('');
  const [filerStatus, setFilerStatus] = useState<FilerStatus>('single');
  const [businessType, setBusinessType] = useState<BusinessType>('side_hustle');
  const [homeOffice, setHomeOffice] = useState('');
  const [homeTotal, setHomeTotal] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [businessUsePct, setBusinessUsePct] = useState('');

  // Hydrate from server
  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name ?? '');
    setFilerStatus(profile.filer_status);
    setBusinessType(profile.business_type);
    setHomeOffice(profile.home_office_sqft?.toString() ?? '');
    setHomeTotal(profile.home_total_sqft?.toString() ?? '');
    setVehicleYear(profile.vehicle_year?.toString() ?? '');
    setVehicleMake(profile.vehicle_make ?? '');
    setVehicleModel(profile.vehicle_model ?? '');
    setBusinessUsePct(
      profile.estimated_business_use_percent?.toString() ?? '',
    );
    // Only when the saved row changes, so typing isn't reset on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.updated_at]);

  // Save shortly after typing stops, or right away when the screen closes first
  const pendingSave = useRef<(() => void) | null>(null);
  useEffect(() => () => pendingSave.current?.(), []);
  useEffect(() => {
    if (!profile) return;
    const save = () => {
      pendingSave.current = null;
      const patch: Parameters<typeof update>[0] = {};
      if (displayName !== (profile.display_name ?? '')) {
        patch.display_name = displayName.trim() || null;
      }
      if (filerStatus !== profile.filer_status) patch.filer_status = filerStatus;
      if (businessType !== profile.business_type)
        patch.business_type = businessType;

      const newOffice = parseIntOrNull(homeOffice);
      if (newOffice !== profile.home_office_sqft) patch.home_office_sqft = newOffice;
      const newTotal = parseIntOrNull(homeTotal);
      if (newTotal !== profile.home_total_sqft) patch.home_total_sqft = newTotal;
      const newYear = parseIntOrNull(vehicleYear);
      if (newYear !== profile.vehicle_year) patch.vehicle_year = newYear;
      if (vehicleMake !== (profile.vehicle_make ?? '')) {
        patch.vehicle_make = vehicleMake.trim() || null;
      }
      if (vehicleModel !== (profile.vehicle_model ?? '')) {
        patch.vehicle_model = vehicleModel.trim() || null;
      }
      const newPct = parseFloatOrNull(businessUsePct);
      if (newPct !== profile.estimated_business_use_percent) {
        patch.estimated_business_use_percent = newPct;
      }
      if (Object.keys(patch).length > 0) {
        update(patch).catch((e) => console.warn('Profile save failed:', e));
      }
    };
    pendingSave.current = save;
    const handle = setTimeout(save, 800);
    return () => clearTimeout(handle);
  }, [
    displayName,
    filerStatus,
    businessType,
    homeOffice,
    homeTotal,
    vehicleYear,
    vehicleMake,
    vehicleModel,
    businessUsePct,
    profile,
    update,
  ]);

  if (loading) {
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
      <HeaderBar eyebrow="ACCOUNT" title="Business profile" back />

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
          <Text style={[type.body, { color: colors.inkSoft }]}>
            These details inform your Schedule C summary and home-office
            deduction. We never share or sell this information.
          </Text>

          {/* Identity */}
          <Section title="IDENTITY">
            <Field label="Display name">
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="What should we call you?"
                placeholderTextColor={colors.inkFaint}
                style={inputStyle}
              />
            </Field>
            <PillField
              label="FILER STATUS"
              value={filerStatus}
              options={Object.entries(FILER_STATUS_LABELS).map(([v, l]) => ({
                value: v as FilerStatus,
                label: l,
              }))}
              onChange={setFilerStatus}
            />
            <PillField
              label="BUSINESS TYPE"
              value={businessType}
              options={Object.entries(BUSINESS_TYPE_LABELS).map(([v, l]) => ({
                value: v as BusinessType,
                label: l,
              }))}
              onChange={setBusinessType}
            />
          </Section>

          {/* Home office */}
          <Section
            title="HOME OFFICE"
            footnote="The IRS allows a home-office deduction proportional to the dedicated business square footage. Leave blank if you don't have a home office."
          >
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Field label="Office sq ft">
                  <TextInput
                    value={homeOffice}
                    onChangeText={setHomeOffice}
                    keyboardType="number-pad"
                    placeholder="e.g. 120"
                    placeholderTextColor={colors.inkFaint}
                    style={inputStyle}
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Home sq ft">
                  <TextInput
                    value={homeTotal}
                    onChangeText={setHomeTotal}
                    keyboardType="number-pad"
                    placeholder="e.g. 1500"
                    placeholderTextColor={colors.inkFaint}
                    style={inputStyle}
                  />
                </Field>
              </View>
            </View>
            {parseIntOrNull(homeOffice) != null &&
              parseIntOrNull(homeTotal) != null &&
              parseIntOrNull(homeTotal)! > 0 && (
                <Text
                  style={[
                    type.bodySmall,
                    { color: colors.inkFaint, marginTop: spacing.xs },
                  ]}
                >
                  Office is{' '}
                  {(
                    (parseIntOrNull(homeOffice)! /
                      parseIntOrNull(homeTotal)!) *
                    100
                  ).toFixed(1)}
                  % of your home.
                </Text>
              )}
          </Section>

          {/* Vehicle */}
          <Section
            title="VEHICLE"
            footnote="Used with the standard mileage rate for your Schedule C line 9 deduction."
          >
            <Field label="Year, make & model">
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <TextInput
                  value={vehicleYear}
                  onChangeText={setVehicleYear}
                  keyboardType="number-pad"
                  placeholder="2021"
                  placeholderTextColor={colors.inkFaint}
                  style={[inputStyle, { width: 84 }]}
                />
                <TextInput
                  value={vehicleMake}
                  onChangeText={setVehicleMake}
                  placeholder="Make"
                  placeholderTextColor={colors.inkFaint}
                  style={[inputStyle, { flex: 1 }]}
                />
                <TextInput
                  value={vehicleModel}
                  onChangeText={setVehicleModel}
                  placeholder="Model"
                  placeholderTextColor={colors.inkFaint}
                  style={[inputStyle, { flex: 1 }]}
                />
              </View>
            </Field>
            <Field label="Estimated business use %">
              <TextInput
                value={businessUsePct}
                onChangeText={setBusinessUsePct}
                keyboardType="decimal-pad"
                placeholder="e.g. 60"
                placeholderTextColor={colors.inkFaint}
                style={inputStyle}
              />
            </Field>
          </Section>

          <Text
            style={{
              color: colors.inkFaint,
              fontSize: 11,
              textAlign: 'center',
              marginTop: spacing.md,
            }}
          >
            Changes save automatically.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// -------------------------------------------------------------------------
// Sub-components
// -------------------------------------------------------------------------

function Section({
  title,
  footnote,
  children,
}: {
  title: string;
  footnote?: string;
  children: React.ReactNode;
}) {
  return (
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
        {title}
      </Text>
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
        {children}
      </View>
      {footnote ? (
        <Text
          style={[
            type.bodySmall,
            {
              color: colors.inkFaint,
              marginTop: spacing.sm,
              paddingHorizontal: spacing.xs,
            },
          ]}
        >
          {footnote}
        </Text>
      ) : null}
    </View>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View>
      <Text
        style={[
          type.label,
          { color: colors.inkSoft, marginBottom: spacing.xs },
        ]}
      >
        {label.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

function PillField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <View>
      <Text
        style={[
          type.label,
          { color: colors.inkSoft, marginBottom: spacing.xs },
        ]}
      >
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: spacing.xs,
        }}
      >
        {options.map((o) => {
          const active = value === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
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
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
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

function parseIntOrNull(s: string): number | null {
  const n = parseInt(s.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

function parseFloatOrNull(s: string): number | null {
  const n = parseFloat(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : null;
}
