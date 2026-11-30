"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  Activity, ChevronRight, CircleDollarSign,
  LogOut, Megaphone, Package, ShieldCheck, ShoppingBag, Users, Wallet, Receipt,
} from "lucide-react";

type AdminProfile = {
  user_id: string;
  email: string;
  display_name: string | null;
  role: string;
  is_active: boolean;
};
type Order = {
  id: string;
  order_number: number;
  customer_name: string;
  total: number;
  status: string;
  created_at: string;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value || 0);

export default function AdminPage() {
  const [email, setEmail] = useState("ecuisinefoods@gmail.com");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState({ revenue: 0, orders: 0, products: 0, income: 0, expenses: 0, newOrders: 0, lowStock: 0, pendingFinance: 0 });
  const [period, setPeriod] = useState<"today" | "7d" | "30d" | "all">("30d");
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data: admin, error: profileError } = await supabase
      .from("admin_profiles")
      .select("user_id,email,display_name,role,is_active")
      .eq("user_id", userId)
      .maybeSingle();

    if (profileError || !admin || !admin.is_active) {
      await supabase.auth.signOut();
      setProfile(null);
      setError("This account does not have active eCuisine admin access.");
      setLoading(false);
      return;
    }
    setProfile(admin as AdminProfile);
    if (admin.role === "affiliate_manager") {
      setOrders([]);
      setStats({ revenue: 0, orders: 0, products: 0, income: 0, expenses: 0, newOrders: 0, lowStock: 0, pendingFinance: 0 });
      setLoading(false);
      return;
    }

    const orderRoles = ["owner", "store_manager", "order_officer", "finance_officer", "analyst"];
    const financeRoles = ["owner", "finance_officer", "analyst"];
    const inventoryRoles = ["owner", "store_manager", "analyst"];
    const canViewOrders = orderRoles.includes(admin.role);
    const canViewFinance = financeRoles.includes(admin.role);
    const canViewInventory = inventoryRoles.includes(admin.role);
    const since = period === "all" ? null : new Date();
    if (since) {
      if (period === "today") since.setHours(0, 0, 0, 0);
      if (period === "7d") { since.setDate(since.getDate() - 6); since.setHours(0, 0, 0, 0); }
      if (period === "30d") { since.setDate(since.getDate() - 29); since.setHours(0, 0, 0, 0); }
    }
    const orderSince = since?.toISOString() ?? null;
    const financeSince = since
      ? [since.getFullYear(), String(since.getMonth() + 1).padStart(2, "0"), String(since.getDate()).padStart(2, "0")].join("-")
      : null;

    const productPromise = supabase.from("products").select("id", { count: "exact", head: true });
    const orderPromise = canViewOrders ? (async () => {
      let recentQuery = supabase.from("orders").select("id,order_number,customer_name,total,status,created_at").order("created_at", { ascending: false }).limit(4);
      let countQuery = supabase.from("orders").select("id", { count: "exact", head: true });
      let completedQuery = supabase.from("orders").select("total").eq("status", "Completed");
      if (orderSince) {
        recentQuery = recentQuery.gte("created_at", orderSince);
        countQuery = countQuery.gte("created_at", orderSince);
        completedQuery = completedQuery.gte("updated_at", orderSince);
      }
      const [recent, count, completed, newCount] = await Promise.all([
        recentQuery,
        countQuery,
        completedQuery,
        supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "New"),
      ]);
      return {
        orders: (recent.data ?? []) as Order[],
        count: count.count ?? 0,
        fulfilledValue: (completed.data ?? []).reduce((sum, order) => sum + Number(order.total), 0),
        newOrders: newCount.count ?? 0,
      };
    })() : Promise.resolve({ orders: [] as Order[], count: 0, fulfilledValue: 0, newOrders: 0 });
    const financePromise = canViewFinance ? (async () => {
      let financeQuery = supabase.from("financial_transactions").select("transaction_type,amount").eq("status", "posted").limit(5000);
      if (financeSince) {
        financeQuery = financeQuery.gte("transaction_date", financeSince);
        const today = new Date();
        const todayDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
        financeQuery = financeQuery.lte("transaction_date", todayDate);
      }
      const [posted, pending] = await Promise.all([
        financeQuery,
        admin.role === "owner"
          ? supabase.from("financial_transactions").select("id", { count: "exact", head: true }).eq("status", "pending")
          : Promise.resolve({ count: 0, error: null }),
      ]);
      const rows = posted.data ?? [];
      return {
        income: rows.filter(row => row.transaction_type === "income").reduce((sum, row) => sum + Number(row.amount), 0),
        expenses: rows.filter(row => row.transaction_type === "expense").reduce((sum, row) => sum + Number(row.amount), 0),
        pending: pending.count ?? 0,
      };
    })() : Promise.resolve({ income: 0, expenses: 0, pending: 0 });
    const inventoryPromise = canViewInventory
      ? supabase.from("product_variants").select("id", { count: "exact", head: true }).lte("stock_quantity", 5)
      : Promise.resolve({ count: 0, error: null });

    const [products, orderSummary, financeSummary, inventory] = await Promise.all([
      productPromise, orderPromise, financePromise, inventoryPromise,
    ]);
    setOrders(orderSummary.orders);
    setStats({
      revenue: orderSummary.fulfilledValue,
      orders: orderSummary.count,
      products: products.count ?? 0,
      income: financeSummary.income,
      expenses: financeSummary.expenses,
      newOrders: orderSummary.newOrders,
      lowStock: inventory.count ?? 0,
      pendingFinance: financeSummary.pending,
    });
    setLoading(false);
  }, [period]);

  useEffect(() => {
    let mounted = true;
    const start = async () => {
      if (!supabase) { setError("The storefront database connection is not configured."); setLoading(false); return; }
      const { data } = await supabase.auth.getSession();
      if (mounted && data.session?.user) await loadDashboard(data.session.user.id);
      else if (mounted) setLoading(false);
    };
    void start();
    const { data: listener } = supabase?.auth.onAuthStateChange((_event, session) => {
      if (session?.user) void loadDashboard(session.user.id);
      else setProfile(null);
    }) ?? { data: { subscription: { unsubscribe: () => undefined } } };
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, [loadDashboard]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setWorking(true);
    setError("");
    if (mode === "signup") {
      if (email.trim().toLowerCase() !== "ecuisinefoods@gmail.com") {
        setError("The first owner account must use ecuisinefoods@gmail.com.");
        setWorking(false);
        return;
      }
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { emailRedirectTo: "https://ecuisinefoods.onrender.com/admin" },
      });
      if (signUpError) setError(signUpError.message);
      else setNotice("Check ecuisinefoods@gmail.com and confirm the verification email. The owner role is assigned automatically only after email verification.");
    } else {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) setError(signInError.message);
      else if (data.user) await loadDashboard(data.user.id);
    }
    setWorking(false);
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setProfile(null);
    setOrders([]);
    setPassword("");
  };

  if (loading && !profile) return <main className="admin-glass-shell grid min-h-screen place-items-center bg-[#f4f6f1] text-sm font-semibold text-[#42694b]">Loading secure workspace…</main>;

  if (!profile) {
    return (
      <main className="admin-glass-shell flex min-h-screen items-center justify-center bg-[#f4f6f1] px-4 py-10">
        <section className="w-full max-w-md rounded-[2rem] border border-[#e4e9df] bg-white p-7 shadow-xl shadow-[#1b3825]/5 sm:p-9">
          <div className="mb-8 flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#1d4b34] text-xl font-black text-white">e</div>
            <div><p className="text-lg font-extrabold tracking-tight text-[#1b3b2a]">eCuisine Foods</p><p className="text-xs text-[#7b887c]">Business control centre</p></div>
          </div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#8b9a85]">Secure administrator access</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#193b2a]">{mode === "signup" ? "Set up your owner access." : "Welcome back."}</h1>
          <p className="mt-2 text-sm leading-6 text-[#738071]">{mode === "signup" ? "Create the first owner login. Your role activates only after the email address is verified." : "Sign in with your approved admin account to manage the eCuisine business."}</p>
          <form onSubmit={signIn} className="mt-7 space-y-4">
            <label className="block text-xs font-bold text-[#405443]">Admin email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} readOnly={false} className="mt-2 w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcfa] px-4 py-3 text-sm outline-none focus:border-[#4c805b] read-only:text-[#758574]" /></label>
            <label className="block text-xs font-bold text-[#405443]">Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcfa] px-4 py-3 text-sm outline-none focus:border-[#4c805b]" /></label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-xs leading-5 text-red-700">{error}</p>}{notice && <p role="status" className="rounded-xl bg-[#edf5e9] px-4 py-3 text-xs leading-5 text-[#3d6947]">{notice}</p>}
            <button type="submit" disabled={working} className="w-full rounded-xl bg-[#1d4b34] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#143a28] disabled:opacity-60">{working ? "Please wait..." : mode === "signup" ? "Create owner account" : "Sign in to dashboard"}</button>
          </form>
          <div className="mt-6 flex items-start gap-2 rounded-xl bg-[#f1f5ee] p-3 text-[11px] leading-5 text-[#687968]"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#3d704b]"/> Access is granted by the secure admin role stored in the database. A normal customer account cannot enter this dashboard.</div>
          <button type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setNotice(""); setEmail("ecuisinefoods@gmail.com"); }} className="mt-5 block text-xs font-bold text-[#42694b] hover:underline">{mode === "signin" ? "First time? Set up the owner account" : "Already set up? Sign in"}</button><Link href="/" className="mt-4 inline-flex text-xs font-semibold text-[#42694b] hover:underline">← Back to storefront</Link>
        </section>
      </main>
    );
  }

  const canViewOrders = ["owner", "store_manager", "order_officer", "finance_officer", "analyst"].includes(profile.role);
  const canViewFinance = ["owner", "finance_officer", "analyst"].includes(profile.role);
  const canViewInventory = ["owner", "store_manager", "analyst"].includes(profile.role);
  const periodLabel = period === "today" ? "Today" : period === "7d" ? "Last 7 days" : period === "30d" ? "Last 30 days" : "All time";
  const cards = [
    ...(canViewOrders ? [
      { label: "Orders received", value: String(stats.orders), note: periodLabel + " · customer orders", icon: ShoppingBag, tone: "blue" },
      { label: "Fulfilled order value", value: money(stats.revenue), note: "Orders marked Completed · " + periodLabel.toLowerCase(), icon: CircleDollarSign, tone: "green" },
    ] : []),
    ...(canViewFinance ? [
      { label: "Posted income", value: money(stats.income), note: "Approved ledger income · " + periodLabel.toLowerCase(), icon: Wallet, tone: "purple" },
      { label: "Posted expenses", value: money(stats.expenses), note: "Approved ledger expenses · " + periodLabel.toLowerCase(), icon: Receipt, tone: "gold" },
    ] : [
      { label: "Products in catalogue", value: String(stats.products), note: "Current product records", icon: Package, tone: "gold" },
      ...(canViewInventory ? [{ label: "Low-stock pack sizes", value: String(stats.lowStock), note: "At or below the current 5-unit review point", icon: Package, tone: "purple" }] : []),
    ]),
  ].slice(0, 4);

  const workspaceCards = [
    { label: "Sales & fulfilment", description: "Orders, offline sales, delivery, pickup and checkout.", href: "/admin/orders", icon: ShoppingBag, roles: ["owner", "store_manager", "order_officer", "finance_officer", "analyst"] },
    { label: "Products & supply", description: "Product catalogue, pack sizes, inventory and production.", href: profile.role === "analyst" ? "/admin/inventory" : "/admin/products", icon: Package, roles: ["owner", "store_manager", "analyst"] },
    { label: "Growth & brand", description: "Campaigns, storefront presentation and the affiliate programme.", href: profile.role === "store_manager" ? "/admin/storefront" : "/admin/promotions", icon: Megaphone, roles: ["owner", "store_manager", "marketing_manager"] },
    { label: "Finance & insights", description: "Financial records, performance reporting and business controls.", href: "/admin/finance", icon: Wallet, roles: ["owner", "finance_officer", "analyst"] },
    { label: "People & system", description: "Staff activity, permissions and business support tools.", href: "/admin/activities", icon: Users, roles: ["owner", "store_manager", "finance_officer", "marketing_manager", "order_officer", "analyst", "affiliate_manager"] },
  ];
  const availableWorkspaces = workspaceCards.filter(item => item.roles.includes(profile.role));
  const attentionItems = [
    ...(canViewOrders && stats.newOrders > 0 ? [{ label: "New customer orders", note: "Orders waiting for their first status update.", count: stats.newOrders, href: "/admin/orders", icon: ShoppingBag }] : []),
    ...(canViewInventory && stats.lowStock > 0 ? [{ label: "Low-stock pack sizes", note: "Review stock and record replenishment where needed.", count: stats.lowStock, href: "/admin/inventory", icon: Package }] : []),
    ...(profile.role === "owner" && stats.pendingFinance > 0 ? [{ label: "Finance entries awaiting approval", note: "Review pending entries before they are posted.", count: stats.pendingFinance, href: "/admin/finance", icon: Wallet }] : []),
  ];

  if (profile?.role === "affiliate_manager") {
    return (
      <main className="admin-glass-shell grid min-h-screen place-items-center px-4 py-12 text-[#25392b]">
        <section className="w-full max-w-xl rounded-3xl border border-white bg-white p-8 text-center shadow-xl">
          <Users size={34} className="mx-auto text-[#477554]"/>
          <h1 className="mt-4 text-2xl font-black">Affiliate team workspace</h1>
          <p className="mt-3 text-sm leading-6 text-[#758276]">Your access is limited to affiliate team performance, follow-ups, training and monthly reporting.</p>
          <Link href="/admin/affiliate-manager" className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#0b6849] px-5 py-3 text-sm font-bold text-white">Open manager dashboard</Link>
          <button onClick={signOut} className="mt-4 block w-full text-xs font-semibold text-[#718174]">Sign out</button>
        </section>
      </main>
    );
  }

  const firstName = profile.display_name?.trim().split(/\s+/)[0] || "there";



  return (
    <main className="admin-glass-shell admin-dashboard-root admin-dashboard-page min-h-screen text-[#25392b]">
      <section>
        <header className="admin-topbar-premium sticky top-0 z-10 flex items-center justify-between border-b px-5 py-4 backdrop-blur sm:px-8">
          <div>
            <p className="admin-topbar-kicker text-[10px] font-bold uppercase tracking-[.18em]">eCuisine Foods · business workspace</p>
            <h1 className="admin-topbar-title mt-1 text-lg font-bold">{profile.role === "owner" ? "Founder workspace" : "Department workspace"}</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="admin-role-pill hidden rounded-full px-3 py-2 text-[10px] font-bold capitalize sm:inline-flex">{profile.role === "owner" ? "CEO / Owner" : profile.role.replaceAll("_", " ")}</span>
            <button onClick={signOut} className="admin-signout inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold"><LogOut size={15}/> Sign out</button>
          </div>
        </header>

        <div className="admin-dashboard-content mx-auto max-w-[1440px] px-5 py-6 sm:px-8 sm:py-9">
          <section className="admin-dashboard-hero mb-5 overflow-hidden rounded-[20px] px-4 py-4 sm:mb-7 sm:rounded-[26px] sm:px-8 sm:py-8">
            <div className="relative z-[1] flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-2xl">
                <span className="admin-dashboard-hero-eyebrow hidden sm:inline-flex"><span/> BUSINESS OVERVIEW</span>
                <h2 className="mt-0 text-xl font-bold leading-tight tracking-tight text-white sm:mt-4 sm:text-4xl">Welcome back, {firstName}.</h2>
                <p className="mt-1 max-w-xl text-xs leading-5 text-[#e2eee3] sm:mt-3 sm:text-sm sm:leading-6">Your key figures and most-used business tools, together in one clear workspace.</p>
              </div>
              <span className="admin-dashboard-hero-access">{profile.role === "owner" ? "Owner access" : profile.role.replaceAll("_", " ") + " access"}</span>
            </div>
            <div className="admin-dashboard-hero-foot hidden sm:flex">
              <span><Activity size={13}/> Connected workspace</span>
              <span className="admin-dashboard-hero-foot-divider"/>
              <span>{profile.role === "owner" ? "Owner access" : profile.role.replaceAll("_", " ") + " access"}</span>
            </div>
          </section>

          <section aria-labelledby="dashboard-metrics-title">
            <div className="admin-dashboard-section-heading">
              <div><p className="admin-dashboard-section-eyebrow">AT A GLANCE</p><h2 id="dashboard-metrics-title">Business snapshot</h2><p>Verified business records for {periodLabel.toLowerCase()}.</p></div>
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#d4d9de] bg-white px-3 py-2 text-xs font-semibold text-[#363b40]">
                <span className="sr-only">Reporting period</span>
                <Activity size={13}/>
                <select value={period} onChange={event => setPeriod(event.target.value as "today" | "7d" | "30d" | "all")} className="min-h-[36px] bg-transparent text-xs font-semibold outline-none">
                  <option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All time</option>
                </select>
              </label>
            </div>
            <div className="admin-dashboard-metrics grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {cards.map(card => <article key={card.label} className={"admin-dashboard-metric admin-dashboard-metric--"+card.tone}>
                <div className="flex items-start justify-between gap-3"><div><p className="admin-dashboard-metric-label">{card.label}</p><p className="admin-dashboard-metric-value">{card.value}</p><p className="admin-dashboard-metric-note">{card.note}</p></div><span className="admin-dashboard-metric-icon"><card.icon size={19}/></span></div>
              </article>)}
            </div>
          </section>

          <section className="mt-8" aria-labelledby="dashboard-attention-title">
            <div className="admin-dashboard-section-heading">
              <div><p className="admin-dashboard-section-eyebrow">ACTION QUEUE</p><h2 id="dashboard-attention-title">Needs your attention</h2><p>Priorities based on your role and the records you can access.</p></div>
              {attentionItems.length > 0 && <span className="admin-dashboard-tool-count">{attentionItems.reduce((sum, item) => sum + item.count, 0)} items to review</span>}
            </div>
            {attentionItems.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {attentionItems.map(item => <Link key={item.href} href={item.href} className="admin-dashboard-tool rounded-2xl border border-[#d8dce1] bg-white p-4 shadow-sm hover:border-[#aeb5bd]">
                  <span className="admin-dashboard-tool-icon"><item.icon size={18}/></span>
                  <span className="min-w-0 flex-1"><strong>{item.label} <span className="ml-1 tabular-nums">({item.count})</span></strong><small>{item.note}</small></span>
                  <span className="admin-dashboard-tool-go"><ChevronRight size={15}/></span>
                </Link>)}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#d8dce1] bg-white p-5">
                <p className="text-sm font-semibold text-[#30363b]">No outstanding priorities found.</p>
                <p className="mt-1 text-xs text-[#7c858d]">New orders, stock levels and approval items will appear here when they need action.</p>
              </div>
            )}
          </section>

          {canViewOrders && <section className="mt-6" aria-labelledby="recent-orders-title">
            <div className="admin-dashboard-section-heading">
              <div><p className="admin-dashboard-section-eyebrow">LATEST ACTIVITY</p><h2 id="recent-orders-title">Recent orders</h2><p>The latest customer orders recorded in your store.</p></div>
              <Link href="/admin/orders" className="admin-dashboard-view-all">View all orders <ChevronRight size={15}/></Link>
            </div>
            <section className="admin-dashboard-orders overflow-hidden rounded-2xl border">
              {orders.length ? <div className="divide-y divide-[#edf1e9]">{orders.map(order => <div key={order.id} className="admin-dashboard-order-row flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3"><span className="admin-dashboard-order-icon"><ShoppingBag size={16}/></span><div className="min-w-0"><p className="truncate text-xs font-bold text-[#304936]">#{order.order_number} · {order.customer_name}</p><p className="mt-1 text-[10px] text-[#929d90]">{new Date(order.created_at).toLocaleString("en-NG")}</p></div></div>
                <div className="ml-auto text-right"><p className="text-xs font-bold text-[#304936]">{money(Number(order.total))}</p><span className="mt-1 inline-flex rounded-full bg-[#f1f5ee] px-2.5 py-1 text-[9px] font-bold text-[#5e795f]">{order.status}</span></div>
              </div>)}</div> : <div className="px-5 py-12 text-center"><ShoppingBag className="mx-auto text-[#b5c1b1]" size={28}/><p className="mt-3 text-xs font-semibold text-[#687968]">No orders yet</p><p className="mt-1 text-[10px] text-[#9aa497]">New customer orders will appear here.</p></div>}
            </section>
          </section>}

          <section className="mt-8" aria-labelledby="dashboard-workspaces-title">
            <div className="admin-dashboard-section-heading">
              <div><p className="admin-dashboard-section-eyebrow">WORKSPACE DIRECTORY</p><h2 id="dashboard-workspaces-title">Business workspaces</h2><p>Open a department to continue its work.</p></div>
              <span className="admin-dashboard-tool-count">{availableWorkspaces.length} available workspaces</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {availableWorkspaces.map(item => <Link key={item.href} href={item.href} className="admin-dashboard-tool rounded-2xl border border-[#d8dce1] bg-white p-4 shadow-sm hover:border-[#aeb5bd]">
                <span className="admin-dashboard-tool-icon"><item.icon size={18}/></span>
                <span className="min-w-0 flex-1"><strong>{item.label}</strong><small>{item.description}</small></span>
                <span className="admin-dashboard-tool-go"><ChevronRight size={15}/></span>
              </Link>)}
            </div>
          </section>



          <p className="admin-dashboard-footnote mt-7 flex items-start gap-2 text-[10px] leading-5"><ShieldCheck size={13} className="mt-0.5 shrink-0"/> Fulfilled order value reflects orders marked Completed; it is not a payment-received figure. Finance totals include posted ledger entries only and use the selected transaction-date range.</p>
        </div>
      </section>
    </main>
  );
}
