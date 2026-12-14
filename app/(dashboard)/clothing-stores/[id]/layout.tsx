"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, Shirt } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { PlanBadge } from "@/components/clothing-stores/plan";
import { ClothingStoreContext } from "@/components/clothing-stores/store-context";
import { Badge } from "@/components/ui/badge";
import { createStoreApi, StoreConsoleProvider } from "@/features/store-console";
import api from "@/lib/api/axios_api";
import { clothingStoreConsoleBase, fetchClothingStore, type ClothingStore } from "@/lib/api/clothingStores";
import { TOKEN_KEY } from "@/lib/constants";
import { cn } from "@/lib/utils";

const getToken = () => sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);

export default function ClothingStoreLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const [store, setStore] = useState<ClothingStore | null>(null);
  const [missing, setMissing] = useState(false);
  const consoleApi = useMemo(() => createStoreApi(api, clothingStoreConsoleBase(id)), [id]);
  const base = `/clothing-stores/${id}`;

  const reload = useCallback(() => {
    fetchClothingStore(id)
      .then(setStore)
      .catch(() => setMissing(true));
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  const tabs = [
    { href: base, label: "Overview" },
    { href: `${base}/catalogue`, label: "Catalogue" },
    { href: `${base}/categories`, label: "Categories" },
    { href: `${base}/customise`, label: "Customise" },
    { href: `${base}/settings`, label: "Settings" },
  ];

  if (missing) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <p className="font-medium">{t("clothingStoresIdLayout.clothingStoreNotFound")}</p>
        <Link href="/clothing-stores" className="text-sm text-primary">
          {t("clothingStoresIdLayout.backToClothingStores")}
        </Link>
      </div>
    );
  }

  return (
    <ClothingStoreContext.Provider value={{ store, reload }}>
      <StoreConsoleProvider api={consoleApi} getToken={getToken} bulkUploadHref={`${base}/catalogue/upload`} catalogueHref={`${base}/catalogue`}>
        <div className="space-y-6">
          <div className="space-y-4">
            <Link href="/clothing-stores" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> {t("clothingStoresIdLayout.clothingStores")}
            </Link>
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2.5">
                <Shirt className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
                  {store?.name ?? "…"}
                  {store && <PlanBadge store={store} />}
                  {store && !store.is_active && <Badge variant="secondary">{t("clothingStoresIdLayout.inactive")}</Badge>}
                </h1>
                <p className="font-mono text-sm text-muted-foreground">
                  {store?.code} {store?.city ? `· ${store.city}` : ""}
                </p>
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto border-b">
              {tabs.map((t) => {
                const active = t.href === base ? pathname === base : pathname.startsWith(t.href);
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    className={cn(
                      "-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm transition-colors",
                      active ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          {children}
        </div>
      </StoreConsoleProvider>
    </ClothingStoreContext.Provider>
  );
}
