"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  Activity, BarChart3, ChevronRight, CircleDollarSign, ClipboardList,
  LogOut, Megaphone, Package, Settings, ShieldCheck, ShoppingBag, Store, Truck, Users, Wallet,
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
  const [stats, setStats] = useState({ revenue: 0, orders: 0, products: 0, income: 0, expenses: 0 });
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
      setStats({ revenue: 0, orders: 0, products: 0, income: 0, expenses: 0 });
      setLoading(false);
      return;
    }

    const [orderResult, orderCountResult, completedResult, productResult, financeResult] = await Promise.all([
      supabase.from("orders").select("id,order_number,customer_name,total,status,created_at").order("created_at", { ascending: false }).limit(8),
      supabase.from("orders").select("id", { count: "exact", head: true }),
      supabase.from("orders").select("total").eq("status", "Completed"),
      supabase.from("products").select("id", { count: "exact", head: true }),
      supabase.from("financial_transactions").select("transaction_type,amount"),
    ]);

    const orderRows = (orderResult.data ?? []) as Order[];
    const financialRows = financeResult.data ?? [];
    const income = financialRows.filter((row) => row.transaction_type === "income").reduce((sum, row) => sum + Number(row.amount), 0);
    const expenses = financialRows.filter((row) => row.transaction_type === "expense").reduce((sum, row) => sum + Number(row.amount), 0);
    setOrders(orderRows);
    setStats({
      revenue: (completedResult.data ?? []).reduce((sum, order) => sum + Number(order.total), 0),
      orders: orderCountResult.count ?? 0,
      products: productResult.count ?? 0,
      income,
      expenses,
    });
    setLoading(false);
  }, []);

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

  const cards = [
    { label: "Completed website sales", value: money(stats.revenue), note: "Completed customer orders", icon: CircleDollarSign, tone: "green" },
    { label: "All customer orders", value: String(stats.orders), note: "Orders recorded in the store", icon: ShoppingBag, tone: "blue" },
    { label: "Products in catalogue", value: String(stats.products), note: "Current product records", icon: Package, tone: "gold" },
    { label: "Recorded net finance", value: money(stats.income - stats.expenses), note: "Recorded income less recorded expenses", icon: Wallet, tone: "purple" },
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

  const quickLinks = [
    { label: "Customer orders", description: "Review and process customer orders.", href: "/admin/orders", icon: ShoppingBag, roles: ["owner","store_manager","order_officer","finance_officer","analyst"] },
    { label: "Products & inventory", description: "Maintain product details, pack sizes and available stock.", href: "/admin/products", icon: Package, roles: ["owner","store_manager"] },
    { label: "Stockist directory", description: "Add stockists and maintain their contact and location details.", href: "/admin/stockists", icon: Store, roles: ["owner","store_manager"] },
    { label: "Promotions & banners", description: "Manage active campaigns and storefront promotions.", href: "/admin/promotions", icon: Megaphone, roles: ["owner","marketing_manager"] },
    { label: "Finance & accounts", description: "Review recorded income, expenses and transactions.", href: "/admin/finance", icon: Wallet, roles: ["owner","finance_officer","analyst"] },
    { label: "Delivery & pickup", description: "Manage delivery coverage and pickup locations.", href: "/admin/delivery", icon: Truck, roles: ["owner","store_manager"] },
    { label: "Reports & analytics", description: "Review business activity and performance trends.", href: "/admin/analytics", icon: BarChart3, roles: ["owner","store_manager","finance_officer","analyst"] },
  ].filter(item => item.roles.includes(profile.role));

  const affiliateLinks = [
    { label: "Applications & approvals", description: "Review new applicants and activate approved members.", href: "/admin/affiliates", icon: Users },
    { label: "Team & account controls", description: "Manage affiliate follow-ups, restrictions and account history.", href: "/admin/affiliate-manager#affiliate-account-controls", icon: ShieldCheck },
    { label: "Sales verification", description: "Verify submitted sales, receipts and payment status.", href: "/admin/affiliate-sales", icon: ClipboardList },
    { label: "Performance & rewards", description: "Manage targets, levels and rewards.", href: "/admin/affiliate-performance", icon: BarChart3 },
    { label: "Payout administration", description: "Review and process approved affiliate payouts.", href: "/admin/affiliate-payouts", icon: Wallet },
    { label: "Portal & maintenance settings", description: "Manage the affiliate community links and switch member maintenance mode on or off.", href: "/admin/affiliate-community", icon: Settings },
  ];
  const affiliateMoreLinks = [
    { label: "Stock transfers", href: "/admin/affiliate-stock" },
    { label: "Appeals & account history", href: "/admin/affiliate-appeals" },
  ];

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
          <section className="admin-dashboard-hero mb-7 overflow-hidden rounded-[26px] px-6 py-7 sm:px-8 sm:py-8">
            <div className="relative z-[1] flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <span className="admin-dashboard-hero-eyebrow"><span/> BUSINESS OVERVIEW</span>
                <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">Welcome back, {firstName}.</h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-[#e2eee3]">Your key figures and most-used business tools, together in one clear workspace.</p>
              </div>
              <div className="admin-dashboard-hero-actions">
                <Link href="/admin/orders" className="admin-dashboard-hero-action admin-dashboard-hero-action--primary"><ShoppingBag size={16}/> Open orders</Link>
                {(profile.role === "owner" || profile.role === "store_manager") && <Link href="/admin/products" className="admin-dashboard-hero-action"><Package size={16}/> Products & stock</Link>}
                {(profile.role === "owner" || profile.role === "store_manager") && <Link href="/admin/stockists" className="admin-dashboard-hero-action"><Store size={16}/> Stockists</Link>}
                {(profile.role === "owner" || profile.role === "store_manager" || profile.role === "marketing_manager") && <Link href="/admin/affiliates" className="admin-dashboard-hero-action"><Users size={16}/> Affiliates</Link>}
              </div>
            </div>
            <div className="admin-dashboard-hero-foot">
              <span><Activity size={13}/> Connected workspace</span>
              <span className="admin-dashboard-hero-foot-divider"/>
              <span>{profile.role === "owner" ? "Owner access" : profile.role.replaceAll("_", " ") + " access"}</span>
            </div>
          </section>

          <section aria-labelledby="dashboard-metrics-title">
            <div className="admin-dashboard-section-heading">
              <div><p className="admin-dashboard-section-eyebrow">AT A GLANCE</p><h2 id="dashboard-metrics-title">Business snapshot</h2><p>Sales and operational figures from your current records.</p></div>
              <span className="admin-connection-pill inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[10px] font-semibold"><Activity size={13}/> Supabase connected</span>
            </div>
            <div className="admin-dashboard-metrics grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {cards.map(card => <article key={card.label} className={"admin-dashboard-metric admin-dashboard-metric--"+card.tone}>
                <div className="flex items-start justify-between gap-3"><div><p className="admin-dashboard-metric-label">{card.label}</p><p className="admin-dashboard-metric-value">{card.value}</p><p className="admin-dashboard-metric-note">{card.note}</p></div><span className="admin-dashboard-metric-icon"><card.icon size={19}/></span></div>
              </article>)}
            </div>
          </section>

          <section className="mt-9" aria-labelledby="dashboard-actions-title">
            <div className="admin-dashboard-section-heading">
              <div><p className="admin-dashboard-section-eyebrow">QUICK ACCESS</p><h2 id="dashboard-actions-title">Your key tools</h2><p>Start with the tasks most relevant to your role.</p></div>
              <span className="admin-dashboard-tool-count">{quickLinks.length} available actions</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {quickLinks.map((item) => <Link key={item.href} href={item.href} className="admin-dashboard-tool rounded-2xl border border-[#e6ebe1] bg-white p-4 shadow-sm hover:border-[#cbdcc7] hover:bg-[#fbfcf8]">
                <span className="admin-dashboard-tool-icon"><item.icon size={18}/></span>
                <span className="min-w-0 flex-1"><strong>{item.label}</strong><small>{item.description}</small></span>
                <span className="admin-dashboard-tool-go"><ChevronRight size={15}/></span>
              </Link>)}
            </div>
          </section>

          {profile.role === "owner" && (
            <section className="mt-10" aria-labelledby="affiliate-control-title">
              <div className="admin-dashboard-section-heading">
                <div><p className="admin-dashboard-section-eyebrow">AFFILIATE PROGRAMME</p><h2 id="affiliate-control-title">Affiliate programme control centre</h2><p>Manage the full affiliate journey, from applications and onboarding to verified performance, payouts, member profiles and account discipline.</p></div>
                <span className="admin-connection-pill inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[10px] font-semibold"><ShieldCheck size={13}/> Owner controls</span>
              </div>
              <div className="mb-4 rounded-2xl border border-[#e2dfd5] bg-[#f8f7f3] px-4 py-3 text-xs leading-5 text-[#606153]">
                A focused set of controls for the day-to-day affiliate workflow. Secondary tools remain available below without crowding the main dashboard.
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {affiliateLinks.map(item => <Link key={item.href} href={item.href} className="admin-dashboard-tool rounded-2xl border border-[#e6ebe1] bg-white p-4 shadow-sm hover:border-[#cbdcc7] hover:bg-[#fbfcf8]">
                  <span className="admin-dashboard-tool-icon"><item.icon size={18}/></span>
                  <span className="min-w-0 flex-1"><strong>{item.label}</strong><small>{item.description}</small></span>
                  <span className="admin-dashboard-tool-go"><ChevronRight size={15}/></span>
                </Link>)}
              </div>
              <details className="admin-affiliate-secondary-tools mt-4 rounded-2xl border border-[#e7e9e2] bg-white">
                <summary className="cursor-pointer list-none px-4 py-3 text-xs font-extrabold text-[#4d594e]">
                  Additional programme tools <span className="ml-1 text-[10px] font-semibold text-[#8b9188]">({affiliateMoreLinks.length})</span>
                </summary>
                <div className="flex flex-wrap gap-2 border-t border-[#edf0e9] px-4 py-3">
                  {affiliateMoreLinks.map(item => <Link key={item.href} href={item.href} className="inline-flex min-h-9 items-center rounded-full border border-[#e3e7df] bg-[#fafbf8] px-3 py-2 text-[10px] font-bold text-[#506051] hover:border-[#cbb777] hover:text-[#344a38]">{item.label}</Link>)}
                </div>
              </details>
            </section>
          )}

          <section className="mt-9" aria-labelledby="recent-orders-title">
            <div className="admin-dashboard-section-heading">
              <div><p className="admin-dashboard-section-eyebrow">LATEST ACTIVITY</p><h2 id="recent-orders-title">Recent orders</h2><p>Keep an eye on your latest customer activity.</p></div>
              <Link href="/admin/orders" className="admin-dashboard-view-all">View all orders <ChevronRight size={15}/></Link>
            </div>
            <section className="admin-dashboard-orders overflow-hidden rounded-2xl border">
              {orders.length ? <div className="divide-y divide-[#edf1e9]">{orders.map(order => <div key={order.id} className="admin-dashboard-order-row flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3"><span className="admin-dashboard-order-icon"><ShoppingBag size={16}/></span><div className="min-w-0"><p className="truncate text-xs font-bold text-[#304936]">#{order.order_number} · {order.customer_name}</p><p className="mt-1 text-[10px] text-[#929d90]">{new Date(order.created_at).toLocaleString("en-NG")}</p></div></div>
                <div className="ml-auto text-right"><p className="text-xs font-bold text-[#304936]">{money(Number(order.total))}</p><span className="mt-1 inline-flex rounded-full bg-[#f1f5ee] px-2.5 py-1 text-[9px] font-bold text-[#5e795f]">{order.status}</span></div>
              </div>)}</div> : <div className="px-5 py-12 text-center"><ShoppingBag className="mx-auto text-[#b5c1b1]" size={28}/><p className="mt-3 text-xs font-semibold text-[#687968]">No orders yet</p><p className="mt-1 text-[10px] text-[#9aa497]">New customer orders will appear here.</p></div>}
            </section>
          </section>

          <p className="admin-dashboard-footnote mt-7 flex items-start gap-2 text-[10px] leading-5"><ShieldCheck size={13} className="mt-0.5 shrink-0"/> Financial figures are separated into completed order sales and manually recorded income/expenses to avoid double-counting.</p>
        </div>
      </section>
    </main>
  );
}
