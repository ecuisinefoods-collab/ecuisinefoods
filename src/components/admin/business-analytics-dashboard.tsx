"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Activity, BarChart3, CalendarDays, CheckCircle2, ChevronRight,
  CircleDollarSign, Clock3, Package, RefreshCw, ShoppingBag,
  Sparkles, Store, TrendingUp, Wallet, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SiteTrafficAnalytics } from "@/components/admin/site-traffic-analytics";

type RangeKey = "30d" | "90d" | "6m" | "12m";
type Order = { id: string; total: number; status: string; created_at: string; completed_at: string | null };
type ManualSale = { id: string; total_amount: number; status: string; sale_date: string; sales_channel: string };
type AffiliateSale = { id: string; sale_date: string; status: string; payment_status: string };
type Transaction = { id: string; transaction_type: string; category: string; amount: number; transaction_date: string };
type Product = { id: string; name: string };
type Variant = { id: string; pack_size: string };
type OrderItem = { order_id: string; product_id: string | null; variant_id: string | null; product_name: string; pack_size: string; quantity: number; line_total: number };
type ManualItem = { sale_id: string; product_id: string; variant_id: string; quantity: number; unit_price: number; line_total: number | null };
type AffiliateItem = { sale_id: string; product_id: string; variant_id: string | null; quantity: number; unit_selling_price: number };

type ProductPerformance = { key: string; name: string; packSize: string; quantity: number; value: number };
type SourcePerformance = { key: string; label: string; count: number; value: number; color: string };
type TrendPoint = { key: string; label: string; website: number; offline: number; affiliate: number; income: number; expenses: number };
type Bucket = { key: string; label: string; start: string; end: string };

type AnalyticsData = {
  orders: Order[];
  manualSales: ManualSale[];
  affiliateSales: AffiliateSale[];
  transactions: Transaction[];
  products: Product[];
  variants: Variant[];
  orderItems: OrderItem[];
  manualItems: ManualItem[];
  affiliateItems: AffiliateItem[];
};

const NGN = (value: number) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 0,
}).format(value || 0);
const integer = (value: number) => new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(value || 0);
const compactMoney = (value: number) => new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 }).format(value || 0);
const LAGOS = "Africa/Lagos";

