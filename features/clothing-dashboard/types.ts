/** Clothing analytics across all clothing stores — GET /admin/platform/clothing-stores/analytics/ */

export type ClothingDateRange = "today" | "week" | "month" | "last_month" | "6months" | "1year" | "overall";
/** The garment's side: who the customer was shopping for. Custom looks count under the gender the customer picked; `unknown` = older custom-look try-ons whose gender could not be recovered. */
export type ClothingSide = "male" | "female" | "unisex" | "unknown";

export interface ClothingFilters {
  date_range: ClothingDateRange;
  store_ids?: number[];
  city?: string;
  gender?: Exclude<ClothingSide, "unknown">;
}

export interface ClothingFilterOptions {
  stores: { id: number; name: string; code: string; city: string; is_active: boolean }[];
  cities: string[];
}

export interface ClothingDailyPoint extends Record<ClothingSide, number> {
  date: string;
  total: number;
}

export interface ClothingAnalytics {
  window: { start: string | null; end: string; daily_truncated: boolean };
  totals: {
    tryons: number;
    /** vs the same-length window just before; null for "overall" or no earlier data. */
    tryons_change_pct: number | null;
    sessions: number;
    sessions_change_pct: number | null;
    sessions_with_tryon: number;
    /** % of mirror sessions with at least one try-on. */
    engagement_rate: number;
    avg_tryons_per_session: number;
    single_look_sessions: number;
    multi_look_sessions: number;
  };
  stores: { total: number; active: number; inactive: number; with_tryons: number; new_in_range: number; idle_7d: number };
  catalogue: { garments: number; active_garments: number; categories: number; garments_tried: number };
  daily: ClothingDailyPoint[];
  monthly: { month: string; label: string; tryons: number; sessions: number }[];
  peak_hours: { hour: number; count: number }[];
  weekdays: { day: number; label: string; count: number }[];
  gender_split: Record<ClothingSide, number>;
  top_garments: {
    garment_id: number;
    name: string;
    image_url: string;
    gender: ClothingSide;
    store_id: number;
    store_name: string;
    count: number;
  }[];
  top_categories: { category_id: number; name: string; gender: string; store_id: number; store_name: string; count: number }[];
  store_leaderboard: {
    store_id: number;
    name: string;
    code: string;
    city: string;
    state: string;
    is_active: boolean;
    tryons: number;
    sessions: number;
    sessions_with_tryon: number;
    garments: number;
    last_tryon_at: string | null;
    created_at: string;
  }[];
  store_growth: { month: string; label: string; added: number; total: number }[];
  cities: { city: string; state: string; tryons: number; stores: number }[];
  recent_tryons: {
    id: number;
    garment_name: string;
    output_url: string;
    store_id: number;
    store_name: string;
    session_id: number;
    created_at: string;
  }[];
}
