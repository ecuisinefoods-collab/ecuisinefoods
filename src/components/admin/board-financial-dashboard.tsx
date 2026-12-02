"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowDownRight, ArrowUpRight, Banknote, CalendarDays,
  CheckCircle2, ChevronRight, CircleDollarSign, Expand, FileDown,
  Info, Package, RefreshCw, ShieldAlert, ShoppingBag, TrendingUp,
  Wallet, X, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type PeriodKey = "30d" | "90d" | "6m" | "ytd" | "12m";
type OrderRow = {
  id: string; status: string; subtotal: number; discount_amount: number;
  created_at: string; completed_at: string | null;
};
type ManualRow = { id: string; status: string; sale_date: string; total_amount: number };
type AffiliateRow = { id: string; status: string; payment_status: string; sale_date: string };
type FinanceRow = { id: string; transaction_type: string; category: string; amount: number; transaction_date: string; status: string };
type AccountRow = { id: string; name: string; opening_balance: number; account_type: string; is_active: boolean };
type ProductionRow = { id: string; status: string; production_cost: number; overhead_cost: number; production_date: string };
type PurchaseRow = { id: string; status: string; total_amount: number; purchase_date: string };
type OrderItem = { order_id: string; quantity: number; line_total: number };
type ManualItem = { sale_id: string; quantity: number; unit_price: number; line_total: number | null };
type AffiliateItem = { sale_id: string; quantity: number; unit_selling_price: number };

type SaleRecord = { id: string; date: string; source: "website" | "offline" | "affiliate"; label: string; value: number };
type TrendBucket = { key: string; label: string; start: string; end: string; website: number; offline: number; affiliate: number };
type FinanceData = {
  orders: OrderRow[];
  manualSales: ManualRow[];
  affiliateSales: AffiliateRow[];
  financeRows: FinanceRow[];
  accounts: AccountRow[];
  production: ProductionRow[];
  purchases: PurchaseRow[];
  orderItems: OrderItem[];
  manualItems: ManualItem[];
  affiliateItems: AffiliateItem[];
  financeError: string;
};

const TIME_ZONE = "Africa/Lagos";
const money = (amount: number) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 0,
}).format(amount || 0);
const integer = (amount: number) => new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(amount || 0);
const percent = (amount: number) => (amount > 0 ? "+" : "") + amount.toFixed(1) + "%";

