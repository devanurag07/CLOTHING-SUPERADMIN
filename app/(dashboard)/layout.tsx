"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppSidebar, MobileTopBar } from "@/components/layout/AppSidebar";
import { TOKEN_KEY } from "@/lib/constants";
import { applyThemePalette, getDefaultTheme } from "@/lib/themes";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    const token =
      sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
    if (!token) {
      router.replace("/login");
    }
  }, [router]);

  useEffect(() => {
    // Theme is fixed to Forest Green; a palette picked on the old Appearance page is ignored.
    applyThemePalette(getDefaultTheme("light"));
  }, []);

  return <>{children}</>;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-muted/30">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <MobileTopBar />
          <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-6 overflow-x-hidden">
            <Suspense
              fallback={
                <div className="flex items-center justify-center py-20">
                  <div className="h-8 w-8 rounded-full border-3 border-primary border-t-transparent animate-spin" />
                </div>
              }
            >
              {children}
            </Suspense>
          </main>
        </div>
      </div>
      <Toaster richColors closeButton />
    </AuthGuard>
  );
}
