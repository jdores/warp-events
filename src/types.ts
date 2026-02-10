// Worker environment bindings
export interface Env {
  DB: D1Database;
  CLOUDFLARE_API_TOKEN: string;
  CLOUDFLARE_ACCOUNT_ID: string;
}

// D1 row shape
export interface WarpToggleOffEvent {
  id: number;
  device_id: string;
  hostname: string | null;
  serial_number: string | null;
  user_email: string;
  timestamp: string;
  synced_at: string;
}

// DEX API response types
export interface DexApiResponse {
  success: boolean;
  errors: Array<{ code: number; message: string }>;
  result: DexWarpChangeEvent[];
  result_info: {
    count: number;
    page: number;
    per_page: number;
    total_count: number;
  };
}

export interface DexWarpChangeEvent {
  account_name?: string;
  account_tag?: string;
  device_id?: string;
  device_registration?: string;
  hostname?: string;
  serial_number?: string;
  timestamp?: string;
  toggle?: "on" | "off";
  user_email?: string;
}

// API response envelope
export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// Summary data
export type SummaryData = Record<string, number>;

// Events response data
export interface EventsData {
  events: Omit<WarpToggleOffEvent, "synced_at">[];
  pagination: {
    page: number;
    per_page: number;
    total_count: number;
    total_pages: number;
  };
}

// Top offenders response data
export interface TopOffendersData {
  offenders: Array<{
    user_email: string;
    event_count: number;
  }>;
  period: string;
}

// Valid period keys
export type PeriodKey =
  | "last_24h"
  | "last_7d"
  | "last_15d"
  | "last_30d"
  | "today"
  | "this_week"
  | "this_month";