function dayKey(value: string | Date) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(value));
}
function shiftDays(key: string, offset: number) {
  const parts = key.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + offset));
  return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0") + "-" + String(date.getUTCDate()).padStart(2, "0");
}
function shiftMonths(key: string, offset: number) {
  const parts = key.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1 + offset, 1));
  return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
}
function monday(key: string) {
  const parts = key.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return shiftDays(key, -((date.getUTCDay() + 6) % 7));
}
function labelDate(key: string, monthOnly = false) {
  return new Intl.DateTimeFormat("en-NG", monthOnly
    ? { month: "short", year: "2-digit", timeZone: TIME_ZONE }
    : { day: "numeric", month: "short", timeZone: TIME_ZONE }
  ).format(new Date(key + "T12:00:00+01:00"));
}
function periodDetails(period: PeriodKey, today: string) {
  if (period === "30d") return { start: shiftDays(today, -29), end: shiftDays(today, 1) };
  if (period === "90d") return { start: shiftDays(today, -89), end: shiftDays(today, 1) };
  if (period === "ytd") return { start: today.slice(0, 4) + "-01-01", end: shiftDays(today, 1) };
  if (period === "6m") return { start: shiftMonths(today.slice(0, 7), -5) + "-01", end: shiftDays(today, 1) };
  return { start: shiftMonths(today.slice(0, 7), -11) + "-01", end: shiftDays(today, 1) };
}
function makeBuckets(period: PeriodKey, today: string): TrendBucket[] {
  const bounds = periodDetails(period, today);
  if (period === "30d") {
    return Array.from({ length: 30 }, (_, index) => {
      const key = shiftDays(today, index - 29);
      return { key, label: labelDate(key), start: key, end: shiftDays(key, 1), website: 0, offline: 0, affiliate: 0 };
    });
  }
  if (period === "90d") {
    const currentWeek = monday(today);
    return Array.from({ length: 13 }, (_, index) => {
      const key = shiftDays(currentWeek, (index - 12) * 7);
      return { key, label: labelDate(key), start: key, end: shiftDays(key, 7), website: 0, offline: 0, affiliate: 0 };
    }).filter(item => item.end > bounds.start && item.start < bounds.end);
  }
  const firstMonth = bounds.start.slice(0, 7);
  const lastMonth = today.slice(0, 7);
  const months: TrendBucket[] = [];
  let cursor = firstMonth;
  while (cursor <= lastMonth) {
    const start = cursor + "-01";
    const nextMonth = shiftMonths(cursor, 1);
    months.push({
      key: cursor, label: labelDate(start, true), start,
      end: nextMonth + "-01", website: 0, offline: 0, affiliate: 0,
    });
    cursor = nextMonth;
  }
  return months;
}
function bucketFor(value: string, period: PeriodKey) {
  const key = dayKey(value);
  if (period === "30d") return key;
  if (period === "90d") return monday(key);
  return key.slice(0, 7);
}
function isBetween(value: string, start: string, end: string) {
  const key = dayKey(value);
  return key >= start && key < end;
}
function formatTime(value: Date) {
  return value.toLocaleTimeString("en-NG", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" }) + " WAT";
}
function linePath(points: { x: number; y: number }[]) {
  if (!points.length) return "";
  return points.map((point, index) => (index === 0 ? "M " : " L ") + point.x + " " + point.y).join("");
}

function SalesTrend({ buckets }: { buckets: TrendBucket[] }) {
  const series = [
    { key: "website" as const, label: "Website", color: "#3f936a" },
    { key: "offline" as const, label: "Offline", color: "#8b78c2" },
    { key: "affiliate" as const, label: "Affiliate", color: "#d0a958" },
  ];
  const width = 940, height = 300, left = 65, right = 16, top = 18, bottom = 42;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const maxValue = Math.max(1, ...buckets.flatMap(item => series.map(s => item[s.key])));
  const cap = maxValue * 1.2;
  const coords = (value: number, index: number) => ({
    x: buckets.length < 2 ? left + plotWidth / 2 : left + index / (buckets.length - 1) * plotWidth,
    y: top + plotHeight - value / cap * plotHeight,
  });
  const hasValues = buckets.some(bucket => series.some(s => bucket[s.key] > 0));
  const marks = buckets.length <= 7 ? buckets.map((_, i) => i) : [0, Math.round((buckets.length - 1) / 3), Math.round((buckets.length - 1) * 2 / 3), buckets.length - 1];

  if (!buckets.length || !hasValues) {
    return <div className="bfd-chart-empty"><Activity size={25}/><strong>No sales in this reporting window</strong><span>Try a longer period or review the sales records.</span></div>;
  }
  return (
    <div className="bfd-chart-scroll">
      <svg viewBox={"0 0 " + width + " " + height} className="bfd-sales-svg" role="img" aria-label="Tracked product sales trend by sales source">
        <defs>
          {series.map(item => <linearGradient id={"bfd-" + item.key} key={item.key} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={item.color} stopOpacity=".19"/><stop offset="100%" stopColor={item.color} stopOpacity="0"/></linearGradient>)}
        </defs>
        {[0, .25, .5, .75, 1].map((fraction, index) => {
          const y = top + fraction * plotHeight;
          return <g key={index}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e7e8df" strokeDasharray="4 6"/>
            <text x={left - 10} y={y + 4} textAnchor="end" className="bfd-chart-label">{money(cap * (1 - fraction)).replace(",000", "k")}</text>
          </g>;
        })}
        {series.map(item => {
          const points = buckets.map((bucket, index) => coords(bucket[item.key], index));
          const path = linePath(points);
          const fill = path + " L " + points[points.length - 1].x + " " + (top + plotHeight) + " L " + points[0].x + " " + (top + plotHeight) + " Z";
          return <g key={item.key}>
            <path d={fill} fill={"url(#bfd-" + item.key + ")"} />
            <path d={path} fill="none" stroke={item.color} strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
            {points.map((point, index) => {
              if (buckets.length > 13 && index % 3 !== 0 && index !== points.length - 1) return null;
              return <circle key={buckets[index].key} cx={point.x} cy={point.y} r="4" fill="#fff" stroke={item.color} strokeWidth="2.4"><title>{buckets[index].label + " · " + item.label + ": " + money(buckets[index][item.key])}</title></circle>;
            })}
          </g>;
        })}
        {marks.map(index => <text key={buckets[index].key} x={coords(0, index).x} y={height - 12} textAnchor={index === 0 ? "start" : index === buckets.length - 1 ? "end" : "middle"} className="bfd-chart-label">{buckets[index].label}</text>)}
      </svg>
    </div>
  );
}

function DonutChart({ website, offline, affiliate }: { website: number; offline: number; affiliate: number }) {
  const total = website + offline + affiliate;
  const values = [
    { label: "Website orders", value: website, color: "#3f936a" },
    { label: "Offline sales", value: offline, color: "#8b78c2" },
    { label: "Affiliate sales", value: affiliate, color: "#d0a958" },
  ];
  let offset = 0;
  const gradient = values.filter(item => item.value > 0).map(item => {
    const start = offset;
    offset += item.value / Math.max(total, 1) * 100;
    return item.color + " " + start + "% " + offset + "%";
  }).join(", ");
  return (
    <div className="bfd-donut-area">
      <div className="bfd-donut" style={{ background: total ? "conic-gradient(" + gradient + ")" : "conic-gradient(#e5e7df 0 100%)" }}>
        <div className="bfd-donut-core"><strong>{money(total)}</strong><span>TRACKED SALES</span></div>
      </div>
      <div className="bfd-donut-legend">
        {values.map(item => <div className="bfd-donut-row" key={item.label}>
          <i style={{ background: item.color }}/>
          <span>{item.label}</span>
          <strong>{money(item.value)}</strong>
          <small>{total ? Math.round(item.value / total * 100) : 0}%</small>
        </div>)}
      </div>
    </div>
  );
}

function StatusPill({ state, children }: { state: "ready" | "partial" | "missing"; children: React.ReactNode }) {
  return <span className={"bfd-status bfd-status-" + state}><i/>{children}</span>;
}
function Metric({ label, value, note, icon: Icon, tone = "green", state }: {
  label: string; value: string; note: string; icon: LucideIcon; tone?: "green" | "gold" | "purple" | "red"; state?: string;
}) {
  return <article className={"bfd-metric bfd-tone-" + tone}>
    <div className="bfd-metric-top"><span>{label}</span><i><Icon size={18}/></i></div>
    <strong>{value}</strong>
    <p>{note}</p>
    {state && <small>{state}</small>}
  </article>;
}
function SectionTitle({ overline, title, note, action }: { overline: string; title: string; note?: string; action?: React.ReactNode }) {
  return <div className="bfd-section-title">
    <div><span>{overline}</span><h2>{title}</h2>{note && <p>{note}</p>}</div>
    {action}
  </div>;
}
function currencyShort(value: number) {
  if (Math.abs(value) >= 1000000) return "₦" + (value / 1000000).toFixed(1) + "m";
  if (Math.abs(value) >= 1000) return "₦" + (value / 1000).toFixed(0) + "k";
  return money(value);
}

export default function BoardFinancialDashboard() {
  const [period, setPeriod] = useState<PeriodKey>("ytd");
  const [data, setData] = useState<FinanceData>({
    orders: [], manualSales: [], affiliateSales: [], financeRows: [], accounts: [],
    production: [], purchases: [], orderItems: [], manualItems: [], affiliateItems: [],
    financeError: "",
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [role, setRole] = useState("");
  const [presenting, setPresenting] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!supabase) {
      setError("The finance dashboard cannot connect to the business database.");
      setLoading(false);
      return;
    }
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    setNotice("");
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        setError("Sign in through the admin workspace to view this financial dashboard.");
        return;
      }
      const { data: profile, error: profileError } = await supabase
        .from("admin_profiles").select("role,is_active").eq("user_id", authData.user.id).maybeSingle();
      if (profileError || !profile?.is_active || !["owner", "finance_officer", "analyst"].includes(profile.role)) {
        setError("Your assigned admin role does not have access to the board financial dashboard.");
        return;
      }
      setRole(profile.role);

      const [ordersResult, manualResult, affiliateResult, financeResult, accountsResult, productionResult, purchasesResult] = await Promise.all([
        supabase.from("orders").select("id,status,subtotal,discount_amount,created_at,completed_at").eq("status", "Completed").order("created_at", { ascending: true }).limit(10000),
        supabase.from("manual_sales").select("id,status,sale_date,total_amount").eq("status", "completed").order("sale_date", { ascending: true }).limit(10000),
        supabase.from("affiliate_program_sales").select("id,status,payment_status,sale_date").eq("status", "approved").eq("payment_status", "paid").order("sale_date", { ascending: true }).limit(10000),
        supabase.from("financial_transactions").select("id,transaction_type,category,amount,transaction_date,status").order("transaction_date", { ascending: true }).limit(10000),
        supabase.from("finance_accounts").select("id,name,opening_balance,account_type,is_active").eq("is_active", true).order("name").limit(1000),
        supabase.from("production_batches").select("id,status,production_cost,overhead_cost,production_date").eq("status", "completed").order("production_date").limit(10000),
        supabase.from("supplier_purchases").select("id,status,total_amount,purchase_date").order("purchase_date").limit(10000),
      ]);

      const criticalError = ordersResult.error || manualResult.error || affiliateResult.error;
      if (criticalError) {
        setError(criticalError.message || "The sales sources could not be loaded.");
        return;
      }

      const orders = (ordersResult.data || []) as OrderRow[];
      const manualSales = (manualResult.data || []) as ManualRow[];
      const affiliateSales = (affiliateResult.data || []) as AffiliateRow[];
      const [orderItemsResult, manualItemsResult, affiliateItemsResult] = await Promise.all([
        orders.length
          ? supabase.from("order_items").select("order_id,quantity,line_total").in("order_id", orders.map(item => item.id)).limit(20000)
          : Promise.resolve({ data: [], error: null }),
        manualSales.length
          ? supabase.from("manual_sale_items").select("sale_id,quantity,unit_price,line_total").in("sale_id", manualSales.map(item => item.id)).limit(20000)
          : Promise.resolve({ data: [], error: null }),
        affiliateSales.length
          ? supabase.from("affiliate_program_sale_items").select("sale_id,quantity,unit_selling_price").in("sale_id", affiliateSales.map(item => item.id)).limit(20000)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const warnings: string[] = [];
      if (financeResult.error || accountsResult.error) warnings.push("Finance ledger or account records could not be read. Cash and expense reporting is unavailable.");
      if (orderItemsResult.error || manualItemsResult.error || affiliateItemsResult.error) warnings.push("Some sales item details could not be read. The dashboard will show only the sources with complete totals.");
      if (productionResult.error || purchasesResult.error) warnings.push("Some procurement or production-cost records could not be checked.");
      setData({
        orders, manualSales, affiliateSales,
        financeRows: financeResult.error ? [] : (financeResult.data || []) as FinanceRow[],
        accounts: accountsResult.error ? [] : (accountsResult.data || []) as AccountRow[],
        production: productionResult.error ? [] : (productionResult.data || []) as ProductionRow[],
        purchases: purchasesResult.error ? [] : (purchasesResult.data || []) as PurchaseRow[],
        orderItems: orderItemsResult.error ? [] : (orderItemsResult.data || []) as OrderItem[],
        manualItems: manualItemsResult.error ? [] : (manualItemsResult.data || []) as ManualItem[],
        affiliateItems: affiliateItemsResult.error ? [] : (affiliateItemsResult.data || []) as AffiliateItem[],
        financeError: financeResult.error?.message || accountsResult.error?.message || "",
      });
      setNotice(warnings.join(" "));
      setUpdatedAt(new Date());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "An unexpected error occurred while preparing the dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const onFullscreen = () => setPresenting(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, []);

  const derived = useMemo(() => {
    const today = dayKey(new Date());
    const bounds = periodDetails(period, today);
    const buckets = makeBuckets(period, today);
    const orderItemTotals = new Map<string, number>();
    const manualItemTotals = new Map<string, number>();
    const affiliateItemTotals = new Map<string, number>();

    for (const item of data.orderItems) orderItemTotals.set(item.order_id, (orderItemTotals.get(item.order_id) || 0) + Number(item.quantity || 0));
    for (const item of data.manualItems) manualItemTotals.set(item.sale_id, (manualItemTotals.get(item.sale_id) || 0) + Number(item.quantity || 0));
    for (const item of data.affiliateItems) affiliateItemTotals.set(item.sale_id, (affiliateItemTotals.get(item.sale_id) || 0) + Number(item.quantity || 0));

    const websiteRecords: SaleRecord[] = data.orders.map(order => ({
      id: order.id,
      date: dayKey(order.completed_at || order.created_at),
      source: "website",
      label: "Website orders",
      value: Math.max(0, Number(order.subtotal || 0) - Number(order.discount_amount || 0)),
    }));
    const offlineRecords: SaleRecord[] = data.manualSales.map(sale => ({
      id: sale.id, date: dayKey(sale.sale_date), source: "offline",
      label: "Offline sales", value: Number(sale.total_amount || 0),
    }));
    const affiliateLineTotals = data.affiliateItems.reduce((map, item) => {
      map.set(item.sale_id, (map.get(item.sale_id) || 0) + Number(item.quantity || 0) * Number(item.unit_selling_price || 0));
      return map;
    }, new Map<string, number>());
    const affiliateRecords: SaleRecord[] = data.affiliateSales
      .filter(sale => affiliateLineTotals.has(sale.id))
      .map(sale => ({
        id: sale.id, date: dayKey(sale.sale_date), source: "affiliate",
        label: "Verified affiliate sales", value: affiliateLineTotals.get(sale.id) || 0,
      }));

    const allRecords = [...websiteRecords, ...offlineRecords, ...affiliateRecords];
    const selected = allRecords.filter(item => isBetween(item.date, bounds.start, bounds.end));
    const websiteValue = selected.filter(item => item.source === "website").reduce((sum, item) => sum + item.value, 0);
    const offlineValue = selected.filter(item => item.source === "offline").reduce((sum, item) => sum + item.value, 0);
    const affiliateValue = selected.filter(item => item.source === "affiliate").reduce((sum, item) => sum + item.value, 0);
    const totalSales = websiteValue + offlineValue + affiliateValue;

    const orderIdsInPeriod = new Set(selected.filter(item => item.source === "website").map(item => item.id));
    const manualIdsInPeriod = new Set(selected.filter(item => item.source === "offline").map(item => item.id));
    const affiliateIdsInPeriod = new Set(selected.filter(item => item.source === "affiliate").map(item => item.id));
    const units = data.orderItems.filter(item => orderIdsInPeriod.has(item.order_id)).reduce((sum, item) => sum + Number(item.quantity || 0), 0)
      + data.manualItems.filter(item => manualIdsInPeriod.has(item.sale_id)).reduce((sum, item) => sum + Number(item.quantity || 0), 0)
      + data.affiliateItems.filter(item => affiliateIdsInPeriod.has(item.sale_id)).reduce((sum, item) => sum + Number(item.quantity || 0), 0);

    const bucketIndex = new Map(buckets.map((bucket, index) => [bucket.key, index]));
    for (const record of selected) {
      const key = bucketFor(record.date, period);
      const index = bucketIndex.get(key);
      if (index === undefined) continue;
      if (record.source === "website") buckets[index].website += record.value;
      if (record.source === "offline") buckets[index].offline += record.value;
      if (record.source === "affiliate") buckets[index].affiliate += record.value;
    }

    const previousLength = Math.max(1, Math.round((new Date(bounds.end + "T00:00:00Z").getTime() - new Date(bounds.start + "T00:00:00Z").getTime()) / 86400000));
    const previousEnd = bounds.start;
    const previousStart = shiftDays(previousEnd, -previousLength);
    const previousRecords = allRecords.filter(item => isBetween(item.date, previousStart, previousEnd));
    const previousTotal = previousRecords.reduce((sum, item) => sum + item.value, 0);
    const hasPrevious = previousRecords.length > 0;
    const change = hasPrevious && previousTotal > 0 ? (totalSales - previousTotal) / previousTotal * 100 : null;

    const financeRows = data.financeRows;
    const postedRows = financeRows.filter(item => item.status === "posted");
    const postedIncome = postedRows.filter(item => item.transaction_type === "income").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const postedExpenses = postedRows.filter(item => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expenseByCategory = Array.from(postedRows.filter(item => item.transaction_type === "expense").reduce((map, row) => {
      map.set(row.category, (map.get(row.category) || 0) + Number(row.amount || 0));
      return map;
    }, new Map<string, number>()).entries()).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 6);

    const financeRowsInPeriod = postedRows.filter(item => isBetween(item.transaction_date, bounds.start, bounds.end));
    const periodIncome = financeRowsInPeriod.filter(item => item.transaction_type === "income").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const periodExpenses = financeRowsInPeriod.filter(item => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const dailyBuckets = buckets.map(item => ({ ...item, income: 0, expenses: 0 }));
    const dailyIndex = new Map(dailyBuckets.map((item, index) => [item.key, index]));
    for (const record of financeRowsInPeriod) {
      const key = bucketFor(record.transaction_date, period);
      const index = dailyIndex.get(key);
      if (index !== undefined) {
        if (record.transaction_type === "income") dailyBuckets[index].income += Number(record.amount || 0);
        if (record.transaction_type === "expense") dailyBuckets[index].expenses += Number(record.amount || 0);
      }
    }

    const allSalesCount = selected.length;
    const websiteCount = selected.filter(item => item.source === "website").length;
    const offlineCount = selected.filter(item => item.source === "offline").length;
    const affiliateCount = selected.filter(item => item.source === "affiliate").length;
    const totalPending = financeRows.filter(item => item.status === "pending").length;
    const oldestSale = allRecords.map(item => item.date).sort()[0] || null;

    return {
      bounds, buckets, selected, totalSales, websiteValue, offlineValue, affiliateValue,
      allSalesCount, websiteCount, offlineCount, affiliateCount, units, previousTotal, hasPrevious, change,
      postedRows, postedIncome, postedExpenses, periodIncome, periodExpenses,
      financeRowsInPeriod, dailyBuckets, expenseByCategory, totalPending, oldestSale,
      activeAccounts: data.accounts.length,
      allFinanceEntries: financeRows.length,
      postedEntryCount: postedRows.length,
      productionCount: data.production.length,
      purchaseCount: data.purchases.filter(item => !["draft", "cancelled", "void"].includes(item.status)).length,
      cashMovement: periodIncome - periodExpenses,
    };
  }, [data, period]);

  const periodName = period === "30d" ? "Last 30 days" : period === "90d" ? "Last 90 days" : period === "6m" ? "Last 6 months" : period === "ytd" ? "Year to date" : "Last 12 months";
  const totalSales = derived.totalSales;
  const periodOptions: { key: PeriodKey; label: string }[] = [
    { key: "30d", label: "30D" }, { key: "90d", label: "90D" },
    { key: "6m", label: "6M" }, { key: "ytd", label: "YTD" }, { key: "12m", label: "12M" },
  ];
  const cashReady = derived.activeAccounts > 0;
  const ledgerReady = derived.allFinanceEntries > 0;
  const costReady = derived.productionCount > 0 || derived.purchaseCount > 0;

  const startPresentation = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      setNotice("Full-screen presentation is not available in this browser. You can still use Print / Save PDF.");
    }
  };
  const printDashboard = () => window.print();

  return (
    <main className={"board-finance-dashboard min-h-screen px-4 pb-12 pt-5 sm:px-6 lg:px-9 lg:pt-7" + (presenting ? " is-presenting" : "")}>
      <div className="bfd-shell mx-auto max-w-[1500px]">
        <nav className="bfd-breadcrumb" aria-label="Breadcrumb">
          <Link href="/admin/sections/finance-insights">Finance &amp; Insights</Link><ChevronRight size={13}/><span>Board financial dashboard</span>
        </nav>

        <header className="bfd-hero">
          <div className="bfd-hero-orbit" aria-hidden="true"><i/><i/><i/></div>
          <div className="bfd-hero-copy">
            <span className="bfd-kicker"><i/> BOARD REPORTING · FINANCIAL OVERVIEW</span>
            <h1>Financial performance, <em>in focus.</em></h1>
            <p>A meeting-ready view of recorded sales, financial reporting coverage and the areas that still need reliable data.</p>
            <div className="bfd-meta">
              <span><CalendarDays size={14}/>{periodName}</span>
              <span><Activity size={14}/>NGN · Africa/Lagos</span>
              {updatedAt && <span>Updated {formatTime(updatedAt)}</span>}
              {role && <span>{role === "owner" ? "Founder view" : role.replaceAll("_", " ")}</span>}
            </div>
          </div>
          <div className="bfd-toolbar no-print">
            <button type="button" className="bfd-button bfd-button-light" onClick={startPresentation}><Expand size={15}/>{presenting ? "Exit presentation" : "Present full screen"}</button>
            <button type="button" className="bfd-button bfd-button-outline" onClick={printDashboard}><FileDown size={15}/>Print / Save PDF</button>
            <button type="button" className="bfd-button bfd-button-outline" onClick={() => void load(true)} disabled={refreshing || loading}><RefreshCw size={15} className={refreshing ? "animate-spin" : ""}/>{refreshing ? "Refreshing" : "Refresh"}</button>
          </div>
          <div className="bfd-periods no-print" role="group" aria-label="Reporting period">
            {periodOptions.map(option => <button type="button" key={option.key} onClick={() => setPeriod(option.key)} aria-pressed={period === option.key} className={period === option.key ? "is-active" : ""}>{option.label}</button>)}
          </div>
        </header>

        {error && <div className="bfd-alert bfd-alert-error" role="alert"><ShieldAlert size={17}/>{error}</div>}
        {notice && <div className="bfd-alert bfd-alert-note" role="status"><Info size={17}/>{notice}</div>}

        {loading ? <div className="bfd-loading" aria-label="Loading financial dashboard">{Array.from({ length: 4 }).map((_, i) => <div key={i}/>)}</div> : (
          <>
            <section className="bfd-board-notice">
              <span className="bfd-notice-icon"><Info size={18}/></span>
              <div><strong>Preliminary management view · not yet a complete financial statement pack</strong><p>This dashboard currently summarises verified sales records. Cash balances, operating expenses, profitability, budgets and the balance sheet will appear when the corresponding finance records are maintained and reconciled.</p></div>
              <StatusPill state={ledgerReady && cashReady && costReady ? "partial" : "missing"}>{ledgerReady && cashReady && costReady ? "In progress" : "Data incomplete"}</StatusPill>
            </section>

            <section className="bfd-section-intro">
              <div><span>01 · EXECUTIVE SCORECARD</span><h2>What the board should see first</h2><p>Headline figures for {periodName.toLowerCase()}, with the source and limitation made clear.</p></div>
              <div className="bfd-scope-tag">RECORDS-BASED · LIVE DATA</div>
            </section>

            <section className="bfd-kpis" aria-label="Financial scorecard">
              <Metric label="Tracked product sales" value={money(totalSales)} note="Completed product sales recorded across available channels; delivery fees excluded." icon={CircleDollarSign} tone="green" state={derived.allSalesCount ? "Sales activity found" : "No sales in this period"}/>
              <Metric label="Completed sales" value={integer(derived.allSalesCount)} note={integer(derived.websiteCount) + " website · " + integer(derived.offlineCount) + " offline · " + integer(derived.affiliateCount) + " verified affiliate"} icon={ShoppingBag} tone="purple" />
              <Metric label="Posted finance entries" value={ledgerReady ? integer(derived.postedEntryCount) : "Not recorded"} note={ledgerReady ? "Approved income and expense entries in the finance ledger." : "The financial transactions ledger is currently empty."} icon={Wallet} tone="gold" state={ledgerReady ? "Ledger activity found" : "Ledger setup required"}/>
              <Metric label="Cash / bank accounts" value={cashReady ? integer(derived.activeAccounts) : "Not set up"} note={cashReady ? "Active accounts configured in finance management." : "No active cash, bank or payment-provider account is configured."} icon={Banknote} tone="red" state={cashReady ? "Account records found" : "Balance unavailable"}/>
            </section>

            <section className="bfd-grid-main">
              <article className="bfd-panel bfd-trend-panel">
                <SectionTitle overline="SALES MOVEMENT" title="Tracked sales over time" note="Product sales values by completed transaction date. This is not a profit or cash-flow chart."/>
                <div className="bfd-legend">
                  <span><i className="bfd-dot-web"/>Website</span><span><i className="bfd-dot-offline"/>Offline</span><span><i className="bfd-dot-affiliate"/>Affiliate</span>
                </div>
                <SalesTrend buckets={derived.buckets}/>
                <div className="bfd-chart-summary">
                  <div><small>Website sales</small><strong>{money(derived.websiteValue)}</strong></div>
                  <div><small>Offline sales</small><strong>{money(derived.offlineValue)}</strong></div>
                  <div><small>Affiliate sales</small><strong>{money(derived.affiliateValue)}</strong></div>
                </div>
                <p className="bfd-footnote">Website sales use product subtotal less recorded discounts. Offline sales use completed manual-sale totals. Affiliate sales include only approved and paid submissions with item values.</p>
              </article>

              <article className="bfd-panel bfd-source-panel">
                <SectionTitle overline="SALES CONTRIBUTION" title="Where tracked sales come from" note="Share of recorded product sales in the selected period."/>
                <DonutChart website={derived.websiteValue} offline={derived.offlineValue} affiliate={derived.affiliateValue}/>
                <div className="bfd-source-insight">
                  {derived.totalSales > 0 ? <><strong>{Math.round(derived.websiteValue / derived.totalSales * 100)}%</strong><span>of tracked product sales came through website orders in this period.</span></> : <><strong>—</strong><span>No sales have been recorded in the selected period.</span></>}
                </div>
              </article>
            </section>

            <section className="bfd-grid-secondary">
              <article className="bfd-panel bfd-ledger-panel">
                <SectionTitle overline="INCOME & EXPENDITURE" title="Finance ledger activity" note="Only financial entries approved and marked as posted are included here."/>
                {ledgerReady ? <>
                  <div className="bfd-ledger-metrics">
                    <div><span>Posted income</span><strong>{money(derived.periodIncome)}</strong></div>
                    <div><span>Posted expenses</span><strong>{money(derived.periodExpenses)}</strong></div>
                    <div><span>Net ledger movement</span><strong>{money(derived.cashMovement)}</strong></div>
                  </div>
                  {derived.expenseByCategory.length ? <div className="bfd-category-list">{derived.expenseByCategory.map((item, index) => {
                    const colors = ["#3f936a", "#8b78c2", "#d0a958", "#76a9c4", "#bd857d", "#7e9c83"];
                    const max = Math.max(1, ...derived.expenseByCategory.map(row => row.value));
                    return <div key={item.label}><div><span>{item.label}</span><b>{money(item.value)}</b></div><i><span style={{ width: (item.value / max * 100) + "%", background: colors[index] }}/></i></div>;
                  })}</div> : <div className="bfd-empty">No posted expense categories are available for this report.</div>}
                </> : <div className="bfd-data-missing"><span className="bfd-missing-icon"><Wallet size={22}/></span><strong>Finance transactions have not been recorded yet</strong><p>Until approved income and expense entries are posted, this page cannot present a reliable expenditure trend or operating result.</p><Link href="/admin/finance">Open financial management <ChevronRight size={14}/></Link></div>}
              </article>

              <article className="bfd-panel bfd-position-panel">
                <SectionTitle overline="FINANCIAL POSITION" title="Cash, profit & planning" note="These measures are important for board oversight, but are not yet supported by complete records."/>
                <div className="bfd-readiness-list">
                  <div><span className="bfd-readiness-icon"><Banknote size={16}/></span><div><strong>Cash and bank position</strong><small>{cashReady ? "Account records exist; balances still require reconciliation." : "Unavailable · no active finance accounts are configured."}</small></div><StatusPill state={cashReady ? "partial" : "missing"}>{cashReady ? "Review" : "Missing"}</StatusPill></div>
                  <div><span className="bfd-readiness-icon"><TrendingUp size={16}/></span><div><strong>Gross profit and margins</strong><small>{costReady ? "Production and procurement cost records exist; full unit costing still needs review." : "Unavailable · no completed production-cost or received-purchase records found."}</small></div><StatusPill state={costReady ? "partial" : "missing"}>{costReady ? "Partial" : "Missing"}</StatusPill></div>
                  <div><span className="bfd-readiness-icon"><Activity size={16}/></span><div><strong>Budget versus actual</strong><small>No approved budget baseline is available for meaningful variance reporting.</small></div><StatusPill state="missing">Missing</StatusPill></div>
                  <div><span className="bfd-readiness-icon"><Package size={16}/></span><div><strong>Balance sheet and working capital</strong><small>Assets, liabilities, supplier balances and customer receivables are not yet assembled in a complete ledger.</small></div><StatusPill state="missing">Missing</StatusPill></div>
                </div>
              </article>
            </section>

            <section className="bfd-board-actions">
              <div className="bfd-actions-heading"><span>02 · BOARD ATTENTION</span><h2>What needs to happen before full financial reporting</h2><p>These are reporting foundations, not assumed financial results.</p></div>
              <div className="bfd-action-cards">
                <Link href="/admin/finance" className="bfd-action-card"><i><Wallet size={18}/></i><div><strong>1. Configure finance accounts</strong><p>Add each business cash, bank and payment-provider account with a verified opening balance.</p><span>Open financial management <ChevronRight size={13}/></span></div></Link>
                <Link href="/admin/finance" className="bfd-action-card"><i><CircleDollarSign size={18}/></i><div><strong>2. Record and approve every expense and income</strong><p>Use the ledger consistently so cash movement and spending reports become meaningful.</p><span>Review finance records <ChevronRight size={13}/></span></div></Link>
                <Link href="/admin/production" className="bfd-action-card"><i><Package size={18}/></i><div><strong>3. Complete product and batch costing</strong><p>Capture ingredients, processing, packaging, labels and applicable overhead before reporting gross margin.</p><span>Open production records <ChevronRight size={13}/></span></div></Link>
                <Link href="/admin/procurement" className="bfd-action-card"><i><ShoppingBag size={18}/></i><div><strong>4. Capture supplier purchases and balances</strong><p>Keep purchases, amounts paid and outstanding supplier obligations traceable.</p><span>Open procurement <ChevronRight size={13}/></span></div></Link>
              </div>
            </section>

            <footer className="bfd-report-footer">
              <div><CheckCircle2 size={15}/><span>Prepared from eCuisinefoods administrative records · NGN</span></div>
              <p>Management dashboard, not audited or statutory financial statements. Do not treat unavailable measures as nil. Sales activity is not the same as cash received or net profit.</p>
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
