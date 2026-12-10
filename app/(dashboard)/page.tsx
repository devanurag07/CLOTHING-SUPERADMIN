"use client";

import { LayoutDashboard } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { ClothingDashboard, createClothingDashboardApi } from "@/features/clothing-dashboard";
import api from "@/lib/api/axios_api";

/** Clothing analytics across every clothing store — the same dashboard super admin sees. */
export default function OverviewPage() {
  const t = useTranslations("clothingDashboard");
  const dashboardApi = useMemo(() => createClothingDashboardApi(api), []);
  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} icon={LayoutDashboard} />
      <ClothingDashboard api={dashboardApi} storeHref={(id) => `/clothing-stores/${id}`} />
    </div>
  );
}
