"use client";

import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/language-switcher";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, LogOut, Menu, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { REFRESH_TOKEN_KEY, TOKEN_KEY } from "@/lib/constants";
import logo from "@/assets/logo/logo_white.webp";

const navSections = [
  {
    label: "Clothing",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/clothing-stores", label: "Stores", icon: Store },
    ],
  },
];

function logout() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.location.href = "/login";
}

/** Logo, nav sections and sign-out; shared by the desktop sidebar and the mobile drawer. */
function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useTranslations();
  return (
    <>
      <div className="p-5 pb-6">
        <Link href="/" className="block" onClick={onNavigate}>
          <Image src={logo} alt="TryMyStyle" priority className="h-7 w-auto" />
          <p className="mt-1.5 text-[11px] opacity-60">{t("appSidebar.superAdmin")}</p>
        </Link>
      </div>

      <nav className="flex-1 px-3 space-y-6 overflow-y-auto">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="px-3 mb-2 text-[11px] font-medium uppercase tracking-wider opacity-40">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all",
                      active
                        ? "bg-white/15 text-white shadow-sm"
                        : "text-white/60 hover:bg-white/8 hover:text-white/90"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 mt-auto border-t border-white/10 space-y-1">
        <LanguageSwitcher className="w-full h-9 border-white/10 bg-transparent text-[13px] text-white/70 hover:bg-white/8" />
        <button
          onClick={logout}
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-white/60 hover:bg-white/8 hover:text-white/90 transition-all w-full"
        >
          <LogOut className="h-4 w-4" />
          {t("common.signOut")}
        </button>
      </div>
    </>
  );
}

/** Fixed sidebar on large screens (lg and up). */
export function AppSidebar() {
  return (
    <aside className="hidden lg:flex w-[240px] shrink-0 border-r bg-sidebar text-sidebar-foreground flex-col h-screen sticky top-0">
      <SidebarContent />
    </aside>
  );
}

/** Top bar with a menu button below lg; opens the nav in a drawer. */
export function MobileTopBar() {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="lg:hidden flex items-center gap-3 px-3 h-12 bg-sidebar text-sidebar-foreground">
      <button
        type="button"
        aria-label={t("appSidebar.openMenu")}
        onClick={() => setOpen(true)}
        className="-ml-1 rounded-md p-2 hover:bg-white/10"
      >
        <Menu className="h-5 w-5" />
      </button>
      <Link href="/" className="flex items-center gap-2">
        <Image src={logo} alt="TryMyStyle" priority className="h-5 w-auto" />
        <span className="text-[11px] opacity-60">{t("appSidebar.superAdmin")}</span>
      </Link>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="w-[260px] max-w-[85vw] gap-0 border-r-0 bg-sidebar p-0 text-sidebar-foreground [&>button]:text-white/70"
        >
          <SheetTitle className="sr-only">{t("appSidebar.navigation")}</SheetTitle>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
