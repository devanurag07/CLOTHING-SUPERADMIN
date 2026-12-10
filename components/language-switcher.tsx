"use client";

import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { languageNames, locales, switchLocale } from "@/i18n/config";

export function LanguageSwitcher({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("common");
  if (locales.length < 2) return null; // single-language app: nothing to pick
  return (
    <Select value={locale} onValueChange={switchLocale}>
      <SelectTrigger className={className ?? "w-[160px]"} aria-label={t("language")}>
        <Languages className="h-4 w-4 opacity-60" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {locales.map((code) => (
          <SelectItem key={code} value={code}>
            {languageNames[code]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
