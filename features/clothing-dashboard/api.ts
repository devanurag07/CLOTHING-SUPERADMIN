/**
 * All-stores clothing analytics. Same endpoints for super admin and the
 * clothing-superadmin-panel (both JWTs are accepted), so this takes the axios
 * instance instead of importing one.
 */
import type { AxiosInstance } from "axios";

import type { ClothingAnalytics, ClothingFilterOptions, ClothingFilters } from "./types";

const BASE = "/admin/platform/clothing-stores";

export function createClothingDashboardApi(http: AxiosInstance) {
  return {
    getAnalytics: async (f: ClothingFilters): Promise<ClothingAnalytics> => {
      const params: Record<string, string> = { date_range: f.date_range };
      if (f.store_ids?.length) params.store_ids = f.store_ids.join(",");
      if (f.city) params.city = f.city;
      if (f.gender) params.gender = f.gender;
      return (await http.get(`${BASE}/analytics/`, { params })).data.data;
    },
    getFilterOptions: async (): Promise<ClothingFilterOptions> => (await http.get(`${BASE}/filter-options/`)).data.data,
  };
}

export type ClothingDashboardApi = ReturnType<typeof createClothingDashboardApi>;
