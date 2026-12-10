import { useTranslations } from "next-intl";
import { AlertCircle, Check, ImagePlus, Loader2, Plus, RotateCw, Tags, Trash2, UploadCloud, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { apiErrorMessage } from "../api";
import { useResource, useStoreConsole } from "../context";
import type { Category, GarmentInput } from "../types";
import { IMAGE_ACCEPT, nameFromFilename, uploadImage, validateImage } from "../upload";
import { CategoryDialog } from "./category-manager";
import { CategoryOptions, GENDER_LABELS, useGenderLabel } from "./fields";

const CONCURRENCY = 4;
const SAVE_CHUNK = 500;
const NEW_CATEGORY = "__new";

type RowStatus = "queued" | "uploading" | "done" | "error";
interface Row {
  key: string;
  file: File;
  preview: string;
  name: string;
  categoryId: number | null;
  status: RowStatus;
  progress: number;
  url?: string;
  error?: string;
}

/**
 * Bulk upload in two steps:
 *   1. Drop photos — each uploads straight away; names come from file names (editable).
 *   2. Give them categories — one dropdown applies to the selected photos, or to all photos when none are selected.
 */
export function BulkUpload() {
  const genderLabel = useGenderLabel();
  const t = useTranslations();
  const { api, catalogueHref } = useStoreConsole();
  const router = useRouter();
  const categoriesRes = useResource(() => api.listCategories());
  const categories = useMemo(() => categoriesRes.data ?? [], [categoriesRes.data]);

  const [rows, setRows] = useState<Row[]>([]);
  /** Category given to photos added later (the last "apply to all" choice). */
  const [defaultCategory, setDefaultCategory] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [onlyUncategorised, setOnlyUncategorised] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inFlight = useRef(new Set<string>());
  const lastClicked = useRef<number | null>(null);
  const nameRefs = useRef(new Map<string, HTMLInputElement>());
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  // Free object URLs when the page unmounts.
  useEffect(() => () => rowsRef.current.forEach((r) => URL.revokeObjectURL(r.preview)), []);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // ── Upload queue (4 at a time, straight to UploadThing) ──────────────────
  const pump = useCallback(() => {
    while (inFlight.current.size < CONCURRENCY) {
      const next = rowsRef.current.find((r) => r.status === "queued" && !inFlight.current.has(r.key));
      if (!next) return;
      inFlight.current.add(next.key);
      update(next.key, { status: "uploading", progress: 0, error: undefined });
      uploadImage(api, next.file, (progress) => update(next.key, { progress }))
        .then((url) => update(next.key, { status: "done", url, progress: 100 }))
        .catch((e) => update(next.key, { status: "error", error: e instanceof Error ? e.message : "Upload failed" }))
        .finally(() => {
          inFlight.current.delete(next.key);
          pump();
        });
    }
  }, [api]);

  useEffect(() => {
    if (rows.some((r) => r.status === "queued")) pump();
  }, [rows, pump]);

  const addFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    const rejected = list.filter((f) => validateImage(f));
    const accepted = list.filter((f) => !validateImage(f));
    if (rejected.length) toast.error(t("toasts.fileSSkippedOnlyJpgTpl", { count: rejected.length }));
    if (!accepted.length) return;
    setRows((rs) => [
      ...rs,
      ...accepted.map((file) => ({
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file),
        name: nameFromFilename(file.name),
        categoryId: defaultCategory,
        status: "queued" as const,
        progress: 0,
      })),
    ]);
  };

  const removeKeys = (keys: Set<string>) => {
    setRows((rs) => {
      rs.filter((r) => keys.has(r.key)).forEach((r) => URL.revokeObjectURL(r.preview));
      return rs.filter((r) => !keys.has(r.key));
    });
    setSelected((s) => new Set([...s].filter((k) => !keys.has(k))));
  };

  const retry = (keys?: Set<string>) =>
    setRows((rs) => rs.map((r) => (r.status === "error" && (!keys || keys.has(r.key)) ? { ...r, status: "queued", progress: 0 } : r)));

  /** The one category action: selected photos if any, otherwise every photo. */
  const applyCategory = (categoryId: number, name?: string) => {
    const label = name ?? categories.find((c) => c.id === categoryId)?.name ?? "category";
    if (selected.size) {
      setRows((rs) => rs.map((r) => (selected.has(r.key) ? { ...r, categoryId } : r)));
      toast.success(t("toasts.msgTpl", { count: selected.size, label }));
      setSelected(new Set());
    } else {
      setRows((rs) => rs.map((r) => ({ ...r, categoryId })));
      setDefaultCategory(categoryId);
      toast.success(t("toasts.allPhotosYouCanStillTpl", { label }));
    }
  };

  // ── Derived state ──────────────────────────────────────────────────────
  const counts = useMemo(
    () => ({
      done: rows.filter((r) => r.status === "done").length,
      failed: rows.filter((r) => r.status === "error").length,
      pending: rows.filter((r) => r.status === "queued" || r.status === "uploading").length,
      uncategorised: rows.filter((r) => !r.categoryId).length,
      unnamed: rows.filter((r) => !r.name.trim()).length,
    }),
    [rows]
  );
  const visible = onlyUncategorised ? rows.filter((r) => !r.categoryId) : rows;
  const allVisibleSelected = visible.length > 0 && visible.every((r) => selected.has(r.key));
  const ready = rows.filter((r) => r.status === "done" && r.url);
  const canSave = ready.length > 0 && counts.pending === 0 && counts.uncategorised === 0 && counts.unnamed === 0 && !saving;
  const uploadPercent = rows.length ? Math.round(((counts.done + counts.failed) / rows.length) * 100) : 0;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const saveHint =
    counts.pending > 0
      ? `Uploading ${counts.pending} more…`
      : counts.uncategorised > 0
        ? `${plural(counts.uncategorised, "photo")} still need a category`
        : counts.unnamed > 0
          ? `${plural(counts.unnamed, "photo")} need a name`
          : counts.failed > 0
            ? `${plural(counts.failed, "failed upload")} won’t be saved`
            : "Ready to save";

  const breakdown = useMemo(() => {
    const byCat = new Map<number, number>();
    for (const r of rows) if (r.categoryId) byCat.set(r.categoryId, (byCat.get(r.categoryId) ?? 0) + 1);
    return [...byCat.entries()]
      .map(([id, n]) => ({ cat: categories.find((c) => c.id === id), n }))
      .filter((x): x is { cat: Category; n: number } => !!x.cat)
      .sort((a, b) => b.n - a.n);
  }, [rows, categories]);

  // ── Selection (click, shift-click for ranges) ────────────────────────────
  const toggle = (index: number, shift: boolean) => {
    const row = visible[index];
    const anchor = lastClicked.current; // read now — the updater below runs later
    setSelected((s) => {
      const next = new Set(s);
      if (shift && anchor !== null) {
        const [a, b] = [anchor, index].sort((x, y) => x - y);
        const on = !s.has(row.key);
        visible.slice(a, b + 1).forEach((r) => (on ? next.add(r.key) : next.delete(r.key)));
      } else if (next.has(row.key)) next.delete(row.key);
      else next.add(row.key);
      return next;
    });
    lastClicked.current = index;
  };

  const save = async () => {
    const payload: GarmentInput[] = ready.map((r) => ({ name: r.name.trim(), image_url: r.url!, category_id: r.categoryId! }));
    setSaving(true);
    try {
      for (let i = 0; i < payload.length; i += SAVE_CHUNK) {
        await api.bulkCreateGarments(payload.slice(i, i + SAVE_CHUNK));
      }
      toast.success(t("toasts.garmentsAddedToTheCatalogueTpl", { count: payload.length }));
      ready.forEach((r) => URL.revokeObjectURL(r.preview));
      router.push(catalogueHref);
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not save garments"));
    } finally {
      setSaving(false);
    }
  };

  const fileInput = (
    <input
      ref={input}
      type="file"
      multiple
      accept={IMAGE_ACCEPT}
      className="hidden"
      onChange={(e) => {
        if (e.target.files) addFiles(e.target.files);
        e.target.value = "";
      }}
    />
  );

  const dropHandlers = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      addFiles(e.dataTransfer.files);
    },
  };

  const categoryDialogEl = (
    <CategoryDialog
      open={categoryDialog}
      onOpenChange={setCategoryDialog}
      onSaved={(c) => {
        categoriesRes.reload();
        if (rows.length) applyCategory(c.id, c.name);
      }}
    />
  );

  // ── Step 1: nothing added yet ────────────────────────────────────────────
  if (rows.length === 0) {
    return (
      <div
        {...dropHandlers}
        onClick={() => input.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed bg-card px-6 py-20 text-center transition-colors",
          dragging ? "border-primary bg-accent" : "hover:border-primary/50"
        )}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent">
          <UploadCloud className="h-7 w-7 text-primary" />
        </div>
        <div className="space-y-1">
          <p className="text-lg font-medium">{t("bulkUpload.dropGarmentPhotosHereOrClick")}</p>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {t("bulkUpload.addAsManyAsYouLike")}<span className="font-mono text-xs">{t("bulkUpload.silkKurtaJpg")}</span> {t("bulkUpload.silkKurtaYouLlChooseCategories")}
          </p>
        </div>
        {fileInput}
        {categoryDialogEl}
      </div>
    );
  }

  // ── Step 2: review, categorise, save ─────────────────────────────────────
  return (
    <div className="space-y-4" {...dropHandlers}>
      {/* Upload status */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-sm">
          <strong>{plural(rows.length, "photo")}</strong>
          <span className="text-muted-foreground">
            {" · "}
            {counts.pending > 0 ? t("bulkUpload.uploadingOfTpl", { failed: counts.done + counts.failed, count: rows.length }) : t("bulkUpload.allUploaded")}
          </span>
        </p>
        {counts.failed > 0 && (
          <button className="flex items-center gap-1.5 text-sm text-destructive hover:underline" onClick={() => retry()}>
            <RotateCw className="h-3.5 w-3.5" /> {t("bulkUpload.retryFailedMsg", { failed: counts.failed })}
          </button>
        )}
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => input.current?.click()}>
          <ImagePlus className="h-4 w-4" /> {t("bulkUpload.addMorePhotos")}
        </Button>
        {counts.pending > 0 && <Progress value={uploadPercent} className="h-1.5 basis-full" />}
      </div>

      {/* The one category control */}
      <Card className="sticky top-0 z-20 flex flex-row flex-wrap items-center gap-3 p-3 shadow-sm">
        <label className="flex cursor-pointer items-center gap-2 pl-1 text-sm" title={t("bulkUpload.selectOrDeselectAllPhotos")}>
          <Checkbox
            checked={allVisibleSelected ? true : selected.size ? "indeterminate" : false}
            onCheckedChange={(v) => setSelected(v ? new Set(visible.map((r) => r.key)) : new Set())}
            aria-label={t("bulkUpload.selectAllPhotos")}
          />
          <span className="text-muted-foreground">{t("bulkUpload.all")}</span>
        </label>
        <span className="h-6 w-px bg-border" />
        <Tags className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">
          {selected.size ? (
            <>
              {t("bulkUpload.setCategoryFor")} <span className="text-primary">{t("bulkUpload.selectedMsg", { count: selected.size })}</span>
            </>
          ) : (
            <>{t("bulkUpload.setCategoryForAllPhotosMsg", { count: rows.length })}</>
          )}
        </span>
        <Select value="" onValueChange={(v) => (v === NEW_CATEGORY ? setCategoryDialog(true) : applyCategory(Number(v)))}>
          <SelectTrigger className="w-60">
            <SelectValue placeholder={t("bulkUpload.chooseACategory")} />
          </SelectTrigger>
          <SelectContent>
            <CategoryOptions categories={categories} />
            <SelectSeparator />
            <SelectItem value={NEW_CATEGORY}>
              <Plus className="h-4 w-4" /> {t("bulkUpload.newCategory")}
            </SelectItem>
          </SelectContent>
        </Select>
        {selected.size > 0 && (
          <>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              {t("bulkUpload.deselect")}
            </Button>
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => removeKeys(selected)}>
              <Trash2 className="h-4 w-4" /> {t("bulkUpload.removeMsg", { count: selected.size })}
            </Button>
          </>
        )}
        {counts.uncategorised > 0 && counts.uncategorised < rows.length && (
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <Switch checked={onlyUncategorised} onCheckedChange={setOnlyUncategorised} />
            {t("bulkUpload.onlyShowTheWithoutAMsg", { uncategorised: counts.uncategorised })}
          </label>
        )}
        {!selected.size && (
          <p className="basis-full pl-1 text-xs text-muted-foreground">
            {t("bulkUpload.wantDifferentCategoriesClickPhotosTo")}
          </p>
        )}
      </Card>

      {/* Grid */}
      <div
        className={cn(
          "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
          dragging && "rounded-xl outline-2 outline-offset-4 outline-dashed outline-primary"
        )}
      >
        {visible.map((r, i) => (
          <GarmentTile
            key={r.key}
            row={r}
            selected={selected.has(r.key)}
            categories={categories}
            onToggle={(shift) => toggle(i, shift)}
            onName={(name) => update(r.key, { name })}
            onCategory={(categoryId) => update(r.key, { categoryId })}
            onRemove={() => removeKeys(new Set([r.key]))}
            onRetry={() => retry(new Set([r.key]))}
            inputRef={(el) => (el ? nameRefs.current.set(r.key, el) : nameRefs.current.delete(r.key))}
            onEnter={() => {
              const next = visible[i + 1];
              if (next) nameRefs.current.get(next.key)?.focus();
              else (document.activeElement as HTMLElement | null)?.blur();
            }}
          />
        ))}
      </div>

      {/* Save */}
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 border-t bg-background/95 py-4 backdrop-blur">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-xs">
          {breakdown.slice(0, 6).map(({ cat, n }) => (
            <span key={cat.id} className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {cat.name} <span className="opacity-70">({genderLabel(cat.gender)})</span> <strong className="text-foreground">{n}</strong>
            </span>
          ))}
          {breakdown.length > 6 && <span className="text-muted-foreground">{t("bulkUpload.moreMsg", { count: breakdown.length - 6 })}</span>}
          <span className={cn("ml-1 font-medium", canSave ? "text-primary" : "text-muted-foreground")}>{saveHint}</span>
        </div>
        <Button variant="ghost" asChild>
          <Link href={catalogueHref}>{t("bulkUpload.cancel")}</Link>
        </Button>
        <Button onClick={save} disabled={!canSave} className="min-w-44">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {t("bulkUpload.saveMsg", { count: ready.length })}
        </Button>
      </div>

      {fileInput}
      {categoryDialogEl}
    </div>
  );
}

