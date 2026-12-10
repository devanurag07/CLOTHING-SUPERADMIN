// Own keys, so signing in here never clobbers a super admin session in the same browser.
export const TOKEN_KEY = "access-clothing-admin";
export const REFRESH_TOKEN_KEY = "refresh-clothing-admin";
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.trymystyle.co.in/api";
