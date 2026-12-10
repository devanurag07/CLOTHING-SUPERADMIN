import { useTranslations } from "next-intl";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

import { apiErrorMessage } from "../api";
import { useResource, useStoreConsole } from "../context";
import type { Branding, StoreSettings } from "../types";
import { APP_THEME_DEFAULTS, AppPreview } from "./app-preview";
import { ColorField, ImageField, VideoField } from "./fields";

const HEX = /^#[0-9a-fA-F]{6}$/;

export function CustomiseEditor() {
  const t = useTranslations();
  const { api } = useStoreConsole();
  const res = useResource(async () => {
    const [branding, settings, categories, garments] = await Promise.all([
      api.getBranding(),
      api.getSettings(),
      api.listCategories(),
      api.listGarments({ page_size: 60, is_active: "true" }),
    ]);
    return { branding, settings, categories, garments: garments.results };
  });

  const [branding, setBranding] = useState<Branding | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (res.data) {
      setBranding(res.data.branding);
      setSettings(res.data.settings);
    }
  }, [res.data]);

  if (res.error) return <p className="text-sm text-destructive">{res.error}</p>;
  if (!res.data || !branding || !settings) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Skeleton className="h-[600px]" />
        <Skeleton className="h-[600px]" />
      </div>
    );
  }

  const dirtyBranding = JSON.stringify(branding) !== JSON.stringify(res.data.branding);
  const dirtySettings = JSON.stringify(settings) !== JSON.stringify(res.data.settings);
  const dirty = dirtyBranding || dirtySettings;
  const b = <K extends keyof Branding>(k: K, v: Branding[K]) => setBranding({ ...branding, [k]: v });
  const s = <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => setSettings({ ...settings, [k]: v });

  const save = async () => {
    const badColor = (["theme_primary_color", "theme_bg_color", "theme_accent_color"] as const).find(
      (k) => branding[k] && !HEX.test(branding[k])
    );
    if (badColor) return toast.error(t("toasts.coloursMustLookLike1a2b3c"));
    setSaving(true);
    try {
      const [nextBranding, nextSettings] = await Promise.all([
        dirtyBranding ? api.updateBranding(branding) : Promise.resolve(res.data!.branding),
        dirtySettings ? api.updateSettings(settings) : Promise.resolve(res.data!.settings),
      ]);
      res.setData({ ...res.data!, branding: nextBranding, settings: nextSettings });
      toast.success(t("toasts.savedTheMirrorAppPicksThis"));
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Tabs defaultValue="branding">
          <TabsList>
            <TabsTrigger value="branding">{t("customiseEditor.branding")}</TabsTrigger>
            <TabsTrigger value="display">{t("customiseEditor.catalogueDisplay")}</TabsTrigger>
          </TabsList>

          <TabsContent value="branding" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.logoWelcome")}</CardTitle>
                <CardDescription>{t("customiseEditor.whatCustomersSeeWhenTheyWalk")}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 sm:grid-cols-2">
                <ImageField label={t("customiseEditor.logo")} value={branding.logo_image} onChange={(v) => b("logo_image", v)} aspect="aspect-[3/1]" hint={t("customiseEditor.transparentPngWorksBest")} />
                <ImageField
                  label={t("customiseEditor.homeBackgroundOptional")}
                  value={branding.homepage_doodle_image}
                  onChange={(v) => b("homepage_doodle_image", v)}
                  aspect="aspect-[3/1]"
                />
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="welcome">{t("customiseEditor.welcomeText")}</Label>
                  <Input
                    id="welcome"
                    value={branding.homepage_welcome_text}
                    maxLength={255}
                    onChange={(e) => b("homepage_welcome_text", e.target.value)}
                    placeholder={t("customiseEditor.welcomeToTpl", { name: branding.name })}
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.resultWatermark")}</CardTitle>
                <CardDescription>
                  {t("customiseEditor.bakedOntoTheTopLeftCorner")}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid items-start gap-6 sm:grid-cols-[1fr_160px]">
                <ImageField
                  label={t("customiseEditor.watermarkLogo")}
                  value={settings.watermark_image}
                  onChange={(v) => s("watermark_image", v)}
                  aspect="aspect-[3/1]"
                  hint={t("customiseEditor.aPngWithATransparentBackground")}
                />
                <WatermarkPreview src={settings.watermark_image} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.colours")}</CardTitle>
                <CardDescription>{t("customiseEditor.leaveEmptyToUseTheDefault")}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <ColorField label={t("customiseEditor.primaryButtonsSelected")} value={branding.theme_primary_color} onChange={(v) => b("theme_primary_color", v)} placeholder={APP_THEME_DEFAULTS.primary} />
                <ColorField label={t("customiseEditor.background")} value={branding.theme_bg_color} onChange={(v) => b("theme_bg_color", v)} placeholder={APP_THEME_DEFAULTS.bg} />
                <ColorField label={t("customiseEditor.text")} value={branding.theme_accent_color} onChange={(v) => b("theme_accent_color", v)} placeholder={APP_THEME_DEFAULTS.accent} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.screensaver")}</CardTitle>
              </CardHeader>
              <CardContent>
                <VideoField label={t("customiseEditor.idleVideo")} value={branding.screensaver_video} onChange={(v) => b("screensaver_video", v)} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="display" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.grid")}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>{t("customiseEditor.garmentsPerPage")}</Label>
                  <Select value={String(settings.items_per_page)} onValueChange={(v) => s("items_per_page", Number(v))}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[2, 4, 6, 8, 9, 12, 16].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("customiseEditor.columns")}</Label>
                  <Select value={String(settings.grid_columns)} onValueChange={(v) => s("grid_columns", Number(v))}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.browsing")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                  {t("customiseEditor.customersAlwaysChooseMenOrWomen")}
                </p>
                <ToggleRow title={t("customiseEditor.allTab")} body={t("customiseEditor.showAllOfTheChosenSide")} checked={settings.show_all_category} onChange={(v) => s("show_all_category", v)} />
                <ToggleRow
                  title={t("customiseEditor.categoryImages")}
                  body={t("customiseEditor.showEachCategorySCoverImage")}
                  checked={settings.show_category_images}
                  onChange={(v) => s("show_category_images", v)}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.whoAreYouShoppingForScreen")}</CardTitle>
                <CardDescription>
                  {t("customiseEditor.customersPickMenOrWomenFirst")}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 sm:grid-cols-2">
                <ImageField label={t("customiseEditor.menCardPhoto")} value={settings.male_cover_image} onChange={(v) => s("male_cover_image", v)} aspect="aspect-[4/3]" />
                <ImageField
                  label={t("customiseEditor.womenCardPhoto")}
                  value={settings.female_cover_image}
                  onChange={(v) => s("female_cover_image", v)}
                  aspect="aspect-[4/3]"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("customiseEditor.tryOnPromptAdvanced")}</CardTitle>
                <CardDescription>
                  {t.rich("customiseEditor.promptHelp", { code: (c) => <code>{c}</code> })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea rows={6} value={settings.default_prompt_template} onChange={(e) => s("default_prompt_template", e.target.value)} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-background/95 py-4 backdrop-blur">
          <Button
            variant="outline"
            disabled={!dirty || saving}
            onClick={() => {
              setBranding(res.data!.branding);
              setSettings(res.data!.settings);
            }}
          >
            <RotateCcw className="h-4 w-4" /> {t("customiseEditor.discard")}
          </Button>
          <Button onClick={save} disabled={!dirty || saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {t("customiseEditor.saveChanges")}
          </Button>
        </div>
      </div>

      <div className="lg:sticky lg:top-0 lg:self-start">
        <AppPreview branding={branding} settings={settings} categories={res.data.categories} garments={res.data.garments} />
      </div>
    </div>
  );
}

/** Where the watermark lands on a result — same sizing as the backend (6.7% of height, ≤45% wide, 2% inset). */
function WatermarkPreview({ src }: { src: string }) {
  const t = useTranslations();
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t("customiseEditor.preview")}</p>
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-gradient-to-b from-zinc-300 to-zinc-500">
        <div className="absolute inset-x-[30%] bottom-0 top-[18%] rounded-t-full bg-zinc-600/60" aria-hidden />
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={t("customiseEditor.watermarkPosition")} className="absolute left-[2%] top-[1.5%] h-[6.7%] max-w-[45%] object-contain object-left" />
        ) : (
          <span className="absolute left-[2%] top-[1.5%] rounded bg-black/30 px-1 text-[9px] text-white">{t("customiseEditor.noWatermark")}</span>
        )}
      </div>
    </div>
  );
}

function ToggleRow({ title, body, checked, onChange }: { title: string; body: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-lg border p-3">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{body}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
