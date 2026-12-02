"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft, CalendarDays, ChevronRight, ClipboardCheck, ClipboardList, Ellipsis, LayoutDashboard, LogOut,
  Menu, PanelsTopLeft, Receipt, Search, ShieldCheck, ShoppingBag, Star, UserPlus, Users, Volume2, VolumeX, Wallet, X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getVisibleAdminSections } from "@/lib/admin-section-config";

type AdminIdentity = { user_id: string; role: string; display_name: string | null; is_active: boolean; department?: string | null };
type ImportantAdminAlert = {
  id: string;
  kind: "order" | "application" | "affiliate_sale" | "finance" | "customer_review";
  title: string;
  message: string;
  href: string;
};

function roleName(role: string) {
  return role === "owner" ? "Founder" : role.replaceAll("_", " ");
}

export default function AdminWorkspaceChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const lastAdminPathRef = useRef<string | null>(null);
  const [previousAdminPath, setPreviousAdminPath] = useState<string | null>(null);
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [ready, setReady] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [pendingApplicationCount, setPendingApplicationCount] = useState(0);
  const [affiliateSalesToReviewCount, setAffiliateSalesToReviewCount] = useState(0);
  const [pendingFinanceCount, setPendingFinanceCount] = useState(0);
  const [pendingCustomerReviewCount, setPendingCustomerReviewCount] = useState(0);
  const [importantAlert, setImportantAlert] = useState<ImportantAdminAlert | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const soundEnabledRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const seenImportantEventsRef = useRef(new Set<string>());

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
    try {
      const stored = window.localStorage.getItem("ecuisine_admin_alert_sound");
      const enabled = stored === "on";
      soundEnabledRef.current = enabled;
      setSoundEnabled(enabled);
    } catch {
      soundEnabledRef.current = false;
      setSoundEnabled(false);
    }
  }, []);

  const playImportantAlertSound = useCallback((force = false) => {
    if (!force && !soundEnabledRef.current) return;
    if (typeof window === "undefined" || !window.AudioContext) return;
    try {
      const context = audioContextRef.current || new window.AudioContext();
      audioContextRef.current = context;
      if (context.state === "suspended") void context.resume();
      const startAt = context.currentTime + 0.02;
      [880, 660].forEach((frequency, index) => {
        const start = startAt + index * 0.19;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.17);
      });
    } catch {
      // Audio is optional; the visual alert remains available if the device blocks it.
    }
  }, []);

  const toggleImportantAlertSound = () => {
    const enabled = !soundEnabledRef.current;
    soundEnabledRef.current = enabled;
    setSoundEnabled(enabled);
    try {
      window.localStorage.setItem("ecuisine_admin_alert_sound", enabled ? "on" : "off");
    } catch {
      // The sound preference is session-only when storage is unavailable.
    }
    if (enabled) playImportantAlertSound(true);
  };

  const notifyImportantEvent = useCallback((
    kind: ImportantAdminAlert["kind"],
    title: string,
    message: string,
    href: string,
    eventId: string
  ) => {
    if (!eventId || seenImportantEventsRef.current.has(eventId)) return;
    seenImportantEventsRef.current.add(eventId);
    setImportantAlert({ id: eventId, kind, title, message, href });
    playImportantAlertSound();
  }, [playImportantAlertSound]);

  const refreshImportantCounts = useCallback(async () => {
    const client = supabase;
    if (!client || !identity?.is_active) return;
    const orderRoles = ["owner", "store_manager", "order_officer", "finance_officer", "analyst"];
    const financeRoles = ["owner", "finance_officer", "analyst"];
    const canViewOrders = orderRoles.includes(identity.role);
    const canReviewAffiliates = identity.role === "owner";
    const canViewFinance = financeRoles.includes(identity.role);

    const [orders, applications, affiliateSales, finance, customerReviews] = await Promise.all([
      canViewOrders
        ? client.from("orders").select("id", { count: "exact", head: true }).eq("status", "New")
        : Promise.resolve({ count: 0, error: null }),
      canReviewAffiliates
        ? client.from("affiliate_program_applications").select("id", { count: "exact", head: true }).eq("is_duplicate", false).in("status", ["submitted", "under_review"])
        : Promise.resolve({ count: 0, error: null }),
      canReviewAffiliates
        ? client.from("affiliate_program_sales").select("id", { count: "exact", head: true }).eq("status", "pending_verification")
        : Promise.resolve({ count: 0, error: null }),
      canViewFinance
        ? client.from("financial_transactions").select("id", { count: "exact", head: true }).eq("status", "pending")
        : Promise.resolve({ count: 0, error: null }),
      client.from("customer_reviews").select("id", { count: "exact", head: true }).eq("is_published", false),
    ]);

    setNewOrderCount(orders.error ? 0 : orders.count ?? 0);
    setPendingApplicationCount(applications.error ? 0 : applications.count ?? 0);
    setAffiliateSalesToReviewCount(affiliateSales.error ? 0 : affiliateSales.count ?? 0);
    setPendingFinanceCount(finance.error ? 0 : finance.count ?? 0);
    setPendingCustomerReviewCount(customerReviews.error ? 0 : customerReviews.count ?? 0);
  }, [identity?.is_active, identity?.role]);

  useEffect(() => {
    const client = supabase;
    if (!client || !identity?.is_active) {
      setNewOrderCount(0);
      setPendingApplicationCount(0);
      setAffiliateSalesToReviewCount(0);
      setPendingFinanceCount(0);
      setPendingCustomerReviewCount(0);
      return;
    }

    const orderRoles = ["owner", "store_manager", "order_officer", "finance_officer", "analyst"];
    const financeRoles = ["owner", "finance_officer", "analyst"];
    const canViewOrders = orderRoles.includes(identity.role);
    const canReviewAffiliates = identity.role === "owner";
    const canViewFinance = financeRoles.includes(identity.role);
    let active = true;
    void refreshImportantCounts();

    let channel = client.channel("admin-important-events-" + identity.user_id);

    if (canViewOrders) {
      channel = channel
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, payload => {
          const order = payload.new as { id?: string; order_number?: number; status?: string };
          if (order.status === "New" && order.id) {
            notifyImportantEvent(
              "order",
              "New customer order",
              order.order_number ? "Order #" + order.order_number + " is waiting for an update." : "A new customer order is waiting for an update.",
              "/admin/orders",
              "order:" + order.id
            );
          }
          void refreshImportantCounts();
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, () => {
          void refreshImportantCounts();
        })
        .on("postgres_changes", { event: "DELETE", schema: "public", table: "orders" }, () => {
          void refreshImportantCounts();
        });
    }

    if (canReviewAffiliates) {
      channel = channel
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "affiliate_program_applications" }, payload => {
          const application = payload.new as { id?: string; full_name?: string; status?: string; is_duplicate?: boolean };
          if (application.id && application.is_duplicate !== true && ["submitted", "under_review"].includes(application.status || "")) {
            notifyImportantEvent(
              "application",
              "New affiliate application",
              (application.full_name || "An applicant") + " has submitted an application for review.",
              "/admin/affiliates",
              "application:" + application.id
            );
          }
          void refreshImportantCounts();
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "affiliate_program_applications" }, () => {
          void refreshImportantCounts();
        })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "affiliate_program_sales" }, payload => {
          const sale = payload.new as { id?: string; sale_number?: string; status?: string };
          if (sale.id && sale.status === "pending_verification") {
            notifyImportantEvent(
              "affiliate_sale",
              "Affiliate sale needs review",
              sale.sale_number ? "Sale " + sale.sale_number + " is awaiting verification." : "A new affiliate sale is awaiting verification.",
              "/admin/affiliate-sales",
              "affiliate-sale:" + sale.id
            );
          }
          void refreshImportantCounts();
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "affiliate_program_sales" }, () => {
          void refreshImportantCounts();
        });
    }

    channel = channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "customer_reviews" }, payload => {
        const review = payload.new as { id?: string; customer_name?: string; is_published?: boolean };
        if (review.id && review.is_published === false) {
          notifyImportantEvent(
            "customer_review",
            "Customer review needs moderation",
            (review.customer_name || "A customer") + " has submitted a review for approval.",
            "/admin/reviews",
            "customer-review:" + review.id
          );
        }
        void refreshImportantCounts();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "customer_reviews" }, () => {
        void refreshImportantCounts();
      });

    if (canViewFinance) {
      channel = channel
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "financial_transactions" }, payload => {
          const transaction = payload.new as { id?: string; description?: string; status?: string };
          if (transaction.id && transaction.status === "pending") {
            notifyImportantEvent(
              "finance",
              "Finance entry needs review",
              transaction.description || "A new finance entry is awaiting approval.",
              "/admin/finance",
              "finance:" + transaction.id
            );
          }
          void refreshImportantCounts();
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "financial_transactions" }, () => {
          void refreshImportantCounts();
        });
    }

    channel.subscribe(status => {
      if (status === "SUBSCRIBED" && active) void refreshImportantCounts();
    });

    // Reconcile every 30 seconds if a browser suspends its real-time connection.
    const fallbackRefresh = window.setInterval(() => {
      if (active) void refreshImportantCounts();
    }, 30000);

    return () => {
      active = false;
      window.clearInterval(fallbackRefresh);
      void client.removeChannel(channel);
    };
  }, [identity?.is_active, identity?.role, identity?.user_id, refreshImportantCounts, notifyImportantEvent]);

  useEffect(() => {
    if (!importantAlert) return;
    const timeout = window.setTimeout(() => setImportantAlert(null), 12000);
    return () => window.clearTimeout(timeout);
  }, [importantAlert]);

  useEffect(() => {
    const previousPath = lastAdminPathRef.current;
    if (previousPath && previousPath !== pathname) setPreviousAdminPath(previousPath);
    lastAdminPathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMenuSearch("");
  }, [pathname]);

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
  const visibleSections = getVisibleAdminSections(identity?.role || "");
  const query = menuSearch.trim().toLowerCase();
  const matchingSections = query ? visibleSections.filter(section =>
    section.label.toLowerCase().includes(query) || section.description.toLowerCase().includes(query)
  ) : [];
  const matchingTools = query ? visibleSections.flatMap(section =>
    section.groups.flatMap(group => group.tools
      .filter(tool => tool.roles.includes(identity?.role || "") &&
        (tool.label.toLowerCase().includes(query) || tool.description.toLowerCase().includes(query) ||
          group.title.toLowerCase().includes(query)))
      .map(tool => ({ ...tool, sectionLabel: section.label })))
  ) : [];
  const canViewOrders = ["owner", "store_manager", "order_officer", "finance_officer", "analyst"].includes(identity?.role || "");
  const canViewFinance = ["owner", "finance_officer", "analyst"].includes(identity?.role || "");
  const canViewContentStudio = visibleSections.some(section => section.slug === "content-studio");
  const contentStudioToolPaths = [
    "/admin/products",
    "/admin/storefront",
    "/admin/storefront/media",
    "/admin/story",
    "/admin/promotions",
    "/admin/coupons",
  ];
  const isActive = (href: string) => href === "/admin"
    ? pathname === "/admin"
    : pathname === href || pathname.startsWith(href + "/");
  const isContentStudioActive = isActive("/admin/sections/content-studio") || contentStudioToolPaths.some(isActive);
  const primaryMobilePaths = [
    "/admin",
    ...(canViewOrders ? ["/admin/orders"] : []),
    ...(canViewContentStudio ? ["/admin/sections/content-studio", ...contentStudioToolPaths] : []),
    ...(canViewFinance && identity?.role !== "owner" ? ["/admin/finance"] : []),
    ...(identity?.role === "order_officer" ? ["/admin/manual-sales"] : []),
    ...(identity?.role === "affiliate_manager" ? ["/admin/affiliate-manager", "/admin/activities"] : []),
  ];
  const moreIsActive = !primaryMobilePaths.some(isActive);
  const announcementMessages = [
    ...(newOrderCount > 0 ? [newOrderCount + " new customer order" + (newOrderCount === 1 ? "" : "s") + " waiting for an update"] : []),
    ...(pendingApplicationCount > 0 ? [pendingApplicationCount + " affiliate application" + (pendingApplicationCount === 1 ? "" : "s") + " waiting for review"] : []),
    ...(affiliateSalesToReviewCount > 0 ? [affiliateSalesToReviewCount + " affiliate sale" + (affiliateSalesToReviewCount === 1 ? "" : "s") + " awaiting verification"] : []),
    ...(pendingFinanceCount > 0 ? [pendingFinanceCount + " finance entr" + (pendingFinanceCount === 1 ? "y" : "ies") + " awaiting approval"] : []),
    ...(pendingCustomerReviewCount > 0 ? [pendingCustomerReviewCount + " customer review" + (pendingCustomerReviewCount === 1 ? "" : "s") + " waiting for moderation"] : []),
  ];
  const announcementText = announcementMessages.length
    ? announcementMessages.join("  •  ") + "  •  Open the relevant workspace to take action."
    : "No urgent items are waiting right now. New orders, affiliate applications and review tasks will appear here as they arrive.";
  const currentToolMatch = visibleSections
    .flatMap(section => section.groups.flatMap(group => group.tools.map(tool => ({ section, tool }))))
    .filter(({ tool }) => pathname === tool.href || pathname.startsWith(tool.href + "/"))
    .sort((a, b) => b.tool.href.length - a.tool.href.length)[0];
  const parentSection = currentToolMatch?.section;
  const showReturnNavigation = Boolean(parentSection && pathname !== parentSection.href);
  const previousRouteLabel = previousAdminPath === "/admin"
    ? "Admin overview"
    : visibleSections.find(section => section.href === previousAdminPath)?.label ||
      visibleSections
        .flatMap(section => section.groups.flatMap(group => group.tools.map(tool => ({ section, tool }))))
        .filter(({ tool }) => previousAdminPath && (previousAdminPath === tool.href || previousAdminPath.startsWith(tool.href + "/")))
        .sort((a, b) => b.tool.href.length - a.tool.href.length)[0]?.tool.label;
  const backDestination = previousAdminPath && previousAdminPath !== pathname && previousAdminPath.startsWith("/admin")
    ? previousAdminPath
    : parentSection?.href || "/admin";
  const backButtonLabel = previousAdminPath && previousAdminPath !== pathname
    ? previousRouteLabel ? `Back to ${previousRouteLabel}` : "Back"
    : parentSection ? `Back to ${parentSection.label}` : "Back";

  const openMobileMenu = () => {
    setMenuSearch("");
    setMobileMenuOpen(true);
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setIdentity(null);
    setMobileMenuOpen(false);
  };



  return (
    <div className={hasAccess ? "admin-shell-has-sidebar" : ""}>
      {hasAccess && (
        <>
          <aside className="admin-global-sidebar" aria-label="Admin workspace navigation">
            <Link href="/admin" className="admin-global-brand">
              <span><strong>eCuisinefoods</strong><small>Business workspace</small></span>
            </Link>
            <div className="admin-global-overview">
              <span className="admin-global-section-label">Workspace</span>
              <Link href="/admin" className={isActive("/admin") ? "admin-global-link is-active" : "admin-global-link"}>
                <LayoutDashboard size={16}/> Overview
              </Link>
            </div>
            <label className="admin-tool-search mx-3 my-3 flex items-center gap-2 rounded-xl border border-[#34383c] !bg-black px-3 py-2.5 text-[#d5d5d5]">
              <Search size={15}/>
              <input type="search" value={menuSearch} onChange={event => setMenuSearch(event.target.value)} placeholder="Search admin tools…" aria-label="Search admin tools" className="admin-tool-search-input min-w-0 w-full !bg-black text-xs !text-white outline-none placeholder:!text-[#929292]"/>
            </label>
            <nav className="admin-global-dropdown-groups admin-workspace-section-nav" aria-label="Business workspaces">
              {!query ? visibleSections.map(section => (
                <Link key={section.slug} href={section.href}
                  className={isActive(section.href) ? "admin-global-link admin-global-section-link is-active" : "admin-global-link admin-global-section-link"}>
                  <section.icon size={17}/><span>{section.label}</span><ChevronRight size={14} className="admin-global-section-arrow"/>
                </Link>
              )) : (
                <>
                  {matchingSections.map(section => (
                    <Link key={section.slug} href={section.href} className="admin-global-link admin-global-section-link">
                      <section.icon size={17}/><span>{section.label}</span><ChevronRight size={14} className="admin-global-section-arrow"/>
                    </Link>
                  ))}
                  {matchingTools.map(tool => (
                    <Link key={tool.href} href={tool.href} className="admin-global-link admin-workspace-tool-result">
                      <tool.icon size={15}/><span>{tool.label}<small>{tool.sectionLabel}</small></span><ChevronRight size={13}/>
                    </Link>
                  ))}
                  {!matchingSections.length && !matchingTools.length && <p className="px-4 py-4 text-xs text-[#aab4bf]">No tools match your search.</p>}
                </>
              )}
            </nav>
            <div className="admin-global-sidebar-footer">
              <span className="admin-global-avatar">{(identity?.display_name || "e").trim().slice(0, 1).toUpperCase()}</span>
              <span><strong>{identity?.display_name || "eCuisinefoods Admin"}</strong><small>{roleName(identity?.role || "admin")}</small></span>
            </div>
          </aside>

          <div className="admin-global-mobile-nav">
            <div className="admin-global-mobile-top">
              <Link href="/admin" className="admin-global-mobile-brand">
                <span className="admin-global-mobile-brand-copy"><strong>eCuisinefoods</strong><small>Business workspace</small></span>
              </Link>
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
              <div className="admin-global-mobile-actions">
                <span className="admin-global-mobile-role">{roleName(identity?.role || "admin")}</span>
              </div>
            </div>
          </div>

          {mobileMenuOpen && typeof document !== "undefined" && createPortal(
                        <div className="admin-mobile-drawer-backdrop admin-navigation-portal" role="presentation" onClick={() => setMobileMenuOpen(false)}>
                          <aside id="admin-mobile-navigation-drawer" className="admin-mobile-drawer admin-more-drawer" role="dialog" aria-modal="true" aria-label="Admin workspace navigation" onClick={event => event.stopPropagation()}>
                            <header className="admin-more-drawer-header">
                              <div className="admin-more-drawer-brand">
                                <span className="admin-more-drawer-brand-copy"><strong>eCuisinefoods</strong><small>Business workspace</small></span>
                              </div>
                              <button type="button" className="admin-more-drawer-close" aria-label="Close admin navigation" onClick={() => setMobileMenuOpen(false)}><X size={18}/></button>
                            </header>
                            <div className="admin-more-drawer-profile">
                              <span className="admin-more-drawer-avatar">{(identity?.display_name || "e").trim().slice(0, 1).toUpperCase()}</span>
                              <span className="admin-more-drawer-profile-copy"><strong>{identity?.display_name || "eCuisinefoods Admin"}</strong><small>{roleName(identity?.role || "admin")} access</small></span>
                              <span className="admin-more-drawer-secure"><ShieldCheck size={13}/> Secure</span>
                            </div>
                            <label className="admin-tool-search admin-mobile-menu-search admin-more-drawer-search">
                              <Search size={16}/>
                              <input type="search" value={menuSearch} onChange={event => setMenuSearch(event.target.value)} placeholder="Find a tool or setting…" aria-label="Search admin tools"/>
                            </label>
                            <div className="admin-global-mobile-menu admin-more-drawer-menu">
                              <p className="admin-more-drawer-eyebrow">YOUR WORKSPACE</p>
                              <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className={isActive("/admin") ? "admin-global-mobile-overview admin-more-drawer-overview is-active" : "admin-global-mobile-overview admin-more-drawer-overview"}>
                                <span className="admin-more-drawer-overview-icon"><LayoutDashboard size={17}/></span>
                                <span><strong>Overview</strong><small>Your business at a glance</small></span>
                                <ChevronRight size={15} className="ml-auto"/>
                              </Link>
                              <p className="admin-more-drawer-eyebrow admin-more-drawer-sections-label">BUSINESS WORKSPACES</p>
                              {!query ? visibleSections.map(section => (
                                <Link key={section.slug} href={section.href} onClick={() => setMobileMenuOpen(false)}
                                  className={isActive(section.href) ? "admin-global-mobile-overview admin-more-drawer-overview is-active admin-mobile-section-link" : "admin-global-mobile-overview admin-more-drawer-overview admin-mobile-section-link"}>
                                  <span className="admin-more-drawer-overview-icon"><section.icon size={17}/></span>
                                  <span className="admin-more-drawer-overview-copy"><strong>{section.label}</strong><small>{section.shortDescription}</small></span>
                                  <ChevronRight size={15} className="ml-auto"/>
                                </Link>
                              )) : (
                                <>
                                  {matchingSections.map(section => (
                                    <Link key={section.slug} href={section.href} onClick={() => setMobileMenuOpen(false)} className="admin-global-mobile-overview admin-more-drawer-overview admin-mobile-section-link">
                                      <span className="admin-more-drawer-overview-icon"><section.icon size={17}/></span>
                                      <span><strong>{section.label}</strong><small>Workspace</small></span><ChevronRight size={15} className="ml-auto"/>
                                    </Link>
                                  ))}
                                  {matchingTools.map(tool => (
                                    <Link key={tool.href} href={tool.href} onClick={() => setMobileMenuOpen(false)} className="admin-global-mobile-overview admin-more-drawer-overview admin-mobile-section-link">
                                      <span className="admin-more-drawer-overview-icon"><tool.icon size={17}/></span>
                                      <span><strong>{tool.label}</strong><small>{tool.sectionLabel}</small></span><ChevronRight size={15} className="ml-auto"/>
                                    </Link>
                                  ))}
                                  {!matchingSections.length && !matchingTools.length && <p className="admin-mobile-menu-empty">No matching tools. Try another search.</p>}
                                </>
                              )}
                            </div>
                            <footer className="admin-mobile-drawer-footer admin-more-drawer-footer">
                              <div className="admin-more-drawer-footer-note"><ShieldCheck size={14}/><span>Access is protected by your assigned role</span></div>
                              <button type="button" className="admin-mobile-signout admin-more-drawer-signout" onClick={() => void signOut()}><LogOut size={15}/> Sign out</button>
                            </footer>
                          </aside>
                        </div>
            , document.body
          )}


          {importantAlert && (
            <div className="admin-order-alert" role="status" aria-live="assertive" key={importantAlert.id}>
              <span className="admin-order-alert-icon">
                {importantAlert.kind === "order" ? <ShoppingBag size={18}/> :
                  importantAlert.kind === "application" ? <UserPlus size={18}/> :
                    importantAlert.kind === "affiliate_sale" ? <ClipboardCheck size={18}/> :
                      importantAlert.kind === "customer_review" ? <Star size={18}/> : <Wallet size={18}/>}
              </span>
              <div className="admin-order-alert-copy">
                <strong>{importantAlert.title}</strong>
                <span>{importantAlert.message}</span>
              </div>
              <Link href={importantAlert.href} onClick={() => setImportantAlert(null)}>Review</Link>
              <button type="button" aria-label="Dismiss notification" onClick={() => setImportantAlert(null)}><X size={15}/></button>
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
                {canViewContentStudio && <Link href="/admin/sections/content-studio" className={isContentStudioActive ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-current={isContentStudioActive ? "page" : undefined}>
                  <PanelsTopLeft size={19}/><span>Content</span>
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

              </>
            )}
            {identity?.role === "affiliate_manager" && (<button type="button" className={mobileMenuOpen || moreIsActive ? "admin-mobile-bottom-item is-active" : "admin-mobile-bottom-item"} aria-expanded={mobileMenuOpen} aria-controls="admin-mobile-navigation-drawer" onClick={() => mobileMenuOpen ? setMobileMenuOpen(false) : openMobileMenu()}>
              <Ellipsis size={19}/><span>More</span>
            </button>)}
          </nav>
        </>
      )}
      <div className="admin-layout-content">
        {hasAccess && (
          <section className="admin-announcement-strip" aria-label="Important business announcements">
            <div className="admin-announcement-label"><span className="admin-announcement-live-dot"/>LIVE PRIORITIES</div>
            <div className="admin-announcement-window" aria-live="polite">
              <div className="admin-announcement-track">
                <span>{announcementText}</span><span aria-hidden="true">{announcementText}</span>
              </div>
            </div>
            <button type="button" className={soundEnabled ? "admin-announcement-sound is-enabled" : "admin-announcement-sound"} onClick={toggleImportantAlertSound} aria-pressed={soundEnabled} title={soundEnabled ? "Turn notification sound off" : "Enable notification sound"}>
              {soundEnabled ? <Volume2 size={14}/> : <VolumeX size={14}/>}
              <span>{soundEnabled ? "Sound on" : "Enable sound"}</span>
            </button>
            <Link href="/admin" className="admin-announcement-priority-link">Open priorities</Link>
          </section>
        )}
        {hasAccess && showReturnNavigation && parentSection && currentToolMatch && (
          <div className="admin-workspace-return-bar">
            <button
              type="button"
              onClick={() => router.push(backDestination)}
              aria-label={backButtonLabel}
              className="admin-workspace-return-button"
            >
              <ArrowLeft size={16} aria-hidden="true"/>
              <span>{backButtonLabel}</span>
            </button>
            <div className="admin-workspace-return-context" aria-label="Current location">
              <span>{parentSection.label}</span>
              <ChevronRight size={13} aria-hidden="true"/>
              <strong>{currentToolMatch.tool.label}</strong>
            </div>
          </div>
        )}
        {children}
      </div>
      {!ready && <span className="admin-layout-auth-loading" aria-hidden="true"/>}
    </div>
  );
}
