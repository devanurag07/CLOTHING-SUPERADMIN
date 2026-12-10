"use client";

import { format, formatDistanceToNowStrict, parseISO } from "date-fns";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Layers,
  MousePointerClick,
  Repeat,
  Shirt,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

import type { ClothingDashboardApi } from "../api";
import type { ClothingAnalytics, ClothingDateRange, ClothingFilterOptions, ClothingFilters, ClothingSide } from "../types";

const nf = new Intl.NumberFormat();
const ALL = "all";
const RANGES: ClothingDateRange[] = ["today", "week", "month", "last_month", "6months", "1year", "overall"];
const SIDES: ClothingSide[] = ["male", "female", "unisex", "unknown"];
const SIDE_COLORS: Record<ClothingSide, string> = {
  male: "#3b82f6",
  female: "#ec4899",
  unisex: "#8b5cf6",
  unknown: "#94a3b8",
};
const PRIMARY = "#6366f1";
const DAY_SLOT_PX = 44;
// Charts are drawn without animation: Recharts animations stall when a card resizes while they run
// (cards settle size on load), leaving bars mid-way or blank.

interface ClothingDashboardProps {
  api: ClothingDashboardApi;
  /** Link for a store row (its detail page in this panel); omit for plain text. */
  storeHref?: (storeId: number) => string;
}

