"use client";

import { useTranslations } from "next-intl";
import { LoginForm } from "@/components/login-form";
import { BarChart3, Shirt, Store } from "lucide-react";

export default function LoginPage() {
  const t = useTranslations();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden lg:flex flex-col items-center justify-center bg-gradient-to-br from-[#054444] via-[#076e6e] to-[#0a9999] relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDE4YzAtOS45NC04LjA2LTE4LTE4LTE4UzAgOC4wNiAwIDE4czguMDYgMTggMTggMTggMTgtOC4wNiAxOC0xOHoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-60" />
        <div className="relative z-10 flex flex-col items-center gap-8 px-12 text-center">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
              <BarChart3 className="h-10 w-10 text-white" />
            </div>
            <div className="text-left">
              <h1 className="text-3xl font-bold text-white">TryMyStyle</h1>
              <p className="text-white/70 text-sm">{t("login.superAdminPlatform")}</p>
            </div>
          </div>
          <p className="max-w-sm text-white/80 text-lg leading-relaxed">
            {t("login.unifiedAnalyticsDashboardForManagingSalons")}
          </p>
          <div className="grid grid-cols-3 gap-6 mt-4">
            <div className="flex flex-col items-center gap-2 rounded-xl bg-white/10 backdrop-blur-sm p-4">
              <Shirt className="h-6 w-6 text-white/90" />
              <span className="text-xs text-white/70">{t("login.virtualTryOn")}</span>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-xl bg-white/10 backdrop-blur-sm p-4">
              <Store className="h-6 w-6 text-white/90" />
              <span className="text-xs text-white/70">{t("login.skinAnalysis")}</span>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-xl bg-white/10 backdrop-blur-sm p-4">
              <BarChart3 className="h-6 w-6 text-white/90" />
              <span className="text-xs text-white/70">{t("login.hairAnalysis")}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            <BarChart3 className="h-8 w-8 text-primary" />
            <span className="text-xl font-bold">{t("login.trymystyleAdmin")}</span>
          </div>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
