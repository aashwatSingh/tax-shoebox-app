// Application-wide data types. These mirror the Postgres schema in
// supabase/migrations/0001_initial_schema.sql + 0003.

export type OcrStatus = 'pending' | 'processing' | 'done' | 'failed' | 'manual';
export type ReceiptSource = 'camera' | 'gallery' | 'email_forward' | 'gmail_sync';

export type Category = {
  id: string;
  name: string;
  schedule_c_line: string | null;
  description: string | null;
  is_system: boolean;
  user_id: string | null;
};

export type Receipt = {
  id: string;
  user_id: string;
  image_path: string | null;
  thumbnail_path: string | null;
  vendor: string | null;
  vendor_normalized: string | null;
  total_cents: number | null;
  tax_cents: number | null;
  currency: string | null;
  txn_date: string | null;
  category_id: string | null;
  notes: string | null;
  source: ReceiptSource;
  ocr_status: OcrStatus;
  ocr_provider: string | null;
  ocr_error: string | null;
  ocr_raw: unknown;
  is_business: boolean;
  created_at: string;
  updated_at: string;
};

export type ReceiptWithCategory = Receipt & {
  category_name: string | null;
  category_line: string | null;
};

export type ReceiptLineItem = {
  id: string;
  receipt_id: string;
  user_id: string;
  description: string | null;
  quantity: number | null;
  unit_price_cents: number | null;
  total_cents: number | null;
  category_id: string | null;
  ordering: number;
  created_at: string;
};

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  filer_status: 'single' | 'mfj' | 'mfs' | 'hoh' | 'qw';
  business_type:
    | 'sole_prop'
    | 'llc'
    | 'scorp'
    | 'partnership'
    | 'side_hustle';
  home_office_sqft: number | null;
  home_total_sqft: number | null;
  vehicle_year: number | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_purchased_at: string | null;
  estimated_business_use_percent: number | null;
  push_token: string | null;
  notification_preferences: {
    weekly_receipts: boolean;
    unclassified_trips: boolean;
    trial_ending: boolean;
    remote_pushes: boolean;
  };
  created_at: string;
  updated_at: string;
};
