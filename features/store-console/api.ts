/**
 * Catalogue / customise / analytics API for one clothing store.
 *
 * The same endpoints exist twice on the backend:
 *   clothing-admin  → base "/clothing-store/admin"               (store JWT)
 *   superadmin      → base "/admin/platform/clothing-stores/<id>" (superadmin JWT)
 * so this module takes the axios instance and base path instead of importing them.
 */
import type { AxiosInstance } from "axios";
import axios from "axios";

import type {
  Analytics,
  AnalyticsRange,
  ApiEnvelope,
  Branding,
  BulkAction,
  Category,
  Garment,
  GarmentInput,
  Gender,
  GarmentQuery,
  Paged,
  StoreSettings,
} from "./types";

export interface UploadTicket {
  file_url: string;
  /** UploadThing file key, sent back to confirmImageUpload once the browser upload finishes. */
  key: string;
  upload_url: string;
  upload_fields: Record<string, string>;
}

export function createStoreApi(http: AxiosInstance, base: string) {
  const url = (path: string) => `${base.replace(/\/$/, "")}/${path}`;
  const data = async <T>(p: Promise<{ data: ApiEnvelope<T> }>) => (await p).data.data;

  return {
    base,
    http,

    getBranding: () => data<Branding>(http.get(url("branding/"))),
    updateBranding: (patch: Partial<Branding>) => data<Branding>(http.patch(url("branding/"), patch)),

    getSettings: () => data<StoreSettings>(http.get(url("settings/"))),
    updateSettings: (patch: Partial<StoreSettings>) => data<StoreSettings>(http.patch(url("settings/"), patch)),

    listCategories: (gender?: Gender) =>
      data<Category[]>(http.get(url("categories/"), { params: gender ? { gender } : {} })),
    createCategory: (body: Partial<Category>) => data<Category>(http.post(url("categories/"), body)),
    updateCategory: (id: number, body: Partial<Category>) => data<Category>(http.patch(url(`categories/${id}/`), body)),
    deleteCategory: (id: number) => data<null>(http.delete(url(`categories/${id}/`))),
    reorderCategories: (ids: number[]) => data<null>(http.post(url("categories/reorder/"), { ids })),

    listGarments: (query: GarmentQuery = {}) => {
      const params = Object.fromEntries(
        Object.entries(query).filter(([, v]) => v !== undefined && v !== "" && v !== "all")
      );
      return data<Paged<Garment>>(http.get(url("garments/"), { params }));
    },
    createGarment: (body: GarmentInput) => data<Garment>(http.post(url("garments/"), body)),
    updateGarment: (id: number, body: Partial<GarmentInput>) => data<Garment>(http.patch(url(`garments/${id}/`), body)),
    deleteGarment: (id: number) => data<null>(http.delete(url(`garments/${id}/`))),
    bulkCreateGarments: (garments: GarmentInput[]) => data<Garment[]>(http.post(url("garments/bulk/"), { garments })),
    bulkGarmentAction: (body: BulkAction) => data<{ count: number }>(http.post(url("garments/bulk-action/"), body)),
    reorderGarments: (ids: number[]) => data<null>(http.post(url("garments/reorder/"), { ids })),

    getAnalytics: (range: AnalyticsRange) => data<Analytics>(http.get(url("analytics/"), { params: { range } })),

    getImageUploadTicket: (file: File) =>
      data<UploadTicket>(
        http.get(url("image-upload/"), {
          params: { file_name: file.name, file_type: file.type, file_size: file.size },
        })
      ),
    /** Resolves once UploadThing actually serves the file (not its "being uploaded…" page). */
    confirmImageUpload: (key: string) =>
      data<{ key: string }>(http.post(url("image-upload/"), { key }, { timeout: 120_000 })),
    videoUploadUrl: () => url("video-upload/"),
  };
}

export type StoreApi = ReturnType<typeof createStoreApi>;

/** Human-readable message from an axios error carrying our `{success, message, errors}` envelope. */
export function apiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as Partial<ApiEnvelope<unknown>> & { detail?: string } | undefined;
    if (body?.errors && typeof body.errors === "object") {
      const first = Object.entries(body.errors)[0];
      if (first) return `${body.message ?? fallback} — row ${Number(first[0]) + 1}: ${first[1]}`;
    }
    return body?.message || body?.detail || error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
