"use client";

import { useTranslations } from "next-intl";
import { Check, Copy, ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlanBadge } from "@/components/clothing-stores/plan";
import { apiErrorMessage, createStoreApi } from "@/features/store-console";
import { IMAGE_ACCEPT, uploadImage, validateImage } from "@/features/store-console/upload";
import api from "@/lib/api/axios_api";
import {
  clothingStoreConsoleBase,
  createClothingStore,
  TRIAL_TRYON_LIMIT,
  type ClothingPlan,
  type ClothingStore,
} from "@/lib/api/clothingStores";
import { CAN_SET_PLAN } from "@/lib/clothing-plan";

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

const EMPTY = { name: "", address: "", city: "", state: "", contact_person: "", code: "", password: "" };

export function CreateClothingStoreDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (store: ClothingStore) => void;
}) {
  const t = useTranslations();
  const tp = useTranslations("clothingPlan");
  const [form, setForm] = useState(() => ({ ...EMPTY, password: randomPassword() }));
  // Every new store is a trial unless super admin picks Paid.
  const [plan, setPlan] = useState<ClothingPlan>("trial");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ store: ClothingStore; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  // Uploads go to a per-store endpoint, so the watermark waits here until the store exists.
  const [watermark, setWatermark] = useState<File | null>(null);
  const [watermarkPreview, setWatermarkPreview] = useState<string | null>(null);
  const [watermarkFailed, setWatermarkFailed] = useState(false);
  const watermarkInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!watermark) return setWatermarkPreview(null);
    const url = URL.createObjectURL(watermark);
    setWatermarkPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [watermark]);

  const pickWatermark = (file?: File) => {
    if (!file) return;
    const invalid = validateImage(file);
    if (invalid) return toast.error(invalid);
    setWatermark(file);
  };

  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setCreated(null);
      setCopied(false);
      setForm({ ...EMPTY, password: randomPassword() });
      setPlan("trial");
      setWatermark(null);
      setWatermarkFailed(false);
    }
  };

  const submit = async () => {
    if (!form.name.trim() || !form.address.trim()) return toast.error(t("toasts.nameAndAddressAreRequired"));
    if (form.password.length < 6) return toast.error(t("toasts.passwordMustBeAtLeast6"));
    setSaving(true);
    try {
      const store = await createClothingStore({
        ...form,
        code: form.code.trim() || undefined,
        ...(CAN_SET_PLAN ? { plan } : {}),
      });
      if (watermark) {
        // The store exists now: upload to it and save. A failure here doesn't undo the store.
        try {
          const storeApi = createStoreApi(api, clothingStoreConsoleBase(store.id));
          await storeApi.updateSettings({ watermark_image: await uploadImage(storeApi, watermark) });
        } catch (e) {
          setWatermarkFailed(true);
          toast.error(`Store created, but the watermark didn’t upload: ${e instanceof Error ? e.message : apiErrorMessage(e)}`);
        }
      }
      setCreated({ store, password: form.password });
      onCreated(store);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    if (!created) return;
    await navigator.clipboard.writeText(`Store: ${created.store.name}\nStore code: ${created.store.code}\nPassword: ${created.password}`);
    setCopied(true);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle>{t("createClothingStoreDialog.storeCreated")}</DialogTitle>
              <DialogDescription>
                {t("createClothingStoreDialog.shareTheseWithTheStoreThey")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
              <div>
                <p className="text-xs text-muted-foreground">{t("createClothingStoreDialog.storeCode")}</p>
                <p className="font-mono text-3xl font-semibold tracking-[0.3em]">{created.store.code}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("createClothingStoreDialog.password")}</p>
                <p className="font-mono text-lg">{created.password}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{tp("account")}</p>
                <PlanBadge store={created.store} />
              </div>
              <p className="text-xs text-muted-foreground">{t("createClothingStoreDialog.thePasswordIsnTShownAgain")}</p>
              {watermarkFailed && (
                <p className="text-xs text-destructive">{t("createClothingStoreDialog.theWatermarkDidnTUploadAdd")}</p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={copy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? t("createClothingStoreDialog.copied") : t("createClothingStoreDialog.copyDetails")}
              </Button>
              <Button onClick={() => close(false)}>{t("createClothingStoreDialog.done")}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("createClothingStoreDialog.newClothingStore")}</DialogTitle>
              <DialogDescription>{t("createClothingStoreDialog.createsTheStoreIdTheStore")}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={tp("account")} className="sm:col-span-2">
                {CAN_SET_PLAN ? (
                  <Tabs value={plan} onValueChange={(v) => setPlan(v as ClothingPlan)}>
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="trial">{tp("trial")}</TabsTrigger>
                      <TabsTrigger value="paid">{tp("paid")}</TabsTrigger>
                    </TabsList>
                  </Tabs>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {plan === "paid" ? tp("createPaidHint") : tp("createTrialHint", { limit: TRIAL_TRYON_LIMIT })}
                </p>
              </Field>
              <Field label={t("createClothingStoreDialog.storeName")} className="sm:col-span-2">
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder={t("createClothingStoreDialog.eGManyavarMgRoad")} autoFocus />
              </Field>
              <Field label={t("createClothingStoreDialog.address")} className="sm:col-span-2">
                <Input value={form.address} onChange={(e) => set("address", e.target.value)} />
              </Field>
              <Field label={t("createClothingStoreDialog.city")}>
                <Input value={form.city} onChange={(e) => set("city", e.target.value)} />
              </Field>
              <Field label={t("createClothingStoreDialog.state")}>
                <Input value={form.state} onChange={(e) => set("state", e.target.value)} />
              </Field>
              <Field label={t("createClothingStoreDialog.contactPerson")} className="sm:col-span-2">
                <Input value={form.contact_person} onChange={(e) => set("contact_person", e.target.value)} />
              </Field>
              <Field label={t("createClothingStoreDialog.storeCodeOptional")}>
                <Input
                  value={form.code}
                  onChange={(e) => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
                  placeholder={t("createClothingStoreDialog.autoGenerated")}
                  className="font-mono uppercase"
                />
              </Field>
              <Field label={t("createClothingStoreDialog.password2")}>
                <div className="flex gap-1">
                  <Input value={form.password} onChange={(e) => set("password", e.target.value)} className="font-mono" />
                  <Button type="button" variant="ghost" size="icon" aria-label={t("createClothingStoreDialog.generatePassword")} onClick={() => set("password", randomPassword())}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </Field>
              <Field label={t("createClothingStoreDialog.resultWatermarkOptional")} className="sm:col-span-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => watermarkInput.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      pickWatermark(e.dataTransfer.files?.[0]);
                    }}
                    className="flex aspect-[3/1] w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40 text-muted-foreground hover:text-foreground"
                  >
                    {watermarkPreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={watermarkPreview} alt={t("createClothingStoreDialog.watermark")} className="h-full w-full object-contain" />
                    ) : (
                      <ImagePlus className="h-5 w-5" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-muted-foreground">
                      {t("createClothingStoreDialog.bakedOntoTheTopLeftCorner")}
                    </p>
                    {watermark && (
                      <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={() => setWatermark(null)}>
                        <Trash2 className="h-3.5 w-3.5" /> {t("createClothingStoreDialog.remove")}
                      </Button>
                    )}
                  </div>
                </div>
                <input
                  ref={watermarkInput}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  className="hidden"
                  onChange={(e) => {
                    pickWatermark(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </Field>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => close(false)}>
                {t("createClothingStoreDialog.cancel")}
              </Button>
              <Button onClick={submit} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("createClothingStoreDialog.createStore")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
