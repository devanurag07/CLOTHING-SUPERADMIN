import api from "./axios_api";

/** Trial accounts stop at TRIAL_TRYON_LIMIT try-ons; paid accounts have no cap. */
export type ClothingPlan = "trial" | "paid";
export const TRIAL_TRYON_LIMIT = 100;

export interface ClothingStore {
  id: number;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  contact_person: string;
  is_active: boolean;
  plan: ClothingPlan;
  tryons_used: number;
  /** null on a paid account */
  tryon_limit: number | null;
  tryons_remaining: number | null;
  /** Partner logo in the mirror's "Powered by" footer ("" = the built-in one). */
  powered_by_logo?: string;
  /** Sigma Display mark bottom-right of try-on results (default on). */
  show_sigma_logo?: boolean;
  garment_count: number | null;
  category_count: number | null;
  created_at: string;
  updated_at: string;
}

export interface ClothingStoreInput {
  name: string;
  address: string;
  password?: string;
  code?: string;
  city?: string;
  state?: string;
  contact_person?: string;
  is_active?: boolean;
  /** Super admin only; the backend refuses it from clothing admins. */
  plan?: ClothingPlan;
  /** "" removes it. */
  powered_by_logo?: string;
  show_sigma_logo?: boolean;
}

const BASE = "/admin/platform/clothing-stores/";

export const fetchClothingStores = async (q?: string): Promise<ClothingStore[]> =>
  (await api.get(BASE, { params: q ? { q } : {} })).data.data;

export const fetchClothingStore = async (id: number | string): Promise<ClothingStore> =>
  (await api.get(`${BASE}${id}/`)).data.data;

export const createClothingStore = async (body: ClothingStoreInput): Promise<ClothingStore> =>
  (await api.post(BASE, body)).data.data;

export const updateClothingStore = async (id: number | string, body: Partial<ClothingStoreInput>): Promise<ClothingStore> =>
  (await api.patch(`${BASE}${id}/`, body)).data.data;

/** Base path for the shared store console (catalogue / customise / analytics). */
export const clothingStoreConsoleBase = (id: number | string) => `${BASE}${id}`;
