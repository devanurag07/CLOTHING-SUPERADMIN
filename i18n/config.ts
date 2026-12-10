// Superadmin is English-only (internal tool). Add codes here to offer more languages.
export const locales = ["en"];
export const defaultLocale = "en";
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const rtlLocales = ["ar", "he"];

export const languageNames: Record<string, string> = {
  en: "English",
};

export function isLocale(value: string | null | undefined): value is string {
  return !!value && locales.includes(value);
}

/** Current locale for code outside React (axios). Reads the cookie the switcher sets. */
export function getCurrentLocale(): string {
  if (typeof document === "undefined") return defaultLocale;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`));
  return isLocale(match?.[1]) ? match[1] : defaultLocale;
}

/** Persist the choice and reload so every screen (and its API data) comes back in the new language. */
export function switchLocale(locale: string) {
  if (!isLocale(locale)) return;
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  window.location.reload();
}
