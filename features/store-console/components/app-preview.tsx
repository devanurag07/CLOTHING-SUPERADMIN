import { Camera, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import type { Branding, Category, Garment, Gender, StoreSettings } from "../types";

/** Defaults the clothing-app falls back to when a colour is empty. Keep in sync with clothing-app/lib/theme.ts. */
export const APP_THEME_DEFAULTS = { primary: "#0D3B32", bg: "#000000", accent: "#FFFFFF" };

export function resolveTheme(b: Pick<Branding, "theme_primary_color" | "theme_bg_color" | "theme_accent_color">) {
  return {
    primary: b.theme_primary_color || APP_THEME_DEFAULTS.primary,
    bg: b.theme_bg_color || APP_THEME_DEFAULTS.bg,
    accent: b.theme_accent_color || APP_THEME_DEFAULTS.accent,
  };
}

/** Portrait mirror-screen mock of the clothing-app, driven by unsaved form state. */
export function AppPreview({
  branding,
  settings,
  categories,
  garments,
}: {
  branding: Branding;
  settings: StoreSettings;
  categories: Category[];
  garments: Garment[];
}) {
  const [screen, setScreen] = useState<"home" | "catalogue">("catalogue");
  const theme = resolveTheme(branding);

  return (
    <div className="space-y-3">
      <div className="flex justify-center gap-1 rounded-lg bg-muted p-1 text-sm">
        {(["home", "catalogue"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setScreen(s)}
            className={cn("flex-1 rounded-md px-3 py-1 capitalize", screen === s ? "bg-background shadow-sm" : "text-muted-foreground")}
          >
            {s}
          </button>
        ))}
      </div>
      <div
        className="mx-auto aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-[28px] border-[6px] border-neutral-900 shadow-xl"
        style={{ background: theme.bg, color: theme.accent }}
      >
        {screen === "home" ? (
          <HomeScreen branding={branding} theme={theme} />
        ) : (
          <CatalogueScreen branding={branding} settings={settings} categories={categories} garments={garments} theme={theme} />
        )}
      </div>
      <p className="text-center text-xs text-muted-foreground">Preview of the mirror app · unsaved changes included</p>
    </div>
  );
}

type Theme = ReturnType<typeof resolveTheme>;

function Logo({ branding, className }: { branding: Branding; className?: string }) {
  return branding.logo_image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={branding.logo_image} alt="" className={cn("object-contain", className)} />
  ) : (
    <span className="text-sm font-semibold">{branding.name}</span>
  );
}

function HomeScreen({ branding, theme }: { branding: Branding; theme: Theme }) {
  return (
    <div className="relative flex h-full flex-col items-center justify-between p-6 text-center">
      {branding.homepage_doodle_image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={branding.homepage_doodle_image} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30" />
      )}
      <Logo branding={branding} className="relative mt-6 h-12 max-w-[70%]" />
      <div className="relative space-y-3">
        <p className="text-2xl font-semibold leading-tight">{branding.homepage_welcome_text || `Welcome to ${branding.name}`}</p>
        <p className="text-xs opacity-70">Try on our collection in seconds</p>
      </div>
      <div
        className="relative mb-6 flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
        style={{ background: theme.primary, color: "#fff" }}
      >
        <Camera className="h-4 w-4" /> Start
      </div>
    </div>
  );
}

function CatalogueScreen({
  branding,
  settings,
  categories,
  garments,
  theme,
}: {
  branding: Branding;
  settings: StoreSettings;
  categories: Category[];
  garments: Garment[];
  theme: Theme;
}) {
  // Level 1 is Men / Women; unisex categories show on both sides.
  const [gender, setGender] = useState<"male" | "female">(() =>
    categories.some((c) => c.gender === "male") || !categories.some((c) => c.gender === "female") ? "male" : "female"
  );
  const onSide = (g: Gender) => g === gender || g === "unisex";
  const visible = categories.filter((c) => c.is_visible && (c.garment_count ?? 0) > 0 && onSide(c.gender));
  const tabs = [...(settings.show_all_category ? [{ id: 0, name: "All", image_url: "" }] : []), ...visible];
  const [tab, setTab] = useState<number | null>(null);
  const activeTab = tabs.some((t) => t.id === tab) ? (tab as number) : tabs[0]?.id ?? 0;

  const items = useMemo(
    () =>
      garments
        .filter((g) => g.is_active)
        .filter((g) => onSide(g.gender))
        .filter((g) => activeTab === 0 || g.category_id === activeTab)
        .slice(0, settings.items_per_page),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [garments, activeTab, gender, settings.items_per_page]
  );
  const placeholders = Math.max(0, Math.min(settings.items_per_page, 6) - items.length);

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <Logo branding={branding} className="h-6 max-w-[45%]" />
        {(
          <div className="flex rounded-full p-0.5 text-[10px]" style={{ background: `${theme.accent}22` }}>
            {(["male", "female"] as const).map((g) => (
              <button
                key={g}
                onClick={() => setGender(g)}
                className="rounded-full px-2 py-0.5 capitalize"
                style={gender === g ? { background: theme.primary, color: "#fff" } : undefined}
              >
                {g === "male" ? "Men" : "Women"}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="text-base font-semibold">{gender === "male" ? "Men’s" : "Women’s"} collection</p>
      <div className="flex gap-1.5 overflow-hidden">
        {tabs.length === 0 && <span className="text-[10px] opacity-60">Add garments to see categories</span>}
        {tabs.map((c) => (
          <button
            key={c.id}
            onClick={() => setTab(c.id)}
            className="flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px]"
            style={
              activeTab === c.id
                ? { background: theme.primary, borderColor: theme.primary, color: "#fff" }
                : { borderColor: `${theme.accent}44` }
            }
          >
            {settings.show_category_images && c.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.image_url} alt="" className="h-3.5 w-3.5 rounded-full object-cover" />
            )}
            {c.name}
          </button>
        ))}
      </div>
      <div
        className="grid min-h-0 flex-1 content-start gap-2 overflow-hidden"
        style={{ gridTemplateColumns: `repeat(${settings.grid_columns}, minmax(0, 1fr))` }}
      >
        {items.map((g) => (
          <div key={g.id} className="overflow-hidden rounded-lg" style={{ background: `${theme.accent}14` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.image_url} alt="" className="aspect-[3/4] w-full object-cover" />
            <p className="truncate px-1.5 py-1 text-[9px]">{g.name}</p>
          </div>
        ))}
        {Array.from({ length: placeholders }).map((_, i) => (
          <div key={`p${i}`} className="aspect-[3/4] rounded-lg" style={{ background: `${theme.accent}10` }} />
        ))}
      </div>
      <div className="flex items-center justify-center gap-3 text-[10px] opacity-70">
        <ChevronLeft className="h-3 w-3" /> 1 / {Math.max(1, Math.ceil(garments.length / settings.items_per_page))}
        <ChevronRight className="h-3 w-3" />
      </div>
    </div>
  );
}
