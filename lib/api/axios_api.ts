import { getCurrentLocale } from "@/i18n/config";
import axios from "axios";
import { API_BASE_URL, REFRESH_TOKEN_KEY, TOKEN_KEY } from "@/lib/constants";
import { rewriteUtfsUrls } from "@/lib/cdn-url";

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  // API messages come back in the UI language. Catalog data is NOT translated here
  // (no X-Translate-Content): admins edit it and must see what they saved.
  config.headers["Accept-Language"] = getCurrentLocale();
  if (typeof window !== "undefined") {
    const token =
      sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.data) {
      response.data = rewriteUtfsUrls(response.data);
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      if (!window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;