export function ClothingDashboard({ api, storeHref }: ClothingDashboardProps) {
  const t = useTranslations("clothingDashboard");
  const [filters, setFilters] = useState<ClothingFilters>({ date_range: "month" });
  const [options, setOptions] = useState<ClothingFilterOptions | null>(null);
  const [data, setData] = useState<ClothingAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.getFilterOptions().then(setOptions).catch(() => setOptions({ stores: [], cities: [] }));
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    api
      .getAnalytics(filters)
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [api, filters]);

  const sideLabel = (s: ClothingSide) => t(`sides.${s}`);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={filters.date_range} onValueChange={(v) => setFilters((f) => ({ ...f, date_range: v as ClothingDateRange }))}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGES.map((r) => (
              <SelectItem key={r} value={r}>
                {t(`ranges.${r}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.store_ids?.[0] ? String(filters.store_ids[0]) : ALL}
          onValueChange={(v) => setFilters((f) => ({ ...f, store_ids: v === ALL ? undefined : [Number(v)] }))}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allStores")}</SelectItem>
            {options?.stores.map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>
                {s.name} · {s.code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.city || ALL} onValueChange={(v) => setFilters((f) => ({ ...f, city: v === ALL ? undefined : v }))}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allCities")}</SelectItem>
            {options?.cities.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={filters.gender ?? ALL}
          onValueChange={(v) => v && setFilters((f) => ({ ...f, gender: v === ALL ? undefined : (v as ClothingFilters["gender"]) }))}
        >
          <ToggleGroupItem value={ALL} className="px-3 text-xs">
            {t("allSides")}
          </ToggleGroupItem>
          {(["male", "female", "unisex"] as const).map((s) => (
            <ToggleGroupItem key={s} value={s} className="px-3 text-xs">
              {sideLabel(s)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {error && !data ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">{t("couldNotLoad")}</CardContent>
        </Card>
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
          <Skeleton className="h-[360px] rounded-xl sm:col-span-2 lg:col-span-4" />
        </div>
      ) : (
        <div className={cn("space-y-6 transition-opacity", loading && "opacity-60")}>
          <KpiGrid data={data} />

          <DailyChart data={data} sideLabel={sideLabel} />

          <div className="grid gap-6 lg:grid-cols-2">
            <MonthlyTrend data={data} />
            <GenderSplit data={data} sideLabel={sideLabel} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <PeakHours data={data} />
            <Weekdays data={data} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <TopGarments data={data} sideLabel={sideLabel} />
            <TopCategories data={data} />
          </div>

          <StoreLeaderboard data={data} storeHref={storeHref} />

          <div className="grid gap-6 lg:grid-cols-2">
            <StoreGrowth data={data} />
            <Cities data={data} />
          </div>

          <RecentTryons data={data} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- KPIs

function KpiGrid({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  const { totals, stores, catalogue } = data;
  const multiPct = totals.sessions_with_tryon ? (totals.multi_look_sessions / totals.sessions_with_tryon) * 100 : 0;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi icon={Shirt} label={t("kpi.tryons")} value={nf.format(totals.tryons)} change={totals.tryons_change_pct} />
      <Kpi icon={Users} label={t("kpi.sessions")} value={nf.format(totals.sessions)} change={totals.sessions_change_pct} />
      <Kpi
        icon={MousePointerClick}
        label={t("kpi.engagement")}
        value={`${totals.engagement_rate}%`}
        hint={t("kpi.engagementHint", { n: nf.format(totals.sessions_with_tryon) })}
      />
      <Kpi icon={Activity} label={t("kpi.perSession")} value={totals.avg_tryons_per_session.toFixed(1)} hint={t("kpi.perSessionHint")} />
      <Kpi
        icon={Repeat}
        label={t("kpi.multiLook")}
        value={`${multiPct.toFixed(0)}%`}
        hint={t("kpi.multiLookHint", { n: nf.format(totals.multi_look_sessions) })}
      />
      <Kpi
        icon={Store}
        label={t("kpi.activeStores")}
        value={`${nf.format(stores.with_tryons)} / ${nf.format(stores.total)}`}
        hint={t("kpi.activeStoresHint", { active: nf.format(stores.active), added: nf.format(stores.new_in_range) })}
      />
      <Kpi
        icon={AlertTriangle}
        label={t("kpi.idleStores")}
        value={nf.format(stores.idle_7d)}
        hint={t("kpi.idleStoresHint")}
        warn={stores.idle_7d > 0}
      />
      <Kpi
        icon={Layers}
        label={t("kpi.garmentsTried")}
        value={`${nf.format(catalogue.garments_tried)} / ${nf.format(catalogue.active_garments)}`}
        hint={t("kpi.garmentsTriedHint", { categories: nf.format(catalogue.categories) })}
      />
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  change,
  warn,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  change?: number | null;
  warn?: boolean;
}) {
  const t = useTranslations("clothingDashboard");
  return (
    <Card className="gap-0 py-4">
      <CardContent className="px-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">{label}</p>
          <Icon className={cn("h-4 w-4", warn ? "text-amber-500" : "text-muted-foreground")} />
        </div>
        <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
        {change !== undefined && change !== null ? (
          <p className={cn("mt-1 flex items-center gap-1 text-[11px]", change >= 0 ? "text-emerald-600" : "text-red-500")}>
            {change >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(change)}% {t("kpi.vsPrevious")}
          </p>
        ) : hint ? (
          <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------- charts

function ChartCard({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle className="text-sm">{title}</CardTitle>
        {description && <CardDescription className="text-xs">{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Empty() {
  const t = useTranslations("clothingDashboard");
  return <p className="py-12 text-center text-xs text-muted-foreground">{t("noData")}</p>;
}

const axis = { tick: { fontSize: 11 }, tickLine: false, axisLine: false } as const;

function DayTick({ x, y, payload, index }: { x?: number; y?: number; payload?: { value: string }; index?: number }) {
  if (!payload) return null;
  const d = parseISO(payload.value);
  const weekend = d.getDay() === 0 || d.getDay() === 6;
  return (
    <g transform={`translate(${x},${y})`}>
      <text dy={12} textAnchor="middle" fontSize={11} className={weekend ? "fill-foreground font-semibold" : "fill-muted-foreground"}>
        {format(d, "d")}
      </text>
      {(index === 0 || d.getDate() === 1) && (
        <text dy={26} textAnchor="middle" fontSize={10} className="fill-muted-foreground">
          {format(d, "MMM")}
        </text>
      )}
    </g>
  );
}

/** One bar per day, stacked by side; scrolls sideways when the period is longer than the card. */
function DailyChart({ data, sideLabel }: { data: ClothingAnalytics; sideLabel: (s: ClothingSide) => string }) {
  const t = useTranslations("clothingDashboard");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const days = data.daily;
  const total = days.reduce((n, d) => n + d.total, 0);
  const sides = SIDES.filter((s) => days.some((d) => d[s] > 0));

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth;
    setCanScrollBack(el.scrollLeft > 0);
  }, [data]);

  return (
    <ChartCard title={t("charts.daily")} description={t("charts.dailyDesc")}>
      {total === 0 ? (
        <Empty />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {sides.map((s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SIDE_COLORS[s] }} />
                {sideLabel(s)}
              </span>
            ))}
          </div>
          <div className="relative">
            {canScrollBack && (
              <>
                <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-card to-transparent" />
                <span className="pointer-events-none absolute left-0 top-0 z-10 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                  ‹ {t("charts.earlierDays")}
                </span>
              </>
            )}
            <div ref={scrollRef} onScroll={(e) => setCanScrollBack(e.currentTarget.scrollLeft > 4)} className="w-full overflow-x-auto pb-2">
              <div style={{ height: 280, width: "100%", minWidth: days.length * DAY_SLOT_PX }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={days} margin={{ top: 20, right: 8, left: 8, bottom: 0 }} barCategoryGap="18%">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
                    <XAxis dataKey="date" interval={0} height={34} tick={<DayTick />} tickLine={false} axisLine={false} />
                    <YAxis hide domain={[0, (max: number) => Math.max(1, Math.ceil(max * 1.1))]} />
                    <Tooltip
                      cursor={{ fill: "rgba(148,163,184,0.12)" }}
                      labelFormatter={(d: string) => format(parseISO(d), "EEE, MMM d, yyyy")}
                      formatter={(v: number, name: string) => [nf.format(v), name]}
                      contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    />
                    {sides.map((s) => (
                      <Bar isAnimationActive={false} key={s} dataKey={s} name={sideLabel(s)} stackId="day" fill={SIDE_COLORS[s]} />
                    ))}
                    <Bar isAnimationActive={false} dataKey={() => 0} stackId="day" fill="transparent" legendType="none">
                      <LabelList
                        dataKey="total"
                        position="top"
                        formatter={(v: unknown) => (Number(v) ? nf.format(Number(v)) : "")}
                        className="fill-foreground"
                        fontSize={10}
                        fontWeight={600}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          {data.window.daily_truncated && <p className="mt-2 text-[11px] text-muted-foreground">{t("charts.truncated")}</p>}
        </>
      )}
    </ChartCard>
  );
}

function MonthlyTrend({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  return (
    <ChartCard title={t("charts.monthly")} description={t("charts.monthlyDesc")}>
      <div className="h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data.monthly} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
            <XAxis dataKey="label" {...axis} tickFormatter={(l: string) => l.split(" ")[0]} />
            <YAxis {...axis} allowDecimals={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Bar isAnimationActive={false} dataKey="tryons" name={t("kpi.tryons")} fill={PRIMARY} radius={[3, 3, 0, 0]} />
            <Line isAnimationActive={false} dataKey="sessions" name={t("kpi.sessions")} stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

function GenderSplit({ data, sideLabel }: { data: ClothingAnalytics; sideLabel: (s: ClothingSide) => string }) {
  const t = useTranslations("clothingDashboard");
  const rows = SIDES.map((s) => ({ side: s, name: sideLabel(s), value: data.gender_split[s] })).filter((r) => r.value > 0);
  const total = rows.reduce((n, r) => n + r.value, 0);
  return (
    <ChartCard title={t("charts.gender")} description={t("charts.genderDesc")}>
      {total === 0 ? (
        <Empty />
      ) : (
        <div className="flex h-[260px] items-center gap-6">
          <div className="h-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie isAnimationActive={false} data={rows} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="none">
                  {rows.map((r) => (
                    <Cell key={r.side} fill={SIDE_COLORS[r.side]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => nf.format(v)} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="w-40 space-y-3 text-sm">
            {rows.map((r) => (
              <li key={r.side} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SIDE_COLORS[r.side] }} />
                <span className="flex-1 text-muted-foreground">{r.name}</span>
                <span className="font-semibold tabular-nums">{((r.value / total) * 100).toFixed(0)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

function PeakHours({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  const max = Math.max(...data.peak_hours.map((h) => h.count));
  const hourLabel = (h: number) => format(new Date(2000, 0, 1, h), "ha").toLowerCase();
  return (
    <ChartCard title={t("charts.peakHours")} description={t("charts.peakHoursDesc")}>
      {max === 0 ? (
        <Empty />
      ) : (
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.peak_hours} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
              <XAxis dataKey="hour" {...axis} interval={2} tickFormatter={hourLabel} />
              <YAxis {...axis} allowDecimals={false} />
              <Tooltip labelFormatter={(h: number) => hourLabel(h)} formatter={(v: number) => [nf.format(v), t("kpi.tryons")]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar isAnimationActive={false} dataKey="count" radius={[3, 3, 0, 0]}>
                {data.peak_hours.map((h) => (
                  <Cell key={h.hour} fill={h.count === max ? PRIMARY : "#c7d2fe"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

function Weekdays({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  const max = Math.max(...data.weekdays.map((d) => d.count));
  return (
    <ChartCard title={t("charts.weekdays")} description={t("charts.weekdaysDesc")}>
      {max === 0 ? (
        <Empty />
      ) : (
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.weekdays} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} allowDecimals={false} />
              <Tooltip formatter={(v: number) => [nf.format(v), t("kpi.tryons")]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar isAnimationActive={false} dataKey="count" radius={[3, 3, 0, 0]}>
                {data.weekdays.map((d) => (
                  <Cell key={d.day} fill={d.count === max ? "#10b981" : "#a7f3d0"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

function TopGarments({ data, sideLabel }: { data: ClothingAnalytics; sideLabel: (s: ClothingSide) => string }) {
  const t = useTranslations("clothingDashboard");
  const max = data.top_garments[0]?.count ?? 0;
  return (
    <ChartCard title={t("charts.topGarments")} description={t("charts.topGarmentsDesc")}>
      {!data.top_garments.length ? (
        <Empty />
      ) : (
        <ul className="max-h-[360px] space-y-2.5 overflow-y-auto pr-1">
          {data.top_garments.map((g, i) => (
            <li key={g.garment_id} className="flex items-center gap-3">
              <span className="w-5 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element -- catalogue image on our CDN */}
              <img src={g.image_url} alt="" className="h-10 w-10 shrink-0 rounded-md border bg-muted object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{g.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {g.store_name} · {sideLabel(g.gender)}
                </p>
                <div className="mt-1 h-1.5 rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${(g.count / max) * 100}%`, backgroundColor: SIDE_COLORS[g.gender] }} />
                </div>
              </div>
              <span className="text-sm font-semibold tabular-nums">{nf.format(g.count)}</span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

function TopCategories({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  const rows = data.top_categories.map((c) => ({ ...c, label: `${c.name} · ${c.store_name}` }));
  return (
    <ChartCard title={t("charts.topCategories")} description={t("charts.topCategoriesDesc")}>
      {!rows.length ? (
        <Empty />
      ) : (
        <div style={{ height: Math.max(180, rows.length * 32) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="label" width={170} {...axis} />
              <Tooltip formatter={(v: number) => [nf.format(v), t("kpi.tryons")]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar isAnimationActive={false} dataKey="count" fill={PRIMARY} radius={[0, 3, 3, 0]}>
                <LabelList dataKey="count" position="right" fontSize={11} className="fill-foreground" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

function StoreLeaderboard({ data, storeHref }: { data: ClothingAnalytics; storeHref?: (id: number) => string }) {
  const t = useTranslations("clothingDashboard");
  const rows = data.store_leaderboard;
  return (
    <ChartCard title={t("charts.stores")} description={t("charts.storesDesc")}>
      {!rows.length ? (
        <Empty />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">#</th>
                <th className="py-2 pr-3 font-medium">{t("table.store")}</th>
                <th className="py-2 pr-3 font-medium">{t("table.city")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("kpi.tryons")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("kpi.sessions")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("kpi.engagement")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("table.garments")}</th>
                <th className="py-2 pr-3 font-medium">{t("table.lastTryon")}</th>
                <th className="py-2 font-medium">{t("table.status")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => {
                const name = (
                  <>
                    <span className="font-medium">{s.name}</span>
                    <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{s.code}</span>
                  </>
                );
                return (
                  <tr key={s.store_id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{i + 1}</td>
                    <td className="py-2.5 pr-3">
                      {storeHref ? (
                        <Link href={storeHref(s.store_id)} className="hover:underline">
                          {name}
                        </Link>
                      ) : (
                        name
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{s.city || "—"}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{nf.format(s.tryons)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{nf.format(s.sessions)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {s.sessions ? `${((s.sessions_with_tryon / s.sessions) * 100).toFixed(0)}%` : "—"}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{nf.format(s.garments)}</td>
                    <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                      {s.last_tryon_at ? formatDistanceToNowStrict(parseISO(s.last_tryon_at), { addSuffix: true }) : t("table.never")}
                    </td>
                    <td className="py-2.5">
                      <Badge variant={s.is_active ? "secondary" : "outline"}>{s.is_active ? t("table.active") : t("table.inactive")}</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </ChartCard>
  );
}

function StoreGrowth({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  return (
    <ChartCard title={t("charts.growth")} description={t("charts.growthDesc")}>
      <div className="h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data.store_growth} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
            <XAxis dataKey="label" {...axis} tickFormatter={(l: string) => l.split(" ")[0]} />
            <YAxis {...axis} allowDecimals={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Bar isAnimationActive={false} dataKey="added" name={t("charts.growthAdded")} fill="#f59e0b" radius={[3, 3, 0, 0]} />
            <Line isAnimationActive={false} dataKey="total" name={t("charts.growthTotal")} stroke={PRIMARY} strokeWidth={2} dot={{ r: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

function Cities({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  const max = Math.max(1, ...data.cities.map((c) => c.tryons));
  return (
    <ChartCard title={t("charts.cities")} description={t("charts.citiesDesc")}>
      {!data.cities.length ? (
        <Empty />
      ) : (
        <ul className="max-h-[240px] space-y-2.5 overflow-y-auto pr-1">
          {data.cities.map((c) => (
            <li key={`${c.city}-${c.state}`}>
              <div className="flex items-baseline justify-between text-sm">
                <span>
                  <span className="font-medium">{c.city}</span>
                  {c.state && <span className="ml-1.5 text-[11px] text-muted-foreground">{c.state}</span>}
                </span>
                <span className="tabular-nums">
                  <span className="font-semibold">{nf.format(c.tryons)}</span>
                  <span className="ml-1.5 text-[11px] text-muted-foreground">{t("charts.citiesStores", { n: c.stores })}</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(c.tryons / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

function RecentTryons({ data }: { data: ClothingAnalytics }) {
  const t = useTranslations("clothingDashboard");
  const items = useMemo(() => data.recent_tryons, [data]);
  return (
    <ChartCard title={t("charts.recent")} description={t("charts.recentDesc")}>
      {!items.length ? (
        <Empty />
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((r) => (
            <a key={r.id} href={r.output_url} target="_blank" rel="noreferrer" className="group block">
              {/* eslint-disable-next-line @next/next/no-img-element -- try-on result on our CDN */}
              <img src={r.output_url} alt={r.garment_name} className="aspect-[3/4] w-full rounded-lg border bg-muted object-cover transition-opacity group-hover:opacity-90" />
              <p className="mt-1 truncate text-xs font-medium">{r.garment_name}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {r.store_name} · {formatDistanceToNowStrict(parseISO(r.created_at), { addSuffix: true })}
              </p>
            </a>
          ))}
        </div>
      )}
    </ChartCard>
  );
}
