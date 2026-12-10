/** First level of the catalogue. A unisex category is shown to both men and women. */
export type Gender = "male" | "female" | "unisex";
export const GENDERS: Gender[] = ["male", "female", "unisex"];

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors: Record<string, string> | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  image_url: string;
  gender: Gender;
  order: number;
  is_visible: boolean;
  garment_count: number | null;
}

export interface Garment {
  id: number;
  name: string;
  image_url: string;
  category_id: number;
  category_name: string;
  /** Always equals the category's gender. */
  gender: Gender;
  order: number;
  is_active: boolean;
  created_at: string;
  prompt_override?: string;
}

export interface GarmentInput {
  name: string;
  image_url: string;
  category_id: number;
  is_active?: boolean;
  prompt_override?: string;
}

export interface Paged<T> {
  results: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface StoreSettings {
  items_per_page: number;
  grid_columns: number;
  show_category_images: boolean;
  show_all_category: boolean;
  /** Photos on the mirror's Men / Women cards ("" = built-in portraits). */
  male_cover_image: string;
  female_cover_image: string;
  /** Baked onto the top-left of every try-on result by the backend ("" = no watermark). */
  watermark_image: string;
  default_prompt_template: string;
}

export interface Branding {
  name: string;
  logo_image: string;
  homepage_welcome_text: string;
  homepage_doodle_image: string;
  screensaver_video: string;
  theme_primary_color: string;
  theme_bg_color: string;
  theme_accent_color: string;
}

export type AnalyticsRange = "7days" | "1month" | "6months" | "1year";

export interface Analytics {
  range: AnalyticsRange;
  totals: {
    tryons: number;
    sessions: number;
    sessions_with_tryon: number;
    avg_tryons_per_session: number;
    garments: number;
    active_garments: number;
    categories: number;
  };
  series: { date: string; count: number }[];
  top_garments: { garment_id: number; name: string; image_url: string; count: number }[];
  top_categories: { category_id: number; name: string; count: number }[];
  recent_tryons: { id: number; garment_name: string; output_url: string; created_at: string }[];
}

export type BulkAction =
  | { action: "delete"; ids: number[] }
  | { action: "activate"; ids: number[] }
  | { action: "deactivate"; ids: number[] }
  | { action: "move"; ids: number[]; category_id: number };

export interface GarmentQuery {
  category?: number | "all";
  gender?: Gender;
  is_active?: "true" | "false";
  q?: string;
  page?: number;
  page_size?: number;
}
