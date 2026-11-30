"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Eye, Users, FileText, Globe2, RefreshCw } from "lucide-react";

type Visit = {
  id: number;
  visitor_id: string;
  page_path: string;
  referrer_host: string | null;
  campaign_source: string | null;
  created_at: string;
};

const lagosDate = (value: string | Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));

const timeLabel = (value: string) =>
  new Date(value).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" });

type Period = "today" | 7 | 30 | 90;

const startOfTodayInLagos = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "";
  // Nigeria uses UTC+01:00 year-round; query from midnight local time.
  return new Date(`${part("year")}-${part("month")}-${part("day")}T00:00:00+01:00`).toISOString();
};

export function SiteTrafficAnalytics() {
  const [period, setPeriod] = useState<Period>(7);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("The analytics database connection is unavailable.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const since = period === "today"
      ? startOfTodayInLagos()
      : new Date(Date.now() - period * 24 * 60 * 60 * 1000).toISOString();
    const { data, error: queryError } = await supabase
      .from("site_visit_events")
      .select("id,visitor_id,page_path,referrer_host,campaign_source,created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(20000);
    if (queryError) {
      setError(queryError.message);
      setVisits([]);
    } else {
      setVisits((data || []) as Visit[]);
    }
    setLoading(false);
  }, [period]);

  useEffect(() => { void load(); }, [load]);

  const metrics = useMemo(() => {
    const today = lagosDate(new Date());
    const unique = new Set(visits.map((visit) => visit.visitor_id));
    const todayVisits = visits.filter((visit) => lagosDate(visit.created_at) === today);
    const todayUnique = new Set(todayVisits.map((visit) => visit.visitor_id));
    const pageCounts = new Map<string, number>();
    const sourceCounts = new Map<string, number>();
    const dailyCounts = new Map<string, number>();
    for (const visit of visits) {
      pageCounts.set(visit.page_path, (pageCounts.get(visit.page_path) || 0) + 1);
      const source = visit.campaign_source || visit.referrer_host || "Direct / unknown";
      sourceCounts.set(source, (sourceCounts.get(source) || 0) + 1);
      const date = lagosDate(visit.created_at);
      dailyCounts.set(date, (dailyCounts.get(date) || 0) + 1);
    }
    const daysToShow = Array.from({ length: period === 7 ? 7 : 14 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - ( (period === 7 ? 6 : 13) - index));
      const key = lagosDate(date);
      return { key, label: new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" }).format(date), count: dailyCounts.get(key) || 0 };
    });
    const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({
      key: String(hour),
      label: `${hour === 0 || hour === 12 ? 12 : hour % 12}${hour < 12 ? "a" : "p"}`,
      count: 0,
    }));
    for (const visit of todayVisits) {
      const hour = Number(new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Lagos",
        hour: "2-digit",
        hourCycle: "h23",
      }).format(new Date(visit.created_at)));
      if (Number.isInteger(hour) && hour >= 0 && hour < 24) hourlyCounts[hour].count += 1;
    }
    return {
      total: visits.length,
      unique: unique.size,
      today: todayVisits.length,
      todayUnique: todayUnique.size,
      pages: Array.from(pageCounts, ([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 7),
      sources: Array.from(sourceCounts, ([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 7),
      daily: daysToShow,
      hourly: hourlyCounts,
    };
  }, [visits, period]);

  const chartData = period === "today" ? metrics.hourly : metrics.daily;
  const maxChart = Math.max(1, ...chartData.map((item) => item.count));

  return (
    <section className="site-traffic-analytics mt-7 rounded-3xl border border-[#dfe8dd] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#789078]">Storefront audience</p>
          <h2 className="mt-1 text-xl font-bold text-[#1e3b29]">Website visitors & visits</h2>
          <p className="mt-1 text-xs text-[#879286]">Traffic from the public eCuisine website. Admin pages are excluded.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-[#f1f5ef] p-1">
            {(["today", 7, 30, 90] as const).map((option) => (
              <button key={option} onClick={() => setPeriod(option)} className={`rounded-lg px-3 py-2 text-[11px] font-bold ${period === option ? "bg-[#245b42] text-white shadow-sm" : "text-[#657664]"}`}>
                {option === "today" ? "Today" : `${option} days`}
              </button>
            ))}
          </div>
          <button onClick={() => void load()} aria-label="Refresh visitor analytics" className="rounded-xl border border-[#e3eae1] p-2.5 text-[#52745a] hover:bg-[#f7f9f5]"><RefreshCw size={15}/></button>
        </div>
      </div>

      {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-xs text-red-700">Visitor analytics could not load: {error}</p> : loading ? (
        <p className="mt-6 text-xs text-[#718271]">Loading visitor data…</p>
      ) : (
        <>
          <div className="site-traffic-metrics mt-5 grid grid-cols-2 gap-2 sm:mt-6 sm:gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Page views", value: metrics.total.toLocaleString("en-NG"), note: period === "today" ? "Today · Lagos time" : `Last ${period} days`, icon: Eye },
              { label: "Unique visitors", value: metrics.unique.toLocaleString("en-NG"), note: period === "today" ? "Distinct browsers today" : "Distinct anonymous browsers", icon: Users },
              { label: "Today's unique visitors", value: metrics.todayUnique.toLocaleString("en-NG"), note: `${metrics.today} page views today`, icon: Globe2 },
              { label: "Pages visited", value: metrics.pages.length ? String(new Set(visits.map((visit) => visit.page_path)).size) : "0", note: "Different storefront pages", icon: FileText },
            ].map((item) => (
              <article key={item.label} className="site-traffic-metric rounded-2xl border border-[#e8eee6] bg-[#fbfcfa] p-3 sm:p-4">
                <div className="flex items-center justify-between"><p className="text-[11px] font-semibold text-[#788777]">{item.label}</p><item.icon size={17} className="text-[#5e8065]"/></div>
                <p className="mt-2 text-2xl font-bold tracking-tight text-[#1e3b29]">{item.value}</p>
                <p className="mt-1 text-[10px] text-[#97a194]">{item.note}</p>
              </article>
            ))}
          </div>

          {visits.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[#dce6d9] bg-[#fafcf9] px-5 py-9 text-center">
              <Eye className="mx-auto text-[#9aad98]" size={25}/>
              <p className="mt-3 text-sm font-bold text-[#405744]">Visitor tracking is ready</p>
              <p className="mt-1 text-xs text-[#879286]">No storefront visits have been recorded in this period yet. Open the public website in another tab to create the first test visit.</p>
            </div>
          ) : (
            <div className="site-traffic-chart-grid mt-5 grid gap-3 xl:grid-cols-[1.5fr_1fr] sm:mt-6 sm:gap-5">
              <section className="rounded-2xl border border-[#e8eee6] p-4 sm:p-5">
                <h3 className="text-sm font-bold text-[#294332]">{period === "today" ? "Hourly visits today" : "Daily visits"}</h3>
                <p className="mt-1 text-[10px] text-[#879286]">{period === "today" ? "Today · Lagos time" : `Last ${period === 7 ? 7 : 14} days shown · Lagos time`}</p>
                <div className="site-traffic-chart mt-4 flex h-32 items-end gap-1 rounded-xl border border-[#edf0f2] bg-gradient-to-b from-[#f8fafb] to-white px-2 pb-2 pt-2 sm:h-40 sm:gap-2">
                  {chartData.map((item) => (
                    <div key={item.key} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
                      <div title={`${item.label}: ${item.count} visits`} className="site-traffic-bar w-full rounded-t-md bg-gradient-to-t from-[#24292e] via-[#606a73] to-[#c5cbd1] shadow-[0_2px_6px_rgba(15,20,25,.12)] transition-opacity group-hover:opacity-75" style={{ height: `${item.count ? Math.max(4, item.count / maxChart * 100) : 0}%` }}/>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-[9px] text-[#8b9788]">
                  {period === "today" ? <><span>12a</span><span>6a</span><span>12p</span><span>6p</span><span>11p</span></> : <><span>{metrics.daily[0]?.label}</span><span>{metrics.daily[Math.floor(metrics.daily.length / 2)]?.label}</span><span>{metrics.daily[metrics.daily.length - 1]?.label}</span></>}
                </div>
              </section>
              <section className="rounded-2xl border border-[#e8eee6] p-4 sm:p-5">
                <h3 className="text-sm font-bold text-[#294332]">Top pages</h3>
                <p className="mt-1 text-[10px] text-[#879286]">Most viewed storefront routes</p>
                <div className="mt-4 space-y-3">
                  {metrics.pages.map((page) => (
                    <div key={page.label}>
                      <div className="mb-1 flex items-center justify-between gap-3 text-[11px]"><span className="min-w-0 truncate text-[#526452]">{page.label}</span><b className="shrink-0 text-[#315b3e]">{page.count}</b></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#edf2eb]"><div className="h-full rounded-full bg-[#83a58a]" style={{ width: `${page.count / Math.max(1, metrics.pages[0]?.count || 1) * 100}%` }}/></div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          <div className="site-traffic-secondary mt-4 grid gap-3 lg:grid-cols-2 sm:mt-5 sm:gap-5">
            <section className="rounded-2xl border border-[#e8eee6] p-4 sm:p-5">
              <h3 className="text-sm font-bold text-[#294332]">Traffic sources</h3>
              <p className="mt-1 text-[10px] text-[#879286]">Referring domains and campaign tags</p>
              <div className="mt-4 space-y-2">
                {metrics.sources.length ? metrics.sources.map((source) => (
                  <div key={source.label} className="flex items-center justify-between gap-3 rounded-lg bg-[#f8faf7] px-3 py-2 text-[11px]"><span className="truncate text-[#596a58]">{source.label}</span><b className="text-[#315b3e]">{source.count}</b></div>
                )) : <p className="text-xs text-[#879286]">No source information yet.</p>}
              </div>
            </section>
            <section className="rounded-2xl border border-[#e8eee6] p-4 sm:p-5">
              <h3 className="text-sm font-bold text-[#294332]">Recent storefront activity</h3>
              <p className="mt-1 text-[10px] text-[#879286]">Latest recorded page visits</p>
              <div className="mt-4 space-y-2">
                {visits.slice(0, 7).map((visit) => (
                  <div key={visit.id} className="flex items-start justify-between gap-3 border-b border-[#f0f3ee] pb-2 last:border-0">
                    <div className="min-w-0"><p className="truncate text-[11px] font-semibold text-[#526452]">{visit.page_path}</p><p className="mt-1 truncate text-[9px] text-[#98a294]">{visit.campaign_source || visit.referrer_host || "Direct / unknown"}</p></div>
                    <time className="shrink-0 text-[9px] text-[#879286]">{timeLabel(visit.created_at)}</time>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <p className="mt-4 text-[10px] leading-5 text-[#96a092]">Visitors are counted using a random browser identifier stored locally on their device. No names, email addresses, IP addresses, or full referrer URLs are collected. Counts are approximate and may exclude visitors who block browser storage or tracking.</p>
        </>
      )}
    </section>
  );
}
