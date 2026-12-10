import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, FolderOpen, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

import { apiErrorMessage } from "../api";
import { useResource, useStoreConsole } from "../context";
import { GENDERS, type Category, type Gender } from "../types";
import { GENDER_HINTS, GENDER_LABELS, GenderSelect, ImageField, useGenderLabel, useGenderHint } from "./fields";

export function CategoryDialog({
  open,
  onOpenChange,
  category,
  defaultGender = "male",
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: Category | null;
  /** Gender for a new category (e.g. the tab the user is on). */
  defaultGender?: Gender;
  onSaved: (category: Category) => void;
}) {
  const genderHint = useGenderHint();
  const t = useTranslations();
  const { api } = useStoreConsole();
  const [name, setName] = useState(category?.name ?? "");
  const [gender, setGender] = useState<Gender>(category?.gender ?? defaultGender);
  const [image, setImage] = useState(category?.image_url ?? "");
  const [saving, setSaving] = useState(false);

  // Reset the form each time the dialog opens for a different category.
  const [lastKey, setLastKey] = useState<string>("");
  const key = `${open}-${category?.id ?? "new"}-${defaultGender}`;
  if (key !== lastKey) {
    setLastKey(key);
    setName(category?.name ?? "");
    setGender(category?.gender ?? defaultGender);
    setImage(category?.image_url ?? "");
  }

  const save = async () => {
    if (!name.trim()) return toast.error(t("toasts.giveTheCategoryAName"));
    setSaving(true);
    try {
      const body = { name: name.trim(), gender, image_url: image };
      const saved = category ? await api.updateCategory(category.id, body) : await api.createCategory(body);
      toast.success(category ? "Category updated" : "Category created");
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{category ? t("categoryManager.editCategory") : t("categoryManager.newCategory")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-2">
            <Label>{t("categoryManager.for")}</Label>
            <GenderSelect value={gender} onChange={setGender} />
            <p className="text-xs text-muted-foreground">
              {genderHint(gender)}.
              {category && gender !== category.gender && <> {t("categoryManager.garmentsMoveWithIt")}</>}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cat-name">{t("categoryManager.name")}</Label>
            <Input
              id="cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={gender === "female" ? t("categoryManager.eGLehenga") : t("categoryManager.eGSherwani")}
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
          </div>
          <ImageField
            label={t("categoryManager.coverImageOptional")}
            value={image}
            onChange={setImage}
            aspect="aspect-[4/3]"
            hint={t("categoryManager.shownOnTheCategoryTabIn")}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("categoryManager.cancel")}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("categoryManager.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CategoryManager() {
  const genderHint = useGenderHint();
  const genderLabel = useGenderLabel();
  const t = useTranslations();
  const { api } = useStoreConsole();
  const { data: categories, loading, error, setData, reload } = useResource(() => api.listCategories());
  const [editing, setEditing] = useState<Category | null>(null);
  const [newGender, setNewGender] = useState<Gender>("male");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const openNew = (gender: Gender) => {
    setEditing(null);
    setNewGender(gender);
    setDialogOpen(true);
  };

  /** Reorders within one gender group; customers only ever see one group at a time. */
  const move = async (group: Category[], index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= group.length) return;
    const next = [...group];
    [next[index], next[target]] = [next[target], next[index]];
    const others = (categories ?? []).filter((c) => c.gender !== group[0].gender);
    setData([...others, ...next.map((c, i) => ({ ...c, order: i + 1 }))]);
    try {
      await api.reorderCategories(next.map((c) => c.id));
    } catch (e) {
      toast.error(apiErrorMessage(e));
      reload();
    }
  };

  const toggleVisible = async (category: Category, is_visible: boolean) => {
    setData((categories ?? []).map((c) => (c.id === category.id ? { ...c, is_visible } : c)));
    try {
      await api.updateCategory(category.id, { is_visible });
    } catch (e) {
      toast.error(apiErrorMessage(e));
      reload();
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await api.deleteCategory(deleting.id);
      setData((categories ?? []).filter((c) => c.id !== deleting.id));
      toast.success(t("toasts.categoryDeleted"));
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-8">
      <p className="text-sm text-muted-foreground">
        {t("categoryManager.customersFirstChoose")} <strong>{t("categoryManager.men")}</strong> {t("categoryManager.or")} <strong>{t("categoryManager.women")}</strong>{t("categoryManager.thenBrowseThatSideSCategories")}
      </p>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {loading && !categories ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : (
        GENDERS.map((gender) => {
          const group = (categories ?? []).filter((c) => c.gender === gender).sort((a, b) => a.order - b.order);
          return (
            <section key={gender} className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{genderLabel(gender)}</h2>
                  <p className="text-xs text-muted-foreground">{genderHint(gender)}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => openNew(gender)}>
                  <Plus className="h-4 w-4" /> {t("categoryManager.categoryMsg", { gender: genderLabel(gender) })}
                </Button>
              </div>
              {group.length === 0 ? (
                <Card className="flex flex-row items-center gap-3 p-4 text-sm text-muted-foreground">
                  <FolderOpen className="h-5 w-5" /> {t("categoryManager.noCategoriesYetMsg", { gender })}
                </Card>
              ) : (
                <div className="space-y-2">
                  {group.map((category, index) => (
                    <Card key={category.id} className="flex flex-row items-center gap-4 p-3">
                      <div className="flex flex-col">
                        <Button variant="ghost" size="icon" className="h-7 w-7" disabled={index === 0} onClick={() => move(group, index, -1)} aria-label={t("categoryManager.moveUp")}>
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={index === group.length - 1}
                          onClick={() => move(group, index, 1)}
                          aria-label={t("categoryManager.moveDown")}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-muted">
                        {category.image_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={category.image_url} alt="" className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{category.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{category.garment_count ?? 0} {t("categoryManager.garments")}</p>
                      </div>
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Switch checked={category.is_visible} onCheckedChange={(v) => toggleVisible(category, v)} />
                        <span className="hidden sm:inline">{category.is_visible ? t("categoryManager.visible") : t("categoryManager.hidden")}</span>
                      </label>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("categoryManager.edit")}
                        onClick={() => {
                          setEditing(category);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={t("categoryManager.delete")} onClick={() => setDeleting(category)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          );
        })
      )}

      <CategoryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        category={editing}
        defaultGender={newGender}
        onSaved={() => reload()}
      />

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("categoryManager.delete2")}{deleting?.name}” ({deleting && genderLabel(deleting.gender)})?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.garment_count
                ? t("categoryManager.itStillHasGarmentSTpl", { garment_count: deleting.garment_count })
                : t("categoryManager.thisCanTBeUndone")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("categoryManager.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={remove} disabled={!!deleting?.garment_count}>
              {t("categoryManager.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
