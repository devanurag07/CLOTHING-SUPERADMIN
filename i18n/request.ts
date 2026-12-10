import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale, LOCALE_COOKIE } from "./config";

type Messages = Record<string, unknown>;

/** Missing keys in a locale fall back to English instead of showing the key. */
function withFallback(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const prev = out[key];
    out[key] =
      value && typeof value === "object" && prev && typeof prev === "object"
        ? withFallback(prev as Messages, value as Messages)
        : value;
  }
  return out;
}

// No locale in the URL: the NEXT_LOCALE cookie decides, then the browser language.
export default getRequestConfig(async () => {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const browserLocale = (await headers()).get("accept-language")?.split(",")[0]?.split("-")[0];
  const locale = isLocale(cookieLocale) ? cookieLocale : isLocale(browserLocale) ? browserLocale : defaultLocale;

  const english = (await import("../messages/en.json")).default as Messages;
  const messages =
    locale === defaultLocale
      ? english
      : withFallback(english, (await import(`../messages/${locale}.json`)).default as Messages);

  return { locale, messages };
});
