import { fetchAll } from './fetchAll';
import { toLocalISODate } from './format';
import { Trip } from './mileageDetector';
import { BusinessTrip } from './scheduleC';
import { supabase } from './supabase';

export type MileageTrip = {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string;
  start_lat: number | null;
  start_lng: number | null;
  end_lat: number | null;
  end_lng: number | null;
  start_address: string | null;
  end_address: string | null;
  distance_meters: number;
  is_business: boolean | null;
  purpose: string | null;
  category_id: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * Persist a detected Trip to Postgres. Called from the background
 * location handler after the detector emits a trip.
 */
export async function saveTrip(opts: {
  userId: string;
  trip: Trip;
}): Promise<MileageTrip> {
  const { data, error } = await supabase
    .from('mileage_trips')
    .insert({
      user_id: opts.userId,
      started_at: opts.trip.startedAt.toISOString(),
      ended_at: opts.trip.endedAt.toISOString(),
      start_lat: opts.trip.startLat,
      start_lng: opts.trip.startLng,
      end_lat: opts.trip.endLat,
      end_lng: opts.trip.endLng,
      distance_meters: Math.round(opts.trip.distanceMeters),
      is_business: null, // unclassified — user swipes to classify in the morning
    })
    .select('*')
    .single();
  if (error || !data) throw error ?? new Error('Failed to save trip');
  return data as MileageTrip;
}

export async function listTrips(opts?: {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;
  unclassifiedOnly?: boolean;
  limit?: number;
}): Promise<MileageTrip[]> {
  let query = supabase
    .from('mileage_trips')
    .select('*')
    .order('started_at', { ascending: false });
  if (opts?.startDate) {
    query = query.gte('started_at', `${opts.startDate}T00:00:00.000Z`);
  }
  if (opts?.endDate) {
    query = query.lte('started_at', `${opts.endDate}T23:59:59.999Z`);
  }
  if (opts?.unclassifiedOnly) {
    query = query.is('is_business', null);
  }
  if (opts?.limit) {
    query = query.limit(opts.limit);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as MileageTrip[];
}

export async function classifyTrip(
  id: string,
  isBusiness: boolean,
  purpose?: string,
): Promise<void> {
  const { error } = await supabase
    .from('mileage_trips')
    .update({
      is_business: isBusiness,
      purpose: purpose ?? null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteTrip(id: string): Promise<void> {
  const { error } = await supabase.from('mileage_trips').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Business trips in a tax year, by local calendar date: a drive home on the
 * evening of December 31 belongs to the year that is ending.
 */
export async function listBusinessTrips(year: number): Promise<BusinessTrip[]> {
  const trips = await fetchAll<{ started_at: string; distance_meters: number }>((from, to) =>
    supabase
      .from('mileage_trips')
      .select('started_at, distance_meters')
      .eq('is_business', true)
      .gte('started_at', new Date(year, 0, 1).toISOString())
      .lt('started_at', new Date(year + 1, 0, 1).toISOString())
      .order('started_at')
      .order('id')
      .range(from, to),
  );
  return trips.map((t) => ({ date: toLocalISODate(new Date(t.started_at)), meters: t.distance_meters }));
}
