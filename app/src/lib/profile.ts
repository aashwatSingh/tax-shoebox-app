import { supabase } from './supabase';
import { Profile } from '@/types/db';

export type FilerStatus = Profile['filer_status'];
export type BusinessType = Profile['business_type'];

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return data as Profile;
}

export async function updateProfile(
  userId: string,
  patch: Partial<{
    display_name: string | null;
    filer_status: FilerStatus;
    business_type: BusinessType;
    home_office_sqft: number | null;
    home_total_sqft: number | null;
    vehicle_year: number | null;
    vehicle_make: string | null;
    vehicle_model: string | null;
    vehicle_purchased_at: string | null;
    estimated_business_use_percent: number | null;
    notification_preferences: Record<string, boolean>;
  }>,
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId);
  if (error) throw error;
}

export const FILER_STATUS_LABELS: Record<FilerStatus, string> = {
  single: 'Single',
  mfj: 'Married, filing jointly',
  mfs: 'Married, filing separately',
  hoh: 'Head of household',
  qw: 'Qualifying widow(er)',
};

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  sole_prop: 'Sole proprietor',
  llc: 'LLC',
  scorp: 'S-Corp',
  partnership: 'Partnership',
  side_hustle: 'Side hustle',
};