// ─── Tile ─────────────────────────────────────────────────────────────────────

function GarmentTile({
  row,
  selected,
  categories,
  onToggle,
  onName,
  onCategory,
  onRemove,
  onRetry,
  inputRef,
  onEnter,
}: {
  row: Row;
  selected: boolean;
  categories: Category[];
  onToggle: (shift: boolean) => void;
  onName: (name: string) => void;
  onCategory: (id: number) => void;
  onRemove: () => void;
  onRetry: () => void;
  inputRef: (el: HTMLInputElement | null) => void;
  onEnter: () => void;
}) {
  const t = useTranslations();
  const uploading = row.status === "queued" || row.status === "uploading";
  return (
    <div
      className={cn(
        "group overflow-hidden rounded-xl border bg-card transition-shadow",
        selected ? "border-primary ring-2 ring-primary" : "hover:shadow-md"
      )}
    >
      <button
        type="button"
        onClick={(e) => onToggle(e.shiftKey)}
        className="relative block aspect-[3/4] w-full cursor-pointer bg-muted"
        aria-pressed={selected}
        aria-label={`${selected ? "Deselect" : "Select"} ${row.name}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={row.preview} alt="" className={cn("h-full w-full object-cover transition-opacity", uploading && "opacity-60")} />

        {/* Selection checkbox — always visible so it's obvious photos can be selected */}
        <span
          className={cn(
            "absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border-2 shadow-sm",
            selected ? "border-primary bg-primary text-primary-foreground" : "border-white/90 bg-white/70"
          )}
        >
          {selected && <Check className="h-4 w-4" />}
        </span>

        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          onKeyDown={(e) => e.key === "Enter" && onRemove()}
          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity hover:bg-black/75 focus:opacity-100 group-hover:opacity-100"
          aria-label={t("bulkUpload.removePhoto")}
          title={t("bulkUpload.removePhoto")}
        >
          <X className="h-4 w-4" />
        </span>

        {uploading && (
          <span className="absolute inset-x-0 bottom-0 bg-black/45 px-2 py-1.5">
            <span className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-white">
              <Loader2 className="h-3 w-3 animate-spin" /> {row.status === "queued" ? t("bulkUpload.waiting") : t("bulkUpload.uploadingTpl", { progress: row.progress })}
            </span>
            <Progress value={row.progress} className="h-1 bg-white/30" />
          </span>
        )}
        {row.status === "error" && (
          <span className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-destructive/90 px-2 py-1.5 text-left text-white">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-xs" title={row.error}>
              {row.error}
            </span>
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onRetry();
              }}
              onKeyDown={(e) => e.key === "Enter" && onRetry()}
              className="flex shrink-0 items-center gap-1 rounded bg-white/20 px-2 py-0.5 text-xs font-medium hover:bg-white/30"
            >
              <RotateCw className="h-3 w-3" /> {t("bulkUpload.retry")}
            </span>
          </span>
        )}
      </button>

      <div className="space-y-1.5 p-2">
        <input
          ref={inputRef}
          value={row.name}
          onChange={(e) => onName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onEnter();
            }
          }}
          title={t("bulkUpload.nameFromClickToEditTpl", { name: row.file.name })}
          placeholder={t("bulkUpload.nameThisGarment")}
          aria-label={t("bulkUpload.garmentName")}
          className={cn(
            "w-full truncate rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm font-medium outline-none transition-colors hover:border-input focus:border-ring focus:bg-background",
            !row.name.trim() && "border-amber-400"
          )}
        />
        <Select value={row.categoryId ? String(row.categoryId) : ""} onValueChange={(v) => onCategory(Number(v))}>
          <SelectTrigger
            size="sm"
            className={cn("h-8 w-full text-xs", !row.categoryId && "border-dashed text-muted-foreground")}
            aria-label={t("bulkUpload.categoryForTpl", { name: row.name })}
          >
            <SelectValue placeholder={t("bulkUpload.noCategory")} />
          </SelectTrigger>
          <SelectContent>
            <CategoryOptions categories={categories} />
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
