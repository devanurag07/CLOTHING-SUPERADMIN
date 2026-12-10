
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, Trash2, Upload, Video } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { useStoreConsole } from "../context";
import { GENDERS, type Category, type Gender } from "../types";
import { IMAGE_ACCEPT, uploadImage, uploadVideo } from "../upload";

export const GENDER_LABELS: Record<Gender, string> = { male: "Men", female: "Women", unisex: "Unisex" };

/** Translated gender label (GENDER_LABELS stays as the English fallback/source). */
export function useGenderHint() {
  const t = useTranslations();
  return (g: Gender) => t(`storeConsole.genderHint.${g}`);
}

export function useGenderLabel() {
  const t = useTranslations();
  return (g: Gender) => t(`storeConsole.gender.${g}`);
}
export const GENDER_HINTS: Record<Gender, string> = {
  male: "Shown when customers choose Men",
  female: "Shown when customers choose Women",
  unisex: "Shown under both Men and Women",
};

export function GenderSelect({ value, onChange, className }: { value: Gender; onChange: (v: Gender) => void; className?: string }) {
  const genderLabel = useGenderLabel();
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Gender)}>
      <SelectTrigger className={cn("w-full", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {GENDERS.map((g) => (
          <SelectItem key={g} value={g}>
            {genderLabel(g)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Top level of the catalogue: Men / Women / Unisex. */
export function GenderTabs({
  value,
  onChange,
  counts,
}: {
  value: Gender;
  onChange: (g: Gender) => void;
  counts?: Partial<Record<Gender, number>>;
}) {
  const genderHint = useGenderHint();
  const genderLabel = useGenderLabel();
  return (
    <div className="inline-flex rounded-xl border bg-card p-1">
      {GENDERS.map((g) => (
        <button
          key={g}
          type="button"
          onClick={() => onChange(g)}
          title={genderHint(g)}
          className={cn(
            "flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-medium transition-colors",
            value === g ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-foreground"
          )}
        >
          {genderLabel(g)}
          {counts && (
            <span className={cn("text-xs tabular-nums", value === g ? "text-primary-foreground/70" : "text-muted-foreground")}>
              {counts[g] ?? 0}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Category <SelectItem>s grouped under Men / Women / Unisex headings. */
export function CategoryOptions({ categories }: { categories: Category[] }) {
  const genderLabel = useGenderLabel();
  return (
    <>
      {GENDERS.map((g) => {
        const group = categories.filter((c) => c.gender === g);
        if (!group.length) return null;
        return (
          <SelectGroup key={g}>
            <SelectLabel>{genderLabel(g)}</SelectLabel>
            {group.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectGroup>
        );
      })}
    </>
  );
}

/** Single image upload with preview. `aspect` controls the preview box. */
export function ImageField({
  label,
  value,
  onChange,
  aspect = "aspect-[3/4]",
  hint,
  className,
  onFileSelected,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  /** Called with the picked file before upload (e.g. to fill a name from the filename). */
  onFileSelected?: (file: File) => void;
  aspect?: string;
  hint?: string;
  className?: string;
}) {
  const t = useTranslations();
  const { api } = useStoreConsole();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    onFileSelected?.(file);
    setProgress(0);
    try {
      onChange(await uploadImage(api, file, setProgress));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      <Label>{label}</Label>
      <div
        className={cn(
          "relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40",
          aspect
        )}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-full w-full object-contain" />
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex flex-col items-center gap-2 p-4 text-sm text-muted-foreground hover:text-foreground"
          >
            <ImagePlus className="h-7 w-7" />
            <span>{t("fields.dropAnImageOrClickTo")}</span>
          </button>
        )}
        {progress !== null && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 px-6">
            <Loader2 className="h-5 w-5 animate-spin" />
            <Progress value={progress} className="h-1.5" />
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={progress !== null}>
          <Upload className="h-4 w-4" /> {value ? t("fields.replace") : t("fields.upload")}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            <Trash2 className="h-4 w-4" /> {t("fields.remove")}
          </Button>
        )}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}

export function VideoField({ label, value, onChange }: { label: string; value: string; onChange: (url: string) => void }) {
  const t = useTranslations();
  const { api, getToken } = useStoreConsole();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ percent: number; phase: string } | null>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    setState({ percent: 0, phase: "uploading" });
    try {
      onChange(await uploadVideo(api, getToken(), file, (percent, phase) => setState({ percent, phase })));
      toast.success(t("toasts.videoUploaded"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setState(null);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {value ? (
        <video src={value} className="aspect-video w-full rounded-lg bg-black object-cover" muted loop autoPlay playsInline />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed bg-muted/40 text-sm text-muted-foreground">
          <Video className="mr-2 h-5 w-5" /> {t("fields.noScreensaverVideo")}
        </div>
      )}
      {state && (
        <div className="space-y-1">
          <Progress value={state.percent} className="h-1.5" />
          <p className="text-xs text-muted-foreground">
            {state.phase === "processing" ? t("fields.processingOnServer") : t("fields.uploadingTpl", { percent: state.percent })}
          </p>
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={!!state}>
          <Upload className="h-4 w-4" /> {value ? t("fields.replaceVideo") : t("fields.uploadVideo")}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            <Trash2 className="h-4 w-4" /> {t("fields.remove")}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{t("fields.mp4OrWebmUpTo200mb")}</p>
      <input ref={input} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

const HEX = /^#[0-9a-fA-F]{6}$/;

export function ColorField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const t = useTranslations();
  const valid = value === "" || HEX.test(value);
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={HEX.test(value) ? value : placeholder}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-12 cursor-pointer rounded-md border bg-transparent p-1"
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          placeholder={placeholder}
          className={cn("font-mono uppercase", !valid && "border-destructive")}
          maxLength={7}
        />
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            {t("fields.reset")}
          </Button>
        )}
      </div>
    </div>
  );
}
