import api from "./axios_api";

export interface ClothingStore {
  id: number;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  contact_person: string;
  is_active: boolean;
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
