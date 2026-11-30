"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Bot, Boxes, CalendarDays, ChevronDown, ClipboardList, CreditCard, Trophy,
  LayoutDashboard, MapPin, Megaphone, Package, Settings, ShieldCheck, ShoppingBag, Store, Truck, Wallet,
  Database, Image as ImageIcon, Users, Menu, Ellipsis, X, Search, LogOut, Factory, Handshake, TicketPercent,
  MessageSquare, BookOpen, TrendingUp, Receipt, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type AdminIdentity = { user_id: string; role: string; display_name: string | null; is_active: boolean; department?: string | null };
type NavItem = { label: string; href: string; icon: LucideIcon; roles?: string[]; section?: string };
type NavGroup = { label: string; icon: LucideIcon; items: NavItem[] };

const staffRoles = ["owner", "store_manager", "finance_officer", "marketing_manager", "order_officer", "analyst", "affiliate_manager"];
const groups: NavGroup[] = [
  { label: "Sales & fulfilment", icon: ShoppingBag, items: [
    { section: "Orders & sales", label: "Customer orders", href: "/admin/orders", icon: ClipboardList, roles: ["owner", "store_manager", "order_officer", "finance_officer", "analyst"] },
    { section: "Orders & sales", label: "Manual sales", href: "/admin/manual-sales", icon: Receipt, roles: ["owner", "store_manager", "order_officer", "finance_officer", "analyst"] },
    { section: "Sales channels", label: "Stockist directory", href: "/admin/stockists", icon: Store, roles: ["owner", "store_manager"] },
    { section: "Delivery & collection", label: "Delivery setup", href: "/admin/delivery", icon: Truck, roles: ["owner", "store_manager"] },
    { section: "Delivery & collection", label: "Pickup locations", href: "/admin/pickups", icon: MapPin, roles: ["owner", "store_manager"] },
    { section: "Checkout", label: "Checkout & payment settings", href: "/admin/payments", icon: CreditCard, roles: ["owner", "store_manager"] },
  ]},
  { label: "Products & supply", icon: Boxes, items: [
    { section: "Catalogue & stock", label: "Products & pack sizes", href: "/admin/products", icon: Package, roles: ["owner", "store_manager"] },
    { section: "Catalogue & stock", label: "Inventory & stock movements", href: "/admin/inventory", icon: Boxes, roles: ["owner", "store_manager", "analyst"] },
    { section: "Manufacturing & procurement", label: "Procurement & suppliers", href: "/admin/procurement", icon: ShoppingBag, roles: ["owner", "store_manager", "finance_officer", "analyst"] },
    { section: "Manufacturing & procurement", label: "Production & batches", href: "/admin/production", icon: Factory, roles: ["owner", "store_manager", "analyst"] },
  ]},
  { label: "Growth & brand", icon: Megaphone, items: [
    { section: "Brand & marketing", label: "Promotions & banners", href: "/admin/promotions", icon: Megaphone, roles: ["owner", "marketing_manager"] },
    { section: "Brand & marketing", label: "Coupons & offers", href: "/admin/coupons", icon: TicketPercent, roles: ["owner", "marketing_manager"] },
    { section: "Brand & marketing", label: "Customer reviews", href: "/admin/reviews", icon: MessageSquare, roles: staffRoles },
    { section: "Brand & marketing", label: "Media library", href: "/admin/storefront/media", icon: ImageIcon, roles: ["owner", "store_manager", "marketing_manager"] },
    { section: "Brand & marketing", label: "Storefront editor", href: "/admin/storefront", icon: LayoutDashboard, roles: ["owner", "store_manager"] },
    { section: "Brand & marketing", label: "Our Story editor", href: "/admin/story", icon: BookOpen, roles: ["owner", "store_manager"] },
    { section: "Brand & marketing", label: "Partnership enquiries", href: "/admin/partnerships", icon: Handshake, roles: ["owner", "store_manager", "marketing_manager"] },
    { section: "Affiliate programme", label: "Applications & approvals", href: "/admin/affiliates", icon: ClipboardList, roles: ["owner", "store_manager", "marketing_manager"] },
    { section: "Affiliate programme", label: "Affiliate team & account controls", href: "/admin/affiliate-manager", icon: Users, roles: ["owner", "affiliate_manager"] },
    { section: "Affiliate programme", label: "Sales verification", href: "/admin/affiliate-sales", icon: Receipt, roles: ["owner"] },
    { section: "Affiliate programme", label: "Commissions & settlement", href: "/admin/affiliates/commissions", icon: Wallet, roles: ["owner", "store_manager", "marketing_manager", "finance_officer", "analyst"] },
    { section: "Affiliate programme", label: "Targets & rewards", href: "/admin/affiliate-performance", icon: Trophy, roles: ["owner"] },
    { section: "Affiliate programme", label: "Payout administration", href: "/admin/affiliate-payouts", icon: Wallet, roles: ["owner"] },
    { section: "Affiliate programme", label: "Stock transfers", href: "/admin/affiliate-stock", icon: Boxes, roles: ["owner"] },
    { section: "Affiliate programme", label: "Appeals & account history", href: "/admin/affiliate-appeals", icon: ShieldCheck, roles: ["owner", "store_manager", "marketing_manager"] },
    { section: "Affiliate programme", label: "Portal & programme settings", href: "/admin/affiliate-community", icon: Settings, roles: ["owner"] },
  ]},
  { label: "Finance & insights", icon: Wallet, items: [
    { section: "Finance", label: "Financial records", href: "/admin/finance", icon: Wallet, roles: ["owner", "finance_officer", "analyst"] },
    { section: "Reporting", label: "Business analytics", href: "/admin/analytics", icon: BarChart3, roles: ["owner", "store_manager", "finance_officer", "analyst"] },
    { section: "Reporting", label: "Historical sales counter", href: "/admin/sales-counter", icon: TrendingUp, roles: ["owner"] },
    { section: "Data governance", label: "Data exports & backup", href: "/admin/exports", icon: Database, roles: ["owner"] },
  ]},
  { label: "People & system", icon: ShieldCheck, items: [
    { section: "People & access", label: "Staff activities & tasks", href: "/admin/activities", icon: CalendarDays, roles: staffRoles },
    { section: "People & access", label: "Team & permissions", href: "/admin/team", icon: ShieldCheck, roles: ["owner"] },
    { section: "Business tools", label: "AI assistant", href: "/admin/assistant", icon: Bot, roles: ["owner", "store_manager", "order_officer"] },
    { section: "Business tools", label: "AI knowledge library", href: "/admin/assistant/knowledge", icon: BookOpen, roles: ["owner", "store_manager"] },
  ]},
];

