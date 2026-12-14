"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, MapPin, Plus, Search, Shirt, Store } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PlanBadge } from "@/components/clothing-stores/plan";
import { CreateClothingStoreDialog } from "@/components/clothing-stores/CreateClothingStoreDialog";
import { LoadingState } from "@/components/layout/LoadingState";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiErrorMessage } from "@/features/store-console";
import { fetchClothingStores, type ClothingStore } from "@/lib/api/clothingStores";

export default function ClothingStoresPage() {
  const t = useTranslations();
  const [stores, setStores] = useState<ClothingStore[] | null>(null);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setStores(await fetchClothingStores());
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not load clothing stores"));
      setStores([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const q = search.trim().toLowerCase();
  const filtered = (stores ?? []).filter(
    (s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.city.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("clothingStores.clothingStores")}
        description={t("clothingStores.clothingPartnersRunningTheVirtualTry")}
        icon={Store}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> {t("clothingStores.newStore")}
            </Button>
          </div>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("clothingStores.searchNameCodeOrCity")} className="pl-9" />
      </div>

      {stores === null ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-12 text-center">
          <Shirt className="h-8 w-8 text-muted-foreground" />
          <p className="font-medium">{stores.length ? t("clothingStores.noStoresMatchYourSearch") : t("clothingStores.noClothingStoresYet")}</p>
          {!stores.length && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> {t("clothingStores.createTheFirstOne")}
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => (
            <Link
              key={s.id}
              href={`/clothing-stores/${s.id}`}
              className="group rounded-xl border bg-card p-5 transition-all hover:border-primary/20 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="shrink-0 rounded-lg bg-primary/10 p-2.5">
                    <Shirt className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{s.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{s.code}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <PlanBadge store={s} />
                  {!s.is_active && <Badge variant="secondary">{t("clothingStores.inactive")}</Badge>}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {s.city || "—"}
                </span>
                <span>
                  {s.garment_count ?? 0} {t("clothingStores.garments")} {s.category_count ?? 0} {t("clothingStores.categories")}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                {t("clothingStores.manage")} <ArrowRight className="h-3 w-3" />
              </div>
            </Link>
          ))}
        </div>
      )}

      <CreateClothingStoreDialog open={creating} onOpenChange={setCreating} onCreated={() => load()} />
    </div>
  );
}
