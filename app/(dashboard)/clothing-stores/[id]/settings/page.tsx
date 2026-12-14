"use client";

import { useTranslations } from "next-intl";
import { KeyRound, Loader2, Power } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PlanCard } from "@/components/clothing-stores/plan";
import { useClothingStore } from "@/components/clothing-stores/store-context";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiErrorMessage } from "@/features/store-console";
import { updateClothingStore } from "@/lib/api/clothingStores";

const FIELDS = [
  ["name", "Store name"],
  ["contact_person", "Contact person"],
  ["address", "Address"],
  ["city", "City"],
  ["state", "State"],
] as const;

type Details = Record<(typeof FIELDS)[number][0], string>;

export default function ClothingStoreSettingsPage() {
  const t = useTranslations();
  const { store, reload } = useClothingStore();
  const [form, setForm] = useState<Details | null>(null);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState(false);

  useEffect(() => {
    if (store) setForm({ name: store.name, contact_person: store.contact_person, address: store.address, city: store.city, state: store.state });
  }, [store]);

  if (!store || !form) return null;

  const save = async () => {
    setSaving(true);
    try {
      await updateClothingStore(store.id, form);
      reload();
      toast.success(t("toasts.storeDetailsSaved"));
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const resetPassword = async () => {
    if (password.length < 6) return toast.error(t("toasts.passwordMustBeAtLeast6"));
    setResetting(true);
    try {
      await updateClothingStore(store.id, { password });
      toast.success(t("toasts.passwordResetShareItWithThe"));
      setPassword("");
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setResetting(false);
    }
  };

  const toggleActive = async () => {
    setConfirmToggle(false);
    try {
      await updateClothingStore(store.id, { is_active: !store.is_active });
      reload();
      toast.success(store.is_active ? "Store deactivated" : "Store activated");
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  };

  return (
    <div className="grid max-w-5xl gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{t("idSettings.details")}</CardTitle>
          <CardDescription>
            {t("idSettings.storeCode")} <span className="font-mono font-medium text-foreground">{store.code}</span> {t("idSettings.canTBeChanged")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {FIELDS.map(([key, label]) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={key}>{label}</Label>
              <Input id={key} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </div>
          ))}
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("idSettings.saveDetails")}
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <PlanCard store={store} onChanged={reload} />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" /> {t("idSettings.resetPassword")}
            </CardTitle>
            <CardDescription>{t("idSettings.usedForBothTheClothingAdmin")}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("idSettings.newPassword")} className="font-mono" />
            <Button onClick={resetPassword} disabled={resetting || !password}>
              {resetting && <Loader2 className="h-4 w-4 animate-spin" />} {t("idSettings.reset")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Power className="h-4 w-4" /> {store.is_active ? t("idSettings.deactivateStore") : t("idSettings.activateStore")}
            </CardTitle>
            <CardDescription>
              {store.is_active
                ? t("idSettings.theStoreLosesAccessToIts")
                : t("idSettings.theStoreCanSignInAgain")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant={store.is_active ? "destructive" : "default"} onClick={() => setConfirmToggle(true)}>
              {store.is_active ? t("idSettings.deactivate") : t("idSettings.activate")}
            </Button>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={confirmToggle} onOpenChange={setConfirmToggle}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{store.is_active ? t("idSettings.deactivateTpl", { name: store.name }) : t("idSettings.activateTpl", { name: store.name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {store.is_active ? t("idSettings.theirMirrorAndAdminPanelStop") : t("idSettings.theyCanSignInAgainRight")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("idSettings.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={toggleActive}>{store.is_active ? t("idSettings.deactivate") : t("idSettings.activate")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
