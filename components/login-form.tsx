"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { login } from "@/lib/api/login/login_api";
import { REFRESH_TOKEN_KEY, TOKEN_KEY } from "@/lib/constants";
import { Lock, User } from "lucide-react";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const t = useTranslations();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const response = await login(username, password);
    setLoading(false);
    if (response.success && response.data) {
      sessionStorage.setItem(TOKEN_KEY, response.data.access_token);
      sessionStorage.setItem(REFRESH_TOKEN_KEY, response.data.refresh_token);
      window.location.href = "/";
    } else {
      setError(response.message);
    }
  };

  return (
    <form
      className={cn("flex flex-col gap-8", className)}
      {...props}
      onSubmit={handleSubmit}
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t("loginForm.welcomeBack")}</h1>
        <p className="text-muted-foreground text-sm">
          {t("loginForm.signInToAccessTheSuper")}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/50 px-4 py-3">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      <div className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor="username" className="text-sm font-medium">
            {t("loginForm.username")}
          </Label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="username"
              placeholder={t("loginForm.enterYourUsername")}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="pl-10 h-11"
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password" className="text-sm font-medium">
            {t("loginForm.password")}
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              placeholder={t("loginForm.enterYourPassword")}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-11"
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-11 text-sm font-medium mt-1" disabled={loading}>
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              {t("loginForm.signingIn")}
            </span>
          ) : (
            t("loginForm.signIn")
          )}
        </Button>
      </div>
    </form>
  );
}