function roleName(role: string) {
  return role === "owner" ? "Founder" : role.replaceAll("_", " ");
}

export default function AdminWorkspaceChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activeGroup = groups.find(group => group.items.some(item =>
    item.href === pathname || pathname.startsWith(item.href + "/")
  ));
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [ready, setReady] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(activeGroup?.label ?? null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [newOrderAlert, setNewOrderAlert] = useState<{ id: string; orderNumber: number } | null>(null);

  const loadIdentity = useCallback(async (userId: string) => {
    if (!supabase) { setIdentity(null); setReady(true); return; }
    const { data } = await supabase
      .from("admin_profiles")
      .select("user_id,role,display_name,is_active,department")
      .eq("user_id", userId)
      .maybeSingle();
    setIdentity(data?.is_active ? data as AdminIdentity : null);
    setReady(true);
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!supabase) { if (mounted) setReady(true); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (mounted) {
        if (user) await loadIdentity(user.id);
        else { setIdentity(null); setReady(true); }
      }
    };
    void load();
    const { data: listener } = supabase?.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setIdentity(null);
        setReady(true);
      } else {
        window.setTimeout(() => { void loadIdentity(session.user.id); }, 0);
      }
    }) ?? { data: { subscription: { unsubscribe: () => undefined } } };
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, [loadIdentity]);

  useEffect(() => {
    const client = supabase;
    const orderRoles = ["owner", "store_manager", "order_officer", "finance_officer", "analyst"];
    if (!client || !identity?.is_active || !orderRoles.includes(identity.role)) {
      setNewOrderCount(0);
      return;
    }

    let active = true;
    const refreshNewOrderCount = async () => {
      const { count, error } = await client
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", "New");
      if (active && !error) setNewOrderCount(count ?? 0);
    };

    void refreshNewOrderCount();
    const channel = client
      .channel(`admin-order-alerts-${identity.user_id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, payload => {
        const order = payload.new as { id?: string; order_number?: number; status?: string };
        if (order.status === "New") {
          setNewOrderAlert({
            id: order.id || `new-order-${Date.now()}`,
            orderNumber: Number(order.order_number) || 0,
          });
        }
        void refreshNewOrderCount();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, () => {
        void refreshNewOrderCount();
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "orders" }, () => {
        void refreshNewOrderCount();
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") void refreshNewOrderCount();
      });

    // Reconcile once per 30 seconds if a mobile browser temporarily suspends its socket.
    const fallbackRefresh = window.setInterval(() => void refreshNewOrderCount(), 30000);
    return () => {
      active = false;
      window.clearInterval(fallbackRefresh);
      void client.removeChannel(channel);
    };
  }, [identity?.is_active, identity?.role, identity?.user_id]);

  useEffect(() => {
    if (!newOrderAlert) return;
    const timeout = window.setTimeout(() => setNewOrderAlert(null), 10000);
    return () => window.clearTimeout(timeout);
  }, [newOrderAlert]);

  useEffect(() => {
    setExpandedGroup(activeGroup?.label ?? null);
    setMobileMenuOpen(false);
    setMenuSearch("");
  }, [pathname, activeGroup?.label]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  const hasAccess = Boolean(identity?.is_active);
  const visibleGroups = groups.map(group => ({
    ...group,
    items: group.items.filter(item => !item.roles || item.roles.includes(identity?.role || "")),
  })).filter(group => group.items.length > 0);
  const query = menuSearch.trim().toLowerCase();
  const filterGroups = (source: NavGroup[]) => !query ? source : source.map(group => {
    const groupMatches = group.label.toLowerCase().includes(query);
    return {
      ...group,
      items: group.items.filter(item => groupMatches || item.label.toLowerCase().includes(query) || item.section?.toLowerCase().includes(query)),
    };
  }).filter(group => group.items.length > 0);
  const mobileVisibleGroups = filterGroups(visibleGroups);
  const desktopVisibleGroups = filterGroups(visibleGroups);
  const canViewOrders = ["owner", "store_manager", "order_officer", "finance_officer", "analyst"].includes(identity?.role || "");
  const canManageProducts = ["owner", "store_manager"].includes(identity?.role || "");
  const canViewFinance = ["owner", "finance_officer", "analyst"].includes(identity?.role || "");
  const isActive = (href: string) => href === "/admin"
    ? pathname === "/admin"
    : pathname === href || pathname.startsWith(href + "/");
  const primaryMobilePaths = [
    "/admin",
    ...(canViewOrders ? ["/admin/orders"] : []),
    ...(canManageProducts ? ["/admin/products"] : []),
    ...(canViewFinance && identity?.role !== "owner" ? ["/admin/finance"] : []),
    ...(identity?.role === "order_officer" ? ["/admin/manual-sales"] : []),
    ...(identity?.role === "marketing_manager" ? ["/admin/promotions"] : []),
    ...(identity?.role === "affiliate_manager" ? ["/admin/affiliate-manager", "/admin/activities"] : []),
  ];
  const moreIsActive = !primaryMobilePaths.some(isActive);

  const openMobileMenu = () => {
    setMenuSearch("");
    setExpandedGroup(null);
    setMobileMenuOpen(true);
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setIdentity(null);
    setMobileMenuOpen(false);
  };

  const renderGroupLinks = (group: NavGroup, mobile = false) => (
    <nav aria-label={group.label}>
      {group.items.map((item, index) => (
        <div key={item.href}>
          {(index === 0 || item.section !== group.items[index - 1]?.section) && (
            <p className="px-3 pb-1 pt-3 text-[9px] font-bold uppercase tracking-[.16em] text-[#8e969d]">{item.section || group.label}</p>
          )}
          <Link href={item.href} className={[
            "admin-global-link", isActive(item.href) ? "is-active" : "",
            mobile ? "admin-global-mobile-link" : "",
          ].filter(Boolean).join(" ")} onClick={mobile ? () => setMobileMenuOpen(false) : undefined}>
            <item.icon size={16}/><span>{item.label}</span>
            {item.href === "/admin/orders" && newOrderCount > 0 && (
              <span className="admin-nav-order-badge" aria-label={`${newOrderCount} new orders awaiting action`}>
                {newOrderCount > 99 ? "99+" : newOrderCount}
              </span>
            )}
          </Link>
        </div>
      ))}
    </nav>
  );

  return (
    <div className={hasAccess ? "admin-shell-has-sidebar" : ""}>
      {hasAccess && (
        <>
          <aside className="admin-global-sidebar" aria-label="Admin workspace navigation">
            <Link href="/admin" className="admin-global-brand">
              <span><strong>eCuisine Foods</strong><small>Business workspace</small></span>
            </Link>
            <div className="admin-global-overview">
              <span className="admin-global-section-label">Workspace</span>
              <Link href="/admin" className={isActive("/admin") ? "admin-global-link is-active" : "admin-global-link"}>
                <LayoutDashboard size={16}/> Overview
              </Link>
            </div>
            <label className="mx-3 my-3 flex items-center gap-2 rounded-xl border border-[#34383c] bg-[#17191b] px-3 py-2.5 text-[#aeb4ba]">
              <Search size={15}/>
              <input type="search" value={menuSearch} onChange={event => setMenuSearch(event.target.value)} placeholder="Search admin tools…" aria-label="Search admin tools" className="min-w-0 w-full bg-transparent text-xs text-white outline-none placeholder:text-[#7e858c]"/>
            </label>
            <div className="admin-global-dropdown-groups">
              {desktopVisibleGroups.length ? desktopVisibleGroups.map(group => {
                const expanded = expandedGroup === group.label;
                return <section className="admin-global-nav-group" key={group.label}>
                  <button type="button" className={expanded ? "admin-global-group-toggle is-expanded" : "admin-global-group-toggle"}
                    aria-expanded={expanded} onClick={() => setExpandedGroup(expanded ? null : group.label)}>
                    <span className="admin-global-group-icon"><group.icon size={16}/></span>
                    <span className="admin-global-group-copy"><strong>{group.label}</strong><small>{group.items.length} {group.items.length === 1 ? "tool" : "tools"}</small></span>
                    <ChevronDown size={16} className="admin-global-group-chevron"/>
                  </button>
                  {expanded && renderGroupLinks(group)}
                </section>;
              }) : <p className="px-5 py-4 text-xs text-[#899198]">No tools match your search.</p>}
            </div>
            <div className="admin-global-sidebar-footer">
              <span className="admin-global-avatar">{(identity?.display_name || "e").trim().slice(0, 1).toUpperCase()}</span>
              <span><strong>{identity?.display_name || "eCuisine Admin"}</strong><small>{roleName(identity?.role || "admin")}</small></span>
            </div>
          </aside>

          <div className="admin-global-mobile-nav">
            <div className="admin-global-mobile-top">
              <Link href="/admin" className="admin-global-mobile-brand">
                <span className="admin-global-mobile-brand-copy"><strong>eCuisine Admin</strong><small>Business workspace</small></span>
              </Link>
              <div className="admin-global-mobile-actions">
                <span className="admin-global-mobile-role">{roleName(identity?.role || "admin")}</span>
                <button
                  type="button"
                  className="admin-global-mobile-menu-button"
                  aria-label={mobileMenuOpen ? "Close admin navigation" : "Open admin navigation"}
                  aria-expanded={mobileMenuOpen}
                  aria-controls="admin-mobile-navigation-drawer"
                  onClick={() => mobileMenuOpen ? setMobileMenuOpen(false) : openMobileMenu()}
                >
                  {mobileMenuOpen ? <X size={19}/> : <Menu size={19}/>}
                </button>
              </div>
            </div>
          </div>

          {mobileMenuOpen && typeof document !== "undefined" && createPortal(
                        <div className="admin-mobile-drawer-backdrop" role="presentation" onClick={() => setMobileMenuOpen(false)}>
                          <aside id="admin-mobile-navigation-drawer" className="admin-mobile-drawer admin-more-drawer" role="dialog" aria-modal="true" aria-label="Admin workspace navigation" onClick={event => event.stopPropagation()}>
                            <header className="admin-more-drawer-header">
                              <div className="admin-more-drawer-brand">
                                <span className="admin-more-drawer-mark">e</span>
                                <span><small>ECUISINEFOODS</small><strong>Business workspace</strong></span>
                              </div>
                              <button type="button" className="admin-more-drawer-close" aria-label="Close admin navigation" onClick={() => setMobileMenuOpen(false)}><X size={18}/></button>
                            </header>
                            <div className="admin-more-drawer-profile">
                              <span className="admin-more-drawer-avatar">{(identity?.display_name || "e").trim().slice(0, 1).toUpperCase()}</span>
                              <span className="admin-more-drawer-profile-copy"><strong>{identity?.display_name || "eCuisine Admin"}</strong><small>{roleName(identity?.role || "admin")} access</small></span>
                              <span className="admin-more-drawer-secure"><ShieldCheck size={13}/> Secure</span>
                            </div>
                            <label className="admin-mobile-menu-search admin-more-drawer-search">
                              <Search size={16}/>
                              <input type="search" value={menuSearch} onChange={event => setMenuSearch(event.target.value)} placeholder="Find a tool or setting…" aria-label="Search admin tools"/>
                            </label>
                            <div className="admin-global-mobile-menu admin-more-drawer-menu">
                              <p className="admin-more-drawer-eyebrow">YOUR WORKSPACE</p>
                              <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className={isActive("/admin") ? "admin-global-mobile-overview admin-more-drawer-overview is-active" : "admin-global-mobile-overview admin-more-drawer-overview"}>
                                <span className="admin-more-drawer-overview-icon"><LayoutDashboard size={17}/></span>
                                <span><strong>Overview</strong><small>Your business at a glance</small></span>
                                <ChevronDown size={15} className="admin-more-drawer-overview-arrow"/>
                              </Link>
                              <p className="admin-more-drawer-eyebrow admin-more-drawer-sections-label">EXPLORE TOOLS <span>{visibleGroups.reduce((sum, group) => sum + group.items.length, 0)} tools</span></p>
                              {mobileVisibleGroups.length ? mobileVisibleGroups.map(group => {
                                const expanded = Boolean(menuSearch.trim()) || expandedGroup === group.label;
                                return <section className={expanded ? "admin-global-mobile-group admin-more-drawer-group is-expanded" : "admin-global-mobile-group admin-more-drawer-group"} key={group.label}>
                                  <button type="button" className={expanded ? "admin-global-mobile-group-toggle admin-more-drawer-group-toggle is-expanded" : "admin-global-mobile-group-toggle admin-more-drawer-group-toggle"}
                                    aria-expanded={expanded} onClick={() => setExpandedGroup(expanded ? null : group.label)}>
                                    <span className="admin-more-drawer-group-icon"><group.icon size={17}/></span>
                                    <span className="admin-more-drawer-group-copy"><strong>{group.label}</strong><small>{group.items.length} {group.items.length === 1 ? "destination" : "destinations"}</small></span>
                                    <span className="admin-more-drawer-group-count">{group.items.length}</span>
                                    <ChevronDown size={15} className="admin-global-group-chevron"/>
                                  </button>
                                  {expanded && <div className="admin-more-drawer-group-links">{renderGroupLinks(group, true)}</div>}
                                </section>;
                              }) : <p className="admin-mobile-menu-empty">No matching admin tools. Try another search.</p>}
                            </div>
                            <footer className="admin-mobile-drawer-footer admin-more-drawer-footer">
                              <div className="admin-more-drawer-footer-note"><ShieldCheck size={14}/><span>Access is protected by your assigned role</span></div>
                              <button type="button" className="admin-mobile-signout admin-more-drawer-signout" onClick={() => void signOut()}><LogOut size={15}/> Sign out</button>
                            </footer>
                          </aside>
                        </div>
            , document.body
          )}


          {newOrderAlert && (
            <div className="admin-order-alert" role="status" aria-live="polite" key={newOrderAlert.id}>
              <span className="admin-order-alert-icon"><ShoppingBag size={18}/></span>
              <div className="admin-order-alert-copy">
                <strong>New order received</strong>
                <span>{newOrderAlert.orderNumber ? `Order #${newOrderAlert.orderNumber}` : "A customer order was just placed"}</span>
              </div>
              <Link href="/admin/orders" onClick={() => setNewOrderAlert(null)}>View order</Link>
              <button type="button" aria-label="Dismiss new order notification" onClick={() => setNewOrderAlert(null)}><X size={15}/></button>
            </div>
          )}

          <nav className="admin-mobile-bottom-nav" aria-label="Primary admin navigation">
            <Link href="/admin" className={isActive("/admin") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-current={isActive("/admin") ? "page" : undefined}>
              <LayoutDashboard size={19}/><span>Home</span>
            </Link>
            {identity?.role === "affiliate_manager" ? (
              <>
                <Link href="/admin/affiliate-manager" className={isActive("/admin/affiliate-manager") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-current={isActive("/admin/affiliate-manager") ? "page" : undefined}>
                  <Users size={19}/><span>Affiliates</span>
                </Link>
                <Link href="/admin/activities" className={isActive("/admin/activities") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-current={isActive("/admin/activities") ? "page" : undefined}>
                  <CalendarDays size={19}/><span>Tasks</span>
                </Link>
              </>
            ) : (
              <>
                {canViewOrders && <Link href="/admin/orders" className={isActive("/admin/orders") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-current={isActive("/admin/orders") ? "page" : undefined} aria-label={newOrderCount > 0 ? `Orders, ${newOrderCount} new orders awaiting action` : "Orders"}>
                  <span className="admin-mobile-bottom-icon-wrap">
                    <ClipboardList size={19}/>
                    {newOrderCount > 0 && <span className="admin-mobile-order-badge" aria-hidden="true">{newOrderCount > 99 ? "99+" : newOrderCount}</span>}
                  </span>
                  <span>Orders</span>
                </Link>}
                {canManageProducts && <Link href="/admin/products" className={isActive("/admin/products") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-current={isActive("/admin/products") ? "page" : undefined}>
                  <Package size={19}/><span>Products</span>
                </Link>}
            <button type="button" className={mobileMenuOpen || moreIsActive ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-expanded={mobileMenuOpen} aria-controls="admin-mobile-navigation-drawer" onClick={() => mobileMenuOpen ? setMobileMenuOpen(false) : openMobileMenu()}>
              <Ellipsis size={19}/><span>More</span>
            </button>
                {canViewFinance && identity?.role !== "owner" && <Link href="/admin/finance" className={isActive("/admin/finance") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-current={isActive("/admin/finance") ? "page" : undefined}>
                  <Wallet size={19}/><span>Finance</span>
                </Link>}
                {identity?.role === "order_officer" && <Link href="/admin/manual-sales" className={isActive("/admin/manual-sales") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"}>
                  <Receipt size={19}/><span>Sales</span>
                </Link>}
                {identity?.role === "marketing_manager" && <Link href="/admin/promotions" className={isActive("/admin/promotions") ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"}>
                  <Megaphone size={19}/><span>Growth</span>
                </Link>}
              </>
            )}
            {identity?.role === "affiliate_manager" && (<button type="button" className={mobileMenuOpen || moreIsActive ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-expanded={mobileMenuOpen} aria-controls="admin-mobile-navigation-drawer" onClick={() => mobileMenuOpen ? setMobileMenuOpen(false) : openMobileMenu()}>
              <Ellipsis size={19}/><span>More</span>
            </button>)}
          </nav>
        </>
      )}
      <div className="admin-layout-content">{children}</div>
      {!ready && <span className="admin-layout-auth-loading" aria-hidden="true"/>}
    </div>
  );
}
