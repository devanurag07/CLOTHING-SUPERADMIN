"use client";

import { useTranslations } from "next-intl";
import { BadgeCheck, FlaskConical, Loader2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiErrorMessage } from "@/features/store-console";
import { TRIAL_TRYON_LIMIT, updateClothingStore, type ClothingPlan, type ClothingStore } from "@/lib/api/clothingStores";
import { CAN_SET_PLAN } from "@/lib/clothing-plan";
import { cn } from "@/lib/utils";

const limitReached = (s: ClothingStore) => s.plan === "trial" && s.tryon_limit !== null && s.tryons_used >= s.tryon_limit;

/** "Trial · 37/100" or "Paid". Red once a trial has used every try-on. */
export function PlanBadge({ store, className }: { store: ClothingStore; className?: string }) {
  const t = useTranslations("clothingPlan");
  if (store.plan === "paid") {
    return (
      <Badge className={cn("border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-400", className)}>
        {t("paid")}
      </Badge>
    );
  }
  return (
    <Badge
      className={cn(
        "border-transparent",
        limitReached(store) ? "bg-destructive/15 text-destructive" : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        className
      )}
    >
      {t("trialUsage", { used: store.tryons_used, limit: store.tryon_limit ?? 0 })}
    </Badge>
  );
}

/** Settings card: plan, try-ons used and (super admin only) the switch between trial and paid. */
export function PlanCard({ store, onChanged }: { store: ClothingStore; onChanged: () => void }) {
  const t = useTranslations("clothingPlan");
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const trial = store.plan === "trial";
  const next: ClothingPlan = trial ? "paid" : "trial";
  const pct = trial && store.tryon_limit ? Math.min(100, (store.tryons_used / store.tryon_limit) * 100) : 0;

  const change = async () => {
    setConfirm(false);
    setSaving(true);
    try {
      await updateClothingStore(store.id, { plan: next });
      onChanged();
      toast.success(next === "paid" ? t("convertedToPaid") : t("movedToTrial"));
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {trial ? <FlaskConical className="h-4 w-4" /> : <BadgeCheck className="h-4 w-4" />} {t("account")}
          <PlanBadge store={store} />
        </CardTitle>
        <CardDescription>
          {trial ? t("trialDescription", { limit: store.tryon_limit ?? 0 }) : t("paidDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {trial ? (
          <div className="space-y-1.5">
            <div className="flex justify-between text-sm">
              <span>{t("tryonsUsed", { used: store.tryons_used, limit: store.tryon_limit ?? 0 })}</span>
              <span className={cn("text-muted-foreground", limitReached(store) && "font-medium text-destructive")}>
                {limitReached(store) ? t("limitReached") : t("remaining", { count: store.tryons_remaining ?? 0 })}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full", limitReached(store) ? "bg-destructive" : "bg-amber-500")}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="text-sm">{t("tryonsUsedPaid", { used: store.tryons_used })}</p>
        )}
        {CAN_SET_PLAN ? (
          trial ? (
            <Button onClick={() => setConfirm(true)} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("convertToPaid")}
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setConfirm(true)} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("moveToTrial")}
            </Button>
          )
        ) : (
          trial && <p className="text-xs text-muted-foreground">{t("onlySuperAdmin")}</p>
        )}
      </CardContent>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{next === "paid" ? t("convertTitle", { name: store.name }) : t("moveTitle", { name: store.name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {next === "paid" ? t("convertBody") : t("moveBody", { used: store.tryons_used, limit: TRIAL_TRYON_LIMIT })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={change}>{next === "paid" ? t("convertToPaid") : t("moveToTrial")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
