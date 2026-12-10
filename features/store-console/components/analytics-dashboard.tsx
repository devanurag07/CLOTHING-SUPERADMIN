import { useTranslations } from "next-intl";
import { CalendarRange, Layers, Shirt, Sparkles, Users } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { useResource, useStoreConsole } from "../context";
import type { AnalyticsRange } from "../types";

const RANGES: { label: string; value: AnalyticsRange }[] = [
  { label: "7 days", value: "7days" },
  { label: "30 days", value: "1month" },
  { label: "6 months", value: "6months" },
  { label: "1 year", value: "1year" },
];

const nf = new Intl.NumberFormat();

export function AnalyticsDashboard() {
  const t = useTranslations();
  const { api } = useStoreConsole();
  const [range, setRange] = useState<AnalyticsRange>("1month");
  const { data, loading, error } = useResource(() => api.getAnalytics(range), [range]);

  // Long ranges are bucketed by week so bars stay readable.
  const series = (() => {
    if (!data) return [];
    if (data.series.length <= 31) return data.series.map((d) => ({ label: shortDate(d.date), full: longDate(d.date), count: d.count }));
    const weeks: { label: string; full: string; count: number }[] = [];
    for (let i = 0; i < data.series.length; i += 7) {
      const chunk = data.series.slice(i, i + 7);
      weeks.push({
        label: shortDate(chunk[0].date),
        full: `Week of ${longDate(chunk[0].date)}`,
        count: chunk.reduce((n, d) => n + d.count, 0),
      });
    }
    return weeks;
  })();

  const maxCategory = Math.max(1, ...(data?.top_categories.map((c) => c.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
          <CalendarRange className="ml-2 mr-1 h-4 w-4 text-muted-foreground" />
          {RANGES.map((r) => (
            <button
              key={r.value}
              onClick={() => setRange(r.value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                range === r.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={t("analyticsDashboard.tryOns")} value={data?.totals.tryons} icon={Sparkles} loading={loading && !data} />
        <Stat label={t("analyticsDashboard.customerSessions")} value={data?.totals.sessions} icon={Users} loading={loading && !data} />
        <Stat
          label={t("analyticsDashboard.tryOnsPerSession")}
          value={data?.totals.avg_tryons_per_session}
          icon={Layers}
          loading={loading && !data}
          hint={data ? t("analyticsDashboard.sessionsTriedSomethingOnTpl", { sessions_with_tryon: nf.format(data.totals.sessions_with_tryon) }) : undefined}
        />
        <Stat
          label={t("analyticsDashboard.liveGarments")}
          value={data?.totals.active_garments}
          icon={Shirt}
          loading={loading && !data}
          hint={data ? t("analyticsDashboard.totalInCategoriesTpl", { garments: nf.format(data.totals.garments), categories: data.totals.categories }) : undefined}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("analyticsDashboard.tryOnsOverTime")}</CardTitle>
          <CardDescription>{series.length > 31 ? t("analyticsDashboard.perWeek") : t("analyticsDashboard.perDay")}</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {!data ? (
            <Skeleton className="h-full w-full" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap={2}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  interval="preserveStartEnd"
                  minTickGap={24}
                />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <Tooltip
                  cursor={{ fill: "var(--accent)" }}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
                        <p className="text-muted-foreground">{(payload[0].payload as { full: string }).full}</p>
                        <p className="font-medium">{t("analyticsDashboard.tryOnsMsg", { number: nf.format(payload[0].value as number) })}</p>
                      </div>
                    ) : null
                  }
                />
                <Bar dataKey="count" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("analyticsDashboard.mostTriedGarments")}</CardTitle>
          </CardHeader>
          <CardContent>
            {!data ? (
              <Skeleton className="h-48" />
            ) : data.top_garments.length === 0 ? (
              <Empty text="No try-ons in this period yet." />
            ) : (
              <ol className="space-y-3">
                {data.top_garments.map((g, i) => (
                  <li key={g.garment_id} className="flex items-center gap-3">
                    <span className="w-5 text-right text-sm tabular-nums text-muted-foreground">{i + 1}</span>
                    <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g.image_url} alt="" className="h-full w-full object-cover" />
                    </div>
                    <span className="min-w-0 flex-1 truncate text-sm">{g.name}</span>
                    <span className="text-sm font-medium tabular-nums">{nf.format(g.count)}</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("analyticsDashboard.tryOnsByCategory")}</CardTitle>
          </CardHeader>
          <CardContent>
            {!data ? (
              <Skeleton className="h-48" />
            ) : data.top_categories.length === 0 ? (
              <Empty text="No try-ons in this period yet." />
            ) : (
              <ul className="space-y-3">
                {data.top_categories.map((c) => (
                  <li key={c.category_id} className="space-y-1" title={t("analyticsDashboard.tryOnsTpl", { name: c.name, count: nf.format(c.count) })}>
                    <div className="flex justify-between text-sm">
                      <span>{c.name}</span>
                      <span className="font-medium tabular-nums">{nf.format(c.count)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div className="h-2 rounded-full bg-[var(--chart-1)]" style={{ width: `${(c.count / maxCategory) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("analyticsDashboard.latestLooks")}</CardTitle>
          <CardDescription>{t("analyticsDashboard.theMostRecentTryOnsGenerated")}</CardDescription>
        </CardHeader>
        <CardContent>
          {!data ? (
            <Skeleton className="h-40" />
          ) : data.recent_tryons.length === 0 ? (
            <Empty text="Looks appear here once customers start trying garments on." />
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {data.recent_tryons.map((t) => (
                <a key={t.id} href={t.output_url} target="_blank" rel="noreferrer" className="group space-y-1">
                  <div className="aspect-[3/4] overflow-hidden rounded-md bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.output_url} alt={t.garment_name} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                  </div>
                  <p className="truncate text-xs">{t.garment_name}</p>
                  <p className="text-xs text-muted-foreground">{longDate(t.created_at)}</p>
                </a>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  loading,
  hint,
}: {
  label: string;
  value?: number;
  icon: typeof Sparkles;
  loading: boolean;
  hint?: string;
}) {
  return (
    <Card className="gap-2 p-5">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        {label}
        <Icon className="h-4 w-4" />
      </div>
      {loading ? <Skeleton className="h-9 w-20" /> : <p className="text-3xl font-semibold tabular-nums">{nf.format(value ?? 0)}</p>}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-8 text-center text-sm text-muted-foreground">{text}</p>;
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function longDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