function dateKey(value: string | Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: LAGOS, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(value));
}
function addDays(key: string, amount: number) {
  const [year, month, day] = key.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + amount));
  return [next.getUTCFullYear(), String(next.getUTCMonth() + 1).padStart(2, "0"), String(next.getUTCDate()).padStart(2, "0")].join("-");
}
function addMonths(key: string, amount: number) {
  const [year, month] = key.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1 + amount, 1));
  return [next.getUTCFullYear(), String(next.getUTCMonth() + 1).padStart(2, "0")].join("-");
}
function mondayOf(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return addDays(key, -((date.getUTCDay() + 6) % 7));
}
function dateLabel(key: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("en-NG", { ...options, timeZone: LAGOS }).format(new Date(key + "T12:00:00+01:00"));
}
function bucketsFor(range: RangeKey, today = dateKey(new Date())): Bucket[] {
  if (range === "30d") {
    return Array.from({ length: 30 }, (_, index) => {
      const key = addDays(today, index - 29);
      return { key, label: dateLabel(key), start: key, end: addDays(key, 1) };
    });
  }
  if (range === "90d") {
    const currentMonday = mondayOf(today);
    return Array.from({ length: 13 }, (_, index) => {
      const key = addDays(currentMonday, (index - 12) * 7);
      return { key, label: dateLabel(key), start: key, end: addDays(key, 7) };
    });
  }
  const count = range === "6m" ? 6 : 12;
  const currentMonth = today.slice(0, 7);
  return Array.from({ length: count }, (_, index) => {
    const key = addMonths(currentMonth, index - count + 1);
    const start = key + "-01";
    return { key, label: dateLabel(start, { month: "short" }), start, end: addMonths(key, 1) + "-01" };
  });
}
function bucketKeyFor(value: string | Date, range: RangeKey) {
  const key = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : dateKey(value);
  if (range === "30d") return key;
  if (range === "90d") return mondayOf(key);
  return key.slice(0, 7);
}
function isInRange(value: string | Date, start: string, end: string) {
  const key = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : dateKey(value);
  return key >= start && key < end;
}
function currencyShort(value: number) {
  if (!value) return "₦0";
  return "₦" + compactMoney(value);
}
function smoothPath(points: { x: number; y: number }[]) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const before = points[index - 2] || previous;
    const after = points[index + 1] || point;
    const cp1x = previous.x + (point.x - before.x) / 6;
    const cp1y = previous.y + (point.y - before.y) / 6;
    const cp2x = point.x - (after.x - previous.x) / 6;
    const cp2y = point.y - (after.y - previous.y) / 6;
    return path + ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${point.x} ${point.y}`;
  }, "");
}

function AreaTrendChart({
  data, series, id, valueLabel = "value",
}: {
  data: TrendPoint[];
  series: { key: "website" | "offline" | "affiliate" | "income" | "expenses"; label: string; color: string; gradient: string }[];
  id: string;
  valueLabel?: string;
}) {
  const width = 920, height = 300, left = 62, right = 16, top = 18, bottom = 42;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const maximum = Math.max(1, ...data.flatMap(point => series.map(item => point[item.key])));
  const scaleMaximum = maximum * 1.18;
  const pointFor = (value: number, index: number) => ({
    x: data.length < 2 ? left + plotWidth / 2 : left + index / (data.length - 1) * plotWidth,
    y: top + plotHeight - value / scaleMaximum * plotHeight,
  });
  const hasValues = data.some(point => series.some(item => point[item.key] > 0));
  const xLabels = data.length <= 7 ? data.map((_, index) => index) : [0, Math.round((data.length - 1) / 3), Math.round((data.length - 1) * 2 / 3), data.length - 1];

  return (
    <div className="biz-chart-frame">
      {!hasValues ? (
        <div className="biz-chart-empty"><Activity size={24}/><strong>No recorded activity in this period</strong><span>As new records are added, the trend will build here.</span></div>
      ) : (
        <svg className="biz-trend-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${valueLabel} trend chart`}>
          <defs>
            {series.map(item => <linearGradient key={item.key} id={`${id}-${item.gradient}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={item.color} stopOpacity=".28"/><stop offset="100%" stopColor={item.color} stopOpacity="0"/></linearGradient>)}
          </defs>
          {[0, .25, .5, .75, 1].map((fraction, index) => {
            const y = top + fraction * plotHeight;
            return <g key={index}><line x1={left} x2={width - right} y1={y} y2={y} stroke="rgba(221,232,224,.11)" strokeDasharray="4 7"/><text x={left - 11} y={y + 4} textAnchor="end" className="biz-chart-axis">{currencyShort(scaleMaximum * (1 - fraction))}</text></g>;
          })}
          {series.map(item => {
            const points = data.map((point, index) => pointFor(point[item.key], index));
            const line = smoothPath(points), first = points[0], last = points[points.length - 1];
            const area = line + ` L ${last.x} ${top + plotHeight} L ${first.x} ${top + plotHeight} Z`;
            return <g key={item.key}>
              <path d={area} fill={`url(#${id}-${item.gradient})`}/>
              <path d={line} fill="none" stroke={item.color} strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
              {points.map((point, index) => {
                const show = data.length <= 13 || index % 3 === 0 || index === points.length - 1;
                return show ? <circle key={data[index].key} cx={point.x} cy={point.y} r="4" fill="#0b1717" stroke={item.color} strokeWidth="2.4" vectorEffect="non-scaling-stroke"><title>{data[index].label} · {item.label}: {NGN(data[index][item.key])}</title></circle> : null;
              })}
            </g>;
          })}
          {xLabels.map(index => <text key={data[index].key} x={pointFor(0, index).x} y={height - 12} textAnchor={index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"} className="biz-chart-axis">{data[index].label}</text>)}
        </svg>
      )}
    </div>
  );
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => ({ x: values.length < 2 ? 50 : index / (values.length - 1) * 100, y: 27 - value / max * 22 }));
  return <svg viewBox="0 0 100 30" className="biz-sparkline" aria-hidden="true"><path d={smoothPath(points)} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function Donut({ segments, total, centerLabel }: { segments: { label: string; value: number; color: string }[]; total: number; centerLabel: string }) {
  let offset = 0;
  const gradient = segments.filter(item => item.value > 0).map(item => {
    const start = offset;
    offset += item.value / Math.max(total, 1) * 100;
    return `${item.color} ${start}% ${offset}%`;
  }).join(", ");
  return <div className="biz-donut" style={{ background: total > 0 ? `conic-gradient(${gradient})` : "conic-gradient(#33413d 0 100%)" }}><div className="biz-donut-core"><strong>{integer(total)}</strong><span>{centerLabel}</span></div></div>;
}

function MetricCard({ label, value, note, icon: Icon, color, values }: {
  label: string; value: string; note: string; icon: LucideIcon; color: string; values: number[];
}) {
  return <article className="biz-metric-card">
    <div className="flex items-start justify-between gap-3">
      <div><p className="biz-metric-label">{label}</p><p className="biz-metric-value">{value}</p><p className="biz-metric-note">{note}</p></div>
      <span className="biz-metric-icon" style={{ color, background: color + "1a", borderColor: color + "38" }}><Icon size={19}/></span>
    </div>
    <Sparkline values={values} color={color}/>
  </article>;
}
function PanelHeading({ eyebrow, title, note, right }: { eyebrow?: string; title: string; note?: string; right?: ReactNode }) {
  return <div className="biz-panel-heading"><div className="min-w-0">{eyebrow && <p className="biz-panel-eyebrow">{eyebrow}</p>}<h2>{title}</h2>{note && <p>{note}</p>}</div>{right}</div>;
}
function EmptyRows({ text }: { text: string }) {
  return <div className="biz-empty-row">{text}</div>;
}

