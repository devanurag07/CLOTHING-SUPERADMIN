import { useTranslations } from "next-intl";
import { ChevronDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

import { apiErrorMessage } from "../api";
import { useStoreConsole } from "../context";
import type { Category, Garment } from "../types";
import { nameFromFilename } from "../upload";
import { CategoryOptions, GENDER_HINTS, ImageField, useGenderHint } from "./fields";

export function GarmentDialog({
  open,
  onOpenChange,
  garment,
  categories,
  defaultCategoryId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  garment?: Garment | null;
  categories: Category[];
  defaultCategoryId?: number;
  onSaved: (garment: Garment) => void;
}) {
  const genderHint = useGenderHint();
  const t = useTranslations();
  const { api } = useStoreConsole();
  const fallbackCategory = categories[0]?.id;
  const [form, setForm] = useState(() => initial(garment, defaultCategoryId ?? fallbackCategory));
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);

  const [lastKey, setLastKey] = useState("");
  const key = `${open}-${garment?.id ?? "new"}`;
  if (key !== lastKey) {
    setLastKey(key);
    setForm(initial(garment, defaultCategoryId ?? fallbackCategory));
    setShowAdvanced(!!garment?.prompt_override);
  }

  const selectedCategory = categories.find((c) => c.id === form.category_id);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.name.trim()) return toast.error(t("toasts.nameIsRequired"));
    if (!form.image_url) return toast.error(t("toasts.uploadTheGarmentImage"));
    if (!form.category_id) return toast.error(t("toasts.chooseACategory"));
    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        image_url: form.image_url,
        category_id: form.category_id,
        is_active: form.is_active,
        prompt_override: form.prompt_override,
      };
      const saved = garment ? await api.updateGarment(garment.id, body) : await api.createGarment(body);
      toast.success(garment ? "Garment updated" : "Garment added");
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{garment ? t("garmentDialog.editGarment") : t("garmentDialog.addGarment")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
          <ImageField
            label={t("garmentDialog.garmentImage")}
            value={form.image_url}
            onChange={(v) => set("image_url", v)}
            onFileSelected={(file) => setForm((f) => (f.name.trim() ? f : { ...f, name: nameFromFilename(file.name) }))}
            hint={t("garmentDialog.aClearPhotoOfTheGarment")}
          />
          <div className="grid content-start gap-4">
            <div className="space-y-2">
              <Label htmlFor="g-name">{t("garmentDialog.name")}</Label>
              <Input id="g-name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder={t("garmentDialog.filledInFromTheFileName")} />
            </div>
            <div className="space-y-2">
              <Label>{t("garmentDialog.category")}</Label>
              <Select value={form.category_id ? String(form.category_id) : ""} onValueChange={(v) => set("category_id", Number(v))}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t("garmentDialog.chooseACategory")} />
                </SelectTrigger>
                <SelectContent>
                  <CategoryOptions categories={categories} />
                </SelectContent>
              </Select>
              {selectedCategory && <p className="text-xs text-muted-foreground">{genderHint(selectedCategory.gender)}.</p>}
            </div>
            <label className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">{t("garmentDialog.active")}</p>
                <p className="text-xs text-muted-foreground">{t("garmentDialog.inactiveGarmentsAreHiddenFromThe")}</p>
              </div>
              <Switch checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
            </label>
            <button
              type="button"
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setShowAdvanced((s) => !s)}
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
              {t("garmentDialog.advancedCustomTryOnPrompt")}
            </button>
            {showAdvanced && (
              <div className="space-y-2">
                <Textarea
                  rows={5}
                  value={form.prompt_override}
                  onChange={(e) => set("prompt_override", e.target.value)}
                  placeholder={t("garmentDialog.promptPlaceholder")}
                />
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("garmentDialog.cancel")}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} {garment ? t("garmentDialog.save") : t("garmentDialog.addGarment")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function initial(garment: Garment | null | undefined, categoryId?: number) {
  return {
    name: garment?.name ?? "",
    image_url: garment?.image_url ?? "",
    category_id: garment?.category_id ?? categoryId ?? 0,
    is_active: garment?.is_active ?? true,
    prompt_override: garment?.prompt_override ?? "",
  };
}
