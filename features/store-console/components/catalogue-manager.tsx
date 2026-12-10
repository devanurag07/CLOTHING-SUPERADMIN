import { useTranslations } from "next-intl";
import {
  EyeOff,
  FolderInput,
  GripVertical,
  ImagePlus,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Shirt,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { apiErrorMessage } from "../api";
import { useResource, useStoreConsole } from "../context";
import { GENDERS, type Garment, type Gender, type GarmentQuery } from "../types";
import { CategoryDialog } from "./category-manager";
import { CategoryOptions, GENDER_LABELS, GenderTabs, useGenderLabel } from "./fields";
import { GarmentDialog } from "./garment-dialog";

const PAGE_SIZE = 60;
const REORDER_PAGE_SIZE = 200;

export function CatalogueManager() {
  const genderLabel = useGenderLabel();
  const t = useTranslations();
  const { api, bulkUploadHref } = useStoreConsole();
  const categoriesRes = useResource(() => api.listCategories());
  const allCategories = categoriesRes.data ?? [];

  const [category, setCategory] = useState<number | "all">("all");
  // Level 1: gender. Level 2: category within that gender.
  const [gender, setGender] = useState<Gender>("male");
  const categories = allCategories.filter((c) => c.gender === gender);
  const genderCounts = useMemo(() => {
    const counts: Partial<Record<Gender, number>> = {};
    for (const c of allCategories) counts[c.gender] = (counts[c.gender] ?? 0) + (c.garment_count ?? 0);
    return counts;
  }, [allCategories]);

  // Start on the first gender that has categories.
  const [genderPicked, setGenderPicked] = useState(false);
  useEffect(() => {
    if (genderPicked || !allCategories.length) return;
    const first = GENDERS.find((g) => allCategories.some((c) => c.gender === g));
    if (first) setGender(first);
    setGenderPicked(true);
  }, [allCategories, genderPicked]);
  const pickGender = (g: Gender) => {
    setGender(g);
    setCategory("all");
  };
  const [status, setStatus] = useState<"all" | "true" | "false">("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [category, gender, status, q]);

  // Drag-to-reorder only makes sense when looking at one whole, unfiltered category.
  const reorderMode = category !== "all" && status === "all" && !q;
  const query: GarmentQuery = {
    category,
    gender,
    is_active: status === "all" ? undefined : status,
    q,
    page: reorderMode ? 1 : page,
    page_size: reorderMode ? REORDER_PAGE_SIZE : PAGE_SIZE,
  };
  const garmentsRes = useResource(() => api.listGarments(query), [JSON.stringify(query)]);
  const garments = garmentsRes.data?.results ?? [];
  const total = garmentsRes.data?.total ?? 0;
  const canReorder = reorderMode && total <= REORDER_PAGE_SIZE && garments.length > 1;

  const [selected, setSelected] = useState<Set<number>>(new Set());
  useEffect(() => setSelected(new Set()), [JSON.stringify(query)]);

  const [editing, setEditing] = useState<Garment | null>(null);
  const [garmentDialog, setGarmentDialog] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);

  const refresh = () => {
    garmentsRes.reload();
    categoriesRes.reload();
  };

  const patchLocal = (id: number, patch: Partial<Garment>) =>
    garmentsRes.setData((d) => (d ? { ...d, results: d.results.map((g) => (g.id === id ? { ...g, ...patch } : g)) } : d));

  const toggleActive = async (g: Garment, is_active: boolean) => {
    patchLocal(g.id, { is_active });
    try {
      await api.updateGarment(g.id, { is_active });
    } catch (e) {
      patchLocal(g.id, { is_active: !is_active });
      toast.error(apiErrorMessage(e));
    }
  };

  /** One-click re-categorise from the card. */
  const moveGarment = async (g: Garment, categoryId: number) => {
    if (categoryId === g.category_id) return;
    const target = allCategories.find((c) => c.id === categoryId);
    try {
      await api.updateGarment(g.id, { category_id: categoryId });
      toast.success(`${g.name} → ${target?.name} (${genderLabel(target?.gender ?? "unisex")})`);
      refresh();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  };

  const bulk = async (body: Parameters<typeof api.bulkGarmentAction>[0], success: string) => {
    setBusy(true);
    try {
      const { count } = await api.bulkGarmentAction(body);
      toast.success(`${count} ${success}`);
      setSelected(new Set());
      refresh();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const onDrop = async (targetId: number) => {
    if (dragId === null || dragId === targetId) return;
    const ids = garments.map((g) => g.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    const byId = new Map(garments.map((g) => [g.id, g]));
    garmentsRes.setData((d) => (d ? { ...d, results: ids.map((id) => byId.get(id)!) } : d));
    setDragId(null);
    try {
      await api.reorderGarments(ids);
    } catch (e) {
      toast.error(apiErrorMessage(e));
      garmentsRes.reload();
    }
  };

  const allCount = useMemo(() => categories.reduce((n, c) => n + (c.garment_count ?? 0), 0), [categories]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const noCategories = !categoriesRes.loading && categories.length === 0;
  const storeHasNoCategories = !categoriesRes.loading && allCategories.length === 0;

  return (
    <div className="space-y-5">
      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("catalogueManager.searchGarments")} className="pl-9" />
        </div>
        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("catalogueManager.anyStatus")}</SelectItem>
            <SelectItem value="true">{t("catalogueManager.active")}</SelectItem>
            <SelectItem value="false">{t("catalogueManager.inactive")}</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" asChild disabled={storeHasNoCategories}>
          <Link href={bulkUploadHref}>
            <Upload className="h-4 w-4" /> {t("catalogueManager.bulkUpload")}
          </Link>
        </Button>
        <Button
          disabled={storeHasNoCategories}
          onClick={() => {
            setEditing(null);
            setGarmentDialog(true);
          }}
        >
          <Plus className="h-4 w-4" /> {t("catalogueManager.addGarment")}
        </Button>
      </div>

      {/* Level 1: gender */}
      <GenderTabs value={gender} onChange={pickGender} counts={genderCounts} />

      {/* Level 2: categories of that gender */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <CategoryChip active={category === "all"} onClick={() => setCategory("all")} label={t("catalogueManager.all")} count={allCount} />
        {categories.map((c) => (
          <CategoryChip
            key={c.id}
            active={category === c.id}
            onClick={() => setCategory(c.id)}
            label={c.name}
            count={c.garment_count ?? 0}
            muted={!c.is_visible}
          />
        ))}
        <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setCategoryDialog(true)}>
          <Plus className="h-4 w-4" /> {t("catalogueManager.category")}
        </Button>
      </div>

      {canReorder && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <GripVertical className="h-3.5 w-3.5" /> {t("catalogueManager.dragCardsToChangeTheOrder")}
        </p>
      )}

      {/* Selection bar */}
      {selected.size > 0 && (
        <Card className="sticky top-0 z-10 flex flex-row flex-wrap items-center gap-2 border-primary/30 bg-accent p-3">
          <span className="mr-2 text-sm font-medium">{t("catalogueManager.selectedMsg", { count: selected.size })}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" disabled={busy}>
                <FolderInput className="h-4 w-4" /> {t("catalogueManager.moveTo")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>{t("catalogueManager.moveToCategory")}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {allCategories.map((c) => (
                <DropdownMenuItem key={c.id} onClick={() => bulk({ action: "move", ids: [...selected], category_id: c.id }, "garments moved")}>
                  {c.name} <span className="ml-auto text-xs text-muted-foreground">{genderLabel(c.gender)}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => bulk({ action: "activate", ids: [...selected] }, "garments activated")}>
            {t("catalogueManager.activate")}
          </Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => bulk({ action: "deactivate", ids: [...selected] }, "garments hidden")}>
            <EyeOff className="h-4 w-4" /> {t("catalogueManager.hide")}
          </Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmDelete([...selected])}>
            <Trash2 className="h-4 w-4" /> {t("catalogueManager.delete")}
          </Button>
          <div className="flex-1" />
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set(garments.map((g) => g.id)))}>
            {t("catalogueManager.selectAllOnPage")}
          </Button>
          <Button variant="ghost" size="icon" aria-label={t("catalogueManager.clearSelection")} onClick={() => setSelected(new Set())}>
            <X className="h-4 w-4" />
          </Button>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        </Card>
      )}

      {garmentsRes.error && <p className="text-sm text-destructive">{garmentsRes.error}</p>}

      {/* Grid */}
      {noCategories ? (
        <EmptyState
          title={t("catalogueManager.noGenderCategoriesYet", { gender })}
          body={
            gender === "unisex"
              ? t("catalogueManager.unisexCategoriesShowUpForBoth")
              : t("catalogueManager.customersWhoPick", { gender })
          }
          action={
            <Button onClick={() => setCategoryDialog(true)}>
              <Plus className="h-4 w-4" /> {t("catalogueManager.newCategoryMsg", { gender })}
            </Button>
          }
        />
      ) : garmentsRes.loading && !garmentsRes.data ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full" />
          ))}
        </div>
      ) : garments.length === 0 ? (
        <EmptyState
          title={q || status !== "all" ? t("catalogueManager.noGarmentsMatchTheseFilters") : t("catalogueManager.noGenderGarmentsYet", { gender })}
          body={t("catalogueManager.uploadGarmentPhotosOneByOne")}
          action={
            <Button asChild>
              <Link href={bulkUploadHref}>
                <ImagePlus className="h-4 w-4" /> {t("catalogueManager.uploadGarments")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div className={cn("grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5", garmentsRes.loading && "opacity-60")}>
          {garments.map((g) => (
            <Card
              key={g.id}
              draggable={canReorder}
              onDragStart={() => setDragId(g.id)}
              onDragOver={(e) => canReorder && e.preventDefault()}
              onDrop={() => onDrop(g.id)}
              onDragEnd={() => setDragId(null)}
              className={cn(
                "group gap-0 overflow-hidden p-0 transition-shadow",
                selected.has(g.id) && "ring-2 ring-primary",
                dragId === g.id && "opacity-40",
                canReorder && "cursor-grab"
              )}
            >
              <div className="relative aspect-[3/4] bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.image_url} alt={g.name} loading="lazy" className={cn("h-full w-full object-cover", !g.is_active && "opacity-40 grayscale")} />
                <div className="absolute left-2 top-2">
                  <Checkbox
                    checked={selected.has(g.id)}
                    onCheckedChange={(v) =>
                      setSelected((s) => {
                        const next = new Set(s);
                        if (v) next.add(g.id);
                        else next.delete(g.id);
                        return next;
                      })
                    }
                    className="bg-background/90"
                    aria-label={t("catalogueManager.selectTpl", { name: g.name })}
                  />
                </div>
                <div className="absolute right-1 top-1">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="secondary" size="icon" className="h-7 w-7 bg-background/90" aria-label={t("catalogueManager.actions")}>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          setEditing(g);
                          setGarmentDialog(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" /> {t("catalogueManager.edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete([g.id])}>
                        <Trash2 className="h-4 w-4" /> {t("catalogueManager.delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {!g.is_active && (
                  <Badge variant="secondary" className="absolute bottom-2 left-2">
                    {t("catalogueManager.hidden")}
                  </Badge>
                )}
              </div>
              <div className="space-y-2 p-3">
                <p className="truncate text-sm font-medium" title={g.name}>
                  {g.name}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <Select value={String(g.category_id)} onValueChange={(v) => moveGarment(g, Number(v))}>
                    <SelectTrigger size="sm" className="h-7 min-w-0 flex-1 px-2 text-xs" aria-label={t("catalogueManager.categoryForTpl", { name: g.name })}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <CategoryOptions categories={allCategories} />
                    </SelectContent>
                  </Select>
                  <Switch checked={g.is_active} onCheckedChange={(v) => toggleActive(g, v)} aria-label={t("catalogueManager.active")} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {!reorderMode && pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            {t("catalogueManager.previous")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {t("catalogueManager.pageOfGarmentsMsg", { page, pages, total })}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
            {t("catalogueManager.next")}
          </Button>
        </div>
      )}

      <GarmentDialog
        open={garmentDialog}
        onOpenChange={setGarmentDialog}
        garment={editing}
        categories={allCategories}
        defaultCategoryId={category === "all" ? categories[0]?.id : category}
        onSaved={refresh}
      />
      <CategoryDialog
        open={categoryDialog}
        onOpenChange={setCategoryDialog}
        defaultGender={gender}
        onSaved={(c) => {
          categoriesRes.reload();
          setGender(c.gender);
          setCategory(c.id);
        }}
      />

      <AlertDialog open={!!confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("catalogueManager.deleteGarmentsTitle", { count: confirmDelete?.length ?? 0 })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("catalogueManager.theyDisappearFromTheMirrorApp")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("catalogueManager.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmDelete) bulk({ action: "delete", ids: confirmDelete }, "garments deleted");
                setConfirmDelete(null);
              }}
            >
              {t("catalogueManager.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CategoryChip({
  label,
  count,
  active,
  muted,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  muted?: boolean;
  onClick: () => void;
}) {
  const t = useTranslations();
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
        muted && !active && "text-muted-foreground"
      )}
      title={muted ? t("catalogueManager.hiddenFromTheMirrorApp") : undefined}
    >
      {muted && <EyeOff className="h-3.5 w-3.5" />}
      {label}
      <span className={cn("text-xs", active ? "text-primary-foreground/70" : "text-muted-foreground")}>{count}</span>
    </button>
  );
}

function EmptyState({ title, body, action }: { title: string; body: string; action: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-4 px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent">
        <Shirt className="h-6 w-6 text-primary" />
      </div>
      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      </div>
      {action}
    </Card>
  );
}