export default function BusinessAnalyticsDashboard() {
  const [range, setRange] = useState<RangeKey>("6m");
  const [data, setData] = useState<AnalyticsData>({
    orders: [], manualSales: [], affiliateSales: [], transactions: [],
    products: [], variants: [], orderItems: [], manualItems: [], affiliateItems: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async (quiet = false) => {
    if (!supabase) {
      setError("The analytics database connection is unavailable.");
      setLoading(false);
      return;
    }
    if (quiet) setRefreshing(true); else setLoading(true);
    setError(""); setWarning("");
    try {
      const { data: sessionData, error: authError } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (authError || !user) {
        setError("Sign in through the admin dashboard to view business analytics.");
        return;
      }
      const { data: profile, error: profileError } = await supabase.from("admin_profiles").select("role,is_active").eq("user_id", user.id).maybeSingle();
      if (profileError || !profile?.is_active || !["owner", "finance_officer", "analyst", "store_manager"].includes(profile.role)) {
        setError("Your admin role does not have access to business analytics.");
        return;
      }

      const today = dateKey(new Date());
      const buckets = bucketsFor(range, today);
      const start = buckets[0]?.start || today;
      const tomorrow = addDays(today, 1);
      const lastBucketEnd = buckets[buckets.length - 1]?.end || tomorrow;
      const end = lastBucketEnd < tomorrow ? lastBucketEnd : tomorrow;
      const from = new Date(start + "T00:00:00+01:00").toISOString();
      const to = new Date(end + "T00:00:00+01:00").toISOString();

      const [ordersResult, manualResult, affiliateResult, transactionsResult, productsResult, variantsResult] = await Promise.all([
        supabase.from("orders").select("id,total,status,created_at,completed_at")
          .or(`and(created_at.gte.${from},created_at.lt.${to}),and(completed_at.gte.${from},completed_at.lt.${to})`)
          .order("created_at", { ascending: true }).limit(10000),
        supabase.from("manual_sales").select("id,total_amount,status,sale_date,sales_channel")
          .gte("sale_date", start).lt("sale_date", end)
          .order("sale_date", { ascending: true }).limit(10000),
        supabase.from("affiliate_program_sales").select("id,sale_date,status,payment_status")
          .eq("status", "approved").eq("payment_status", "paid")
          .gte("sale_date", start).lt("sale_date", end)
          .order("sale_date", { ascending: true }).limit(10000),
        supabase.from("financial_transactions").select("id,transaction_type,category,amount,transaction_date")
          .eq("status", "posted").gte("transaction_date", start).lt("transaction_date", end)
          .order("transaction_date", { ascending: true }).limit(10000),
        supabase.from("products").select("id,name").order("name", { ascending: true }).limit(1000),
        supabase.from("product_variants").select("id,pack_size").limit(2000),
      ]);
      if (ordersResult.error || manualResult.error || transactionsResult.error) {
        setError(ordersResult.error?.message || manualResult.error?.message || transactionsResult.error?.message || "Could not load the main analytics records.");
        return;
      }

      const orderRows = (ordersResult.data || []) as Order[];
      const manualRows = (manualResult.data || []) as ManualSale[];
      const affiliateRows = (affiliateResult.data || []) as AffiliateSale[];
      const completedOrders = orderRows.filter(item => item.status === "Completed");
      const productSales = manualRows.filter(item => item.status === "completed");

      const [orderItemsResult, manualItemsResult, affiliateItemsResult] = await Promise.all([
        completedOrders.length
          ? supabase.from("order_items").select("order_id,product_id,variant_id,product_name,pack_size,quantity,line_total").in("order_id", completedOrders.map(item => item.id)).limit(20000)
          : Promise.resolve({ data: [], error: null }),
        productSales.length
          ? supabase.from("manual_sale_items").select("sale_id,product_id,variant_id,quantity,unit_price,line_total").in("sale_id", productSales.map(item => item.id)).limit(20000)
          : Promise.resolve({ data: [], error: null }),
        affiliateRows.length
          ? supabase.from("affiliate_program_sale_items").select("sale_id,product_id,variant_id,quantity,unit_selling_price").in("sale_id", affiliateRows.map(item => item.id)).limit(20000)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const warnings: string[] = [];
      if (affiliateResult.error) warnings.push("Verified affiliate sales are temporarily unavailable, so they are not included in the current totals.");
      if (productsResult.error || variantsResult.error || orderItemsResult.error || manualItemsResult.error || affiliateItemsResult.error) {
        warnings.push("Some product-level records could not be loaded. Sales totals remain available, but product rankings may be incomplete.");
      }
      setWarning(warnings.join(" "));
      setData({
        orders: orderRows,
        manualSales: manualRows,
        affiliateSales: affiliateResult.error ? [] : affiliateRows,
        transactions: (transactionsResult.data || []) as Transaction[],
        products: productsResult.error ? [] : (productsResult.data || []) as Product[],
        variants: variantsResult.error ? [] : (variantsResult.data || []) as Variant[],
        orderItems: orderItemsResult.error ? [] : (orderItemsResult.data || []) as OrderItem[],
        manualItems: manualItemsResult.error ? [] : (manualItemsResult.data || []) as ManualItem[],
        affiliateItems: affiliateItemsResult.error ? [] : (affiliateItemsResult.data || []) as AffiliateItem[],
      });
      setUpdatedAt(new Date());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong while loading analytics.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => { void load(); }, [load]);

  const derived = useMemo(() => {
    const today = dateKey(new Date());
    const buckets = bucketsFor(range, today);
    const start = buckets[0]?.start || today;
    const lastBucketEnd = buckets[buckets.length - 1]?.end || addDays(today, 1);
    const todayEnd = addDays(today, 1);
    const end = lastBucketEnd < todayEnd ? lastBucketEnd : todayEnd;

    const ordersInRange = data.orders.filter(item => isInRange(item.created_at, start, end));
    const completedOrders = data.orders.filter(item => item.status === "Completed" && isInRange(item.completed_at || item.created_at, start, end));
    const manualInRange = data.manualSales.filter(item => isInRange(item.sale_date, start, end));
    const affiliateInRange = data.affiliateSales.filter(item => isInRange(item.sale_date, start, end));
    const transactionsInRange = data.transactions.filter(item => isInRange(item.transaction_date, start, end));
    const completedManual = manualInRange.filter(item => item.status === "completed" || item.status === "partially_returned");
    const websiteSales = completedOrders.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const offlineSales = completedManual.reduce((sum, item) => sum + Number(item.total_amount || 0), 0);

    const productMap = new Map(data.products.map(item => [item.id, item.name]));
    const variantMap = new Map(data.variants.map(item => [item.id, item.pack_size]));
    const orderDateMap = new Map(data.orders.filter(item => item.status === "Completed").map(item => [item.id, dateKey(item.completed_at || item.created_at)]));
    const manualDateMap = new Map(data.manualSales.filter(item => item.status === "completed").map(item => [item.id, item.sale_date]));
    const affiliateDateMap = new Map(data.affiliateSales.map(item => [item.id, item.sale_date]));
    const products = new Map<string, ProductPerformance>();

    const addProduct = (id: string | null, variantId: string | null, fallbackName: string, packSize: string, quantity: number, value: number) => {
      const name = (id && productMap.get(id)) || fallbackName || "Unlabelled product";
      const pack = packSize || (variantId && variantMap.get(variantId)) || "Pack size not recorded";
      const key = (id || name).toLowerCase() + "|" + pack.toLowerCase();
      const existing = products.get(key) || { key, name, packSize: pack, quantity: 0, value: 0 };
      existing.quantity += Number(quantity || 0);
      existing.value += Number(value || 0);
      products.set(key, existing);
    };

    for (const item of data.orderItems) {
      const date = orderDateMap.get(item.order_id);
      if (!date || !isInRange(date, start, end)) continue;
      addProduct(item.product_id, item.variant_id, item.product_name, item.pack_size, item.quantity, item.line_total);
    }
    for (const item of data.manualItems) {
      const date = manualDateMap.get(item.sale_id);
      if (!date || !isInRange(date, start, end)) continue;
      addProduct(item.product_id, item.variant_id, "", "", item.quantity, item.line_total ?? item.quantity * item.unit_price);
    }
    for (const item of data.affiliateItems) {
      const date = affiliateDateMap.get(item.sale_id);
      if (!date || !isInRange(date, start, end)) continue;
      addProduct(item.product_id, item.variant_id, "", "", item.quantity, item.quantity * item.unit_selling_price);
    }
    const productPerformance = Array.from(products.values()).sort((a, b) => b.value - a.value || b.quantity - a.quantity).slice(0, 6);

    const affiliateSalesValue = data.affiliateItems.reduce((sum, item) => {
      const saleDate = affiliateDateMap.get(item.sale_id);
      return saleDate && isInRange(saleDate, start, end) ? sum + Number(item.quantity) * Number(item.unit_selling_price) : sum;
    }, 0);
    const salesTotal = websiteSales + offlineSales + affiliateSalesValue;
    const salesCount = completedOrders.length + completedManual.length + affiliateInRange.length;
    const offlineChannelColors = ["#a78bfa", "#d49aee", "#82b7ed", "#df9c83", "#c4ad79", "#81c8aa", "#b0a1d9", "#d0a2a2"];
    const offlineChannelMap = completedManual.reduce((map, sale) => {
      const rawChannel = sale.sales_channel?.trim() || "other";
      const key = rawChannel.toLowerCase();
      const existing = map.get(key) || { label: key.split("_").map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(" "), count: 0, value: 0 };
      existing.count += 1;
      existing.value += Number(sale.total_amount || 0);
      map.set(key, existing);
      return map;
    }, new Map<string, { label: string; count: number; value: number }>());
    const offlineChannelSources: SourcePerformance[] = Array.from(offlineChannelMap.entries())
      .map(([key, item], index) => ({
        key: "offline-" + key,
        label: item.label,
        count: item.count,
        value: item.value,
        color: offlineChannelColors[index % offlineChannelColors.length],
      }))
      .sort((a, b) => b.value - a.value);

    const sources: SourcePerformance[] = [
      { key: "website", label: "Website orders", count: completedOrders.length, value: websiteSales, color: "#6fd6a4" },
      ...offlineChannelSources,
      { key: "affiliate", label: "Verified affiliate sales", count: affiliateInRange.length, value: affiliateSalesValue, color: "#e8bd68" },
    ].filter(item => item.value > 0 || item.count > 0);

    const txIncome = transactionsInRange.filter(item => item.transaction_type === "income").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const txExpenses = transactionsInRange.filter(item => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expenseRows = Array.from(transactionsInRange.filter(item => item.transaction_type === "expense").reduce((map, item) => {
      map.set(item.category, (map.get(item.category) || 0) + Number(item.amount || 0));
      return map;
    }, new Map<string, number>()).entries()).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 6);

    const statuses = ["New", "Confirmed", "Processing", "Ready for pickup", "Out for delivery", "Completed", "Cancelled"]
      .map(label => ({ label, count: ordersInRange.filter(item => item.status === label).length }))
      .filter(item => item.count > 0);
    const activeOrderCount = data.orders.filter(item => !["Completed", "Cancelled"].includes(item.status)).length;

    const trend: TrendPoint[] = buckets.map(bucket => ({ key: bucket.key, label: bucket.label, website: 0, offline: 0, affiliate: 0, income: 0, expenses: 0 }));
    const trendIndex = new Map(trend.map((item, index) => [item.key, index]));
    const addTrend = (value: string | Date, key: "website" | "offline" | "affiliate" | "income" | "expenses", amount: number) => {
      const index = trendIndex.get(bucketKeyFor(value, range));
      if (index !== undefined) trend[index][key] += Number(amount || 0);
    };
    for (const item of completedOrders) addTrend(item.completed_at || item.created_at, "website", Number(item.total));
    for (const item of completedManual) addTrend(item.sale_date, "offline", Number(item.total_amount));
    for (const item of affiliateInRange) {
      const amount = data.affiliateItems.filter(line => line.sale_id === item.id).reduce((sum, line) => sum + Number(line.quantity) * Number(line.unit_selling_price), 0);
      addTrend(item.sale_date, "affiliate", amount);
    }
    for (const item of transactionsInRange) addTrend(item.transaction_date, item.transaction_type === "income" ? "income" : "expenses", Number(item.amount));

    const allSalesDates = [
      ...completedOrders.map(item => dateKey(item.completed_at || item.created_at)),
      ...completedManual.map(item => item.sale_date),
      ...affiliateInRange.map(item => item.sale_date),
    ];
    const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekdays = weekdayNames.map((label, index) => ({ label, count: 0, index }));
    for (const key of allSalesDates) {
      const [year, month, day] = key.split("-").map(Number);
      const dayIndex = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
      weekdays[dayIndex].count += 1;
    }

    const dailySales = trend.map(point => point.website + point.offline + point.affiliate);
    const bestSource = [...sources].sort((a, b) => b.value - a.value)[0];
    const topProduct = productPerformance[0];
    const topExpense = expenseRows[0];
    const busiestDay = [...weekdays].sort((a, b) => b.count - a.count)[0];
    const cashMovement = txIncome - txExpenses;

    return {
      buckets, trend, salesTotal, salesCount, websiteSales, offlineSales, affiliateSalesValue,
      completedOrders, completedManual, affiliateInRange, sources, statuses, activeOrderCount,
      productPerformance, txIncome, txExpenses, cashMovement, expenseRows, weekdays,
      bestSource, topProduct, topExpense, busiestDay, dailySales,
      averageSale: salesCount ? salesTotal / salesCount : 0,
      orderCount: ordersInRange.length,
      productTotal: productPerformance.reduce((sum, item) => sum + item.quantity, 0),
    };
  }, [data, range]);

  const maxProductValue = Math.max(1, ...derived.productPerformance.map(item => item.value));
  const maxExpense = Math.max(1, ...derived.expenseRows.map(item => item.value));
  const maxWeekday = Math.max(1, ...derived.weekdays.map(item => item.count));
  const donutTotal = derived.sources.reduce((sum, item) => sum + item.value, 0);
  const rangeLabel = range === "30d" ? "Last 30 days" : range === "90d" ? "Last 90 days" : range === "6m" ? "Last 6 months" : "Last 12 months";
  const rangeOptions: { key: RangeKey; label: string }[] = [
    { key: "30d", label: "30D" }, { key: "90d", label: "90D" }, { key: "6m", label: "6M" }, { key: "12m", label: "12M" },
  ];

  const insightItems = [
    derived.bestSource ? { icon: Store, label: "Leading sales source", headline: derived.bestSource.label, note: `${NGN(derived.bestSource.value)} recorded in ${rangeLabel.toLowerCase()}.`, color: "#6fd6a4" } : null,
    derived.topProduct ? { icon: Package, label: "Top product by value", headline: derived.topProduct.name, note: `${integer(derived.topProduct.quantity)} units · ${NGN(derived.topProduct.value)} in tracked item sales.`, color: "#e8bd68" } : null,
    derived.activeOrderCount > 0 ? { icon: Clock3, label: "Orders in progress", headline: `${integer(derived.activeOrderCount)} need fulfilment`, note: "Orders that have not yet been completed or cancelled.", color: "#a78bfa" } : null,
    derived.topExpense ? { icon: Wallet, label: "Largest expense category", headline: derived.topExpense.label, note: `${NGN(derived.topExpense.value)} in posted expenses.`, color: "#f08e87" } : null,
  ].filter(Boolean) as { icon: LucideIcon; label: string; headline: string; note: string; color: string }[];

  return (
    <main className="biz-analytics-page min-h-screen px-4 pb-14 pt-6 text-white sm:px-6 lg:px-9 lg:pt-8">
      <div className="mx-auto max-w-[1600px]">
        <header className="biz-analytics-hero">
          <div className="biz-hero-glow biz-hero-glow-one"/><div className="biz-hero-glow biz-hero-glow-two"/>
          <div className="biz-hero-content">
            <div className="min-w-0">
              <div className="biz-hero-kicker"><span className="biz-live-dot"/> BUSINESS INTELLIGENCE <span className="biz-kicker-divider"/> ECUISINEFOODS</div>
              <h1>Analytics <span>&</span> reports</h1>
              <p>A clearer view of sales performance, product demand, cash movement and customer activity.</p>
              <div className="biz-hero-meta">
                <span><CalendarDays size={13}/>{rangeLabel}</span>
                <span><Activity size={13}/>Figures from recorded business activity</span>
                {updatedAt && <span>Updated {updatedAt.toLocaleTimeString("en-NG", { timeZone: LAGOS, hour: "2-digit", minute: "2-digit" })} WAT</span>}
              </div>
            </div>
            <div className="biz-hero-actions">
              <Link href="/admin/exports" className="biz-export-button"><BarChart3 size={15}/> Export records</Link>
              <button type="button" onClick={() => void load(true)} disabled={refreshing || loading} className="biz-refresh-button"><RefreshCw size={15} className={refreshing ? "animate-spin" : ""}/>{refreshing ? "Refreshing" : "Refresh data"}</button>
            </div>
          </div>
          <div className="biz-range-control" role="group" aria-label="Analytics date range">
            {rangeOptions.map(option => <button key={option.key} type="button" onClick={() => setRange(option.key)} className={range === option.key ? "is-active" : ""} aria-pressed={range === option.key}>{option.label}</button>)}
          </div>
          <div className="biz-hero-orbital" aria-hidden="true"><span/><span/><span/><i/></div>
        </header>

        {error && <div role="alert" className="biz-alert-error">{error}</div>}
        {warning && <div role="status" className="biz-alert-warning">{warning}</div>}

        {loading ? (
          <div className="biz-loading-grid" aria-label="Loading analytics">
            {Array.from({ length: 4 }).map((_, index) => <div key={index} className="biz-loading-card"/>)}
            <div className="biz-loading-wide"/>
          </div>
        ) : (
          <>
            <section className="biz-kpi-grid" aria-label="Business performance indicators">
              <MetricCard label="Recorded sales" value={NGN(derived.salesTotal)} note="Completed website, offline and verified affiliate sales" icon={CircleDollarSign} color="#72d9a6" values={derived.dailySales}/>
              <MetricCard label="Completed transactions" value={integer(derived.salesCount)} note={`${integer(derived.completedOrders.length)} web · ${integer(derived.completedManual.length)} offline · ${integer(derived.affiliateInRange.length)} affiliate`} icon={ShoppingBag} color="#b79cf7" values={derived.trend.map(item => item.website + item.offline + item.affiliate)}/>
              <MetricCard label="Average sale value" value={NGN(derived.averageSale)} note="Recorded sales divided by completed transactions" icon={TrendingUp} color="#e8bd68" values={derived.dailySales}/>
              <MetricCard label="Posted cash movement" value={NGN(derived.cashMovement)} note="Posted income less posted expenses · not profit" icon={Wallet} color={derived.cashMovement >= 0 ? "#80c5eb" : "#f08e87"} values={derived.trend.map(item => item.income - item.expenses)}/>
            </section>

            <section className="biz-insights-strip" aria-label="Business insights">
              <div className="biz-insight-intro"><span className="biz-insight-spark"><Sparkles size={16}/></span><div><strong>Performance signals</strong><small>Quick observations from the selected period</small></div></div>
              {insightItems.length ? insightItems.slice(0, 3).map(item => <article key={item.label} className="biz-insight-item"><span className="biz-insight-dot" style={{ background: item.color }}/><div><small>{item.label}</small><strong>{item.headline}</strong><p>{item.note}</p></div></article>) : <div className="biz-insight-empty">New business activity will appear here as records are added.</div>}
            </section>

            <section className="biz-main-grid">
              <article className="biz-panel biz-panel-trend">
                <PanelHeading eyebrow="COMMERCIAL PERFORMANCE" title="Sales performance" note="Track completed sales across the website, offline records and verified affiliate transactions." right={<span className="biz-period-chip">{rangeLabel}</span>}/>
                <div className="biz-chart-legend">
                  {[{ label: "Website orders", color: "#6fd6a4" }, { label: "Offline channels", color: "#a78bfa" }, { label: "Affiliate sales", color: "#e8bd68" }].map(item => <span key={item.label}><i style={{ background: item.color }}/>{item.label}</span>)}
                </div>
                <AreaTrendChart data={derived.trend} id="sales-trend" valueLabel="Sales value" series={[
                  { key: "website", label: "Website orders", color: "#6fd6a4", gradient: "web" },
                  { key: "offline", label: "Offline sales", color: "#a78bfa", gradient: "offline" },
                  { key: "affiliate", label: "Affiliate sales", color: "#e8bd68", gradient: "affiliate" },
                ]}/>
                <div className="biz-trend-footer">
                  <div><small>Total recorded sales</small><strong>{NGN(derived.salesTotal)}</strong></div>
                  <div><small>Website contribution</small><strong>{derived.salesTotal ? Math.round(derived.websiteSales / derived.salesTotal * 100) : 0}%</strong></div>
                  <div><small>Orders requiring fulfilment</small><strong>{integer(derived.activeOrderCount)}</strong></div>
                </div>
              </article>

              <article className="biz-panel biz-panel-source">
                <PanelHeading eyebrow="SALES COMPOSITION" title="Where sales come from" note="Website orders, individual offline channels and verified affiliate sales."/>
                <div className="biz-source-content">
                  <Donut segments={derived.sources.map(item => ({ label: item.label, value: item.value, color: item.color }))} total={donutTotal} centerLabel="SALES VALUE"/>
                  <div className="biz-source-legend">
                    {derived.sources.length ? derived.sources.map(item => <div key={item.key} className="biz-source-row"><span className="biz-source-marker" style={{ background: item.color }}/><div className="min-w-0 flex-1"><strong>{item.label}</strong><small>{integer(item.count)} transactions</small></div><div className="text-right"><b>{NGN(item.value)}</b><small>{donutTotal ? Math.round(item.value / donutTotal * 100) : 0}%</small></div></div>) : <EmptyRows text="No completed sales have been recorded in this period."/>}
                  </div>
                </div>
              </article>
            </section>

            <section className="biz-secondary-grid">
              <article className="biz-panel">
                <PanelHeading eyebrow="PRODUCT DEMAND" title="Best-performing products" note="Ranked by tracked item value, with units sold alongside." right={<span className="biz-mini-count">{integer(derived.productTotal)} units</span>}/>
                {derived.productPerformance.length ? <div className="biz-ranking-list">
                  {derived.productPerformance.map((item, index) => <div className="biz-ranking-row" key={item.key}>
                    <span className={index === 0 ? "biz-rank-number is-first" : "biz-rank-number"}>{String(index + 1).padStart(2, "0")}</span>
                    <div className="min-w-0 flex-1">
                      <div className="biz-ranking-top"><strong>{item.name}</strong><b>{NGN(item.value)}</b></div>
                      <div className="biz-ranking-sub"><span>{item.packSize}</span><span>{integer(item.quantity)} units</span></div>
                      <div className="biz-progress-track"><span style={{ width: `${item.value / maxProductValue * 100}%`, background: index === 0 ? "linear-gradient(90deg,#62c994,#acdcae)" : "linear-gradient(90deg,#8171cb,#c3a6fa)" }}/></div>
                    </div>
                  </div>)}
                </div> : <EmptyRows text="Product-level sales will appear when completed orders contain item records."/>}
                <p className="biz-panel-footnote">Product rankings use item lines from completed website and offline sales, plus approved, paid affiliate sales. They exclude delivery fees.</p>
              </article>

              <article className="biz-panel">
                <PanelHeading eyebrow="ORDER OPERATIONS" title="Order fulfilment pipeline" note="How website orders are progressing in the selected period." right={<span className="biz-mini-count">{integer(derived.orderCount)} orders</span>}/>
                {derived.statuses.length ? <>
                  <div className="biz-status-stack" role="img" aria-label="Order status distribution">
                    {derived.statuses.map((item, index) => {
                      const colors = ["#e8bd68", "#89c8df", "#9d9af0", "#c6a2ed", "#79b8d6", "#6fd6a4", "#e7837e"];
                      return <span key={item.label} title={`${item.label}: ${item.count} orders`} style={{ width: `${item.count / Math.max(1, derived.orderCount) * 100}%`, background: colors[index] }}/>;
                    })}
                  </div>
                  <div className="biz-status-list">{derived.statuses.map((item, index) => {
                    const colors = ["#e8bd68", "#89c8df", "#9d9af0", "#c6a2ed", "#79b8d6", "#6fd6a4", "#e7837e"];
                    return <div key={item.label} className="biz-status-row"><span><i style={{ background: colors[index] }}/>{item.label}</span><b>{item.count}</b><small>{Math.round(item.count / Math.max(1, derived.orderCount) * 100)}%</small></div>;
                  })}</div>
                </> : <EmptyRows text="No website orders in this period."/>}
                <div className="biz-pipeline-footer"><span><i className="biz-pipeline-live"/> {integer(derived.activeOrderCount)} in progress now</span><Link href="/admin/orders">Open orders <ChevronRight size={14}/></Link></div>
              </article>

              <article className="biz-panel">
                <PanelHeading eyebrow="FINANCIAL ACTIVITY" title="Cash movement" note="Posted income and expenses shown separately from sales records."/>
                <div className="biz-chart-legend"><span><i style={{ background: "#80c5eb" }}/>Income</span><span><i style={{ background: "#f08e87" }}/>Expenses</span></div>
                <AreaTrendChart data={derived.trend} id="cash-trend" valueLabel="Posted cash movement" series={[
                  { key: "income", label: "Posted income", color: "#80c5eb", gradient: "income" },
                  { key: "expenses", label: "Posted expenses", color: "#f08e87", gradient: "expenses" },
                ]}/>
                <div className="biz-cash-summary">
                  <div><small>Posted income</small><strong>{NGN(derived.txIncome)}</strong></div>
                  <div><small>Posted expenses</small><strong>{NGN(derived.txExpenses)}</strong></div>
                  <div><small>Net cash movement</small><strong className={derived.cashMovement < 0 ? "is-negative" : ""}>{NGN(derived.cashMovement)}</strong></div>
                </div>
              </article>

              <article className="biz-panel">
                <PanelHeading eyebrow="COST VISIBILITY" title="Expense categories" note="Largest posted expense categories in the chosen period."/>
                {derived.expenseRows.length ? <div className="biz-expense-list">{derived.expenseRows.map((item, index) => {
                  const colors = ["#f08e87", "#e8bd68", "#a78bfa", "#80c5eb", "#77c99c", "#c49c85"];
                  return <div className="biz-expense-row" key={item.label}><div><span>{item.label}</span><b>{NGN(item.value)}</b></div><div className="biz-progress-track"><span style={{ width: `${item.value / maxExpense * 100}%`, background: colors[index] }}/></div></div>;
                })}</div> : <EmptyRows text="No posted expense records in this period."/>}
                <p className="biz-panel-footnote">Only finance transactions with a posted status are included.</p>
              </article>
            </section>

            <section className="biz-bottom-grid">
              <article className="biz-panel">
                <PanelHeading eyebrow="SALES RHYTHM" title="Sales activity by weekday" note="Completed transactions grouped by the day they were recorded."/>
                <div className="biz-weekday-chart">{derived.weekdays.map(item => <div className="biz-weekday-column" key={item.label}><strong>{item.count || ""}</strong><div className="biz-weekday-track"><span style={{ height: `${item.count / maxWeekday * 100}%` }}/></div><small>{item.label}</small></div>)}</div>
                {derived.busiestDay?.count ? <p className="biz-panel-footnote">Most active day in this period: <strong>{derived.busiestDay.label}</strong> with {integer(derived.busiestDay.count)} completed transactions.</p> : <EmptyRows text="Weekday patterns will appear as sales are recorded."/>}
              </article>
              <article className="biz-panel biz-action-panel">
                <PanelHeading eyebrow="NEXT STEPS" title="Explore your business records" note="Move from the overall picture into the operational detail."/>
                <Link href="/admin/orders" className="biz-action-link"><span className="biz-action-icon"><ShoppingBag size={17}/></span><span><strong>Customer orders</strong><small>Review order volume and fulfilment status</small></span><ChevronRight size={16}/></Link>
                <Link href="/admin/manual-sales" className="biz-action-link"><span className="biz-action-icon"><Store size={17}/></span><span><strong>Offline sales</strong><small>Review sales from your physical and direct channels</small></span><ChevronRight size={16}/></Link>
                <Link href="/admin/affiliate-sales" className="biz-action-link"><span className="biz-action-icon"><CheckCircle2 size={17}/></span><span><strong>Affiliate sales verification</strong><small>Review submitted sales before they enter verified totals</small></span><ChevronRight size={16}/></Link>
                <Link href="/admin/finance" className="biz-action-link"><span className="biz-action-icon"><Wallet size={17}/></span><span><strong>Financial management</strong><small>Inspect posted income and expense transactions</small></span><ChevronRight size={16}/></Link>
              </article>
            </section>

            <section className="biz-traffic-wrap">
              <div className="biz-traffic-heading"><div><p>ONLINE AUDIENCE</p><h2>Website audience analytics</h2><span>Understand visits, visitor activity and the pages attracting attention.</span></div><span className="biz-traffic-tag"><Activity size={13}/> Storefront tracking</span></div>
              <SiteTrafficAnalytics/>
            </section>

            <footer className="biz-data-footnote">
              <span><CheckCircle2 size={14}/> Data source: eCuisinefoods admin database</span>
              <span>Sales totals include completed website sales, completed or partially returned offline sales, and approved, paid affiliate sales. Posted cash movement is a separate finance measure and is not a profit calculation.</span>
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
