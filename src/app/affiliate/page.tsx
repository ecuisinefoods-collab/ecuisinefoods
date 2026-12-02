"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  BookOpen, CheckCircle2, ClipboardList, Copy, LayoutDashboard, Link2, LoaderCircle, LogOut,
  MessageCircle, Instagram, Facebook, ExternalLink, Fingerprint, RefreshCw, Save, Send, Settings, ShieldCheck, Users, Wallet, Mail, KeyRound,
  Clock3, Info, Trophy, X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type Member = {
  id: string;
  affiliate_code: string;
  affiliate_model: "reseller" | "commission" | "both";
  level: string;
  status: string;
  application_id: string | null;
  self_deactivated_at: string | null;
  restricted_until: string | null;
  restriction_reason: string | null;
  programme_start_date: string;
};
type Application = {
  id: string;
  full_name: string;
  email: string;
  requested_model: "reseller" | "commission" | "both";
  status: "submitted" | "under_review" | "approved" | "rejected" | "withdrawn";
  created_at: string;
};
type AffiliatePasskey = {
  id: string;
  friendly_name?: string | null;
  created_at: string;
  last_used_at?: string | null;
};
type Product = {
  id: string;
  name: string;
  variants: { id: string; pack_size: string; price: number }[];
};
type SaleItem = {
  id: string;
  quantity: number;
  products: { name: string }[] | null;
  product_variants: { pack_size: string }[] | null;
};
type Sale = {
  id: string;
  sale_number: string;
  sale_date: string;
  payment_status: string;
  status: string;
  review_note: string | null;
  affiliate_program_sale_items: SaleItem[];
};
type Transfer = {
  id: string;
  transfer_status: string;
  payment_status: string;
  source_type: string;
  source_name: string | null;
};
type LeaderboardRow = {
  rank_position: number;
  affiliate_code: string;
  display_name: string;
  level: string;
  approved_sales_amount: number;
  approved_units: number;
  target_assigned: boolean;
  target_achieved: boolean;
  points_total: number;
  social_points: number;
  whatsapp_points: number;
  community_points: number;
  referral_points: number;
  recruitment_referrals: number;
  sale_points: number;
  activity_count: number;
};
type BenchmarkPeriod = { start_date: string; end_date: string; created_at: string };
type LeaderboardView = "monthly" | "quarterly" | "all_time";
type CompetitionClock = { days: number; hours: number; minutes: number; closed: boolean };
type CommunityLink = { id: string; platform: string; label: string; url: string };
type ComplianceAction = {
  id: string;
  action_type: string;
  action_note: string;
  created_at: string;
};
type Payout = {
  bank_name: string;
  account_name: string;
  account_number: string;
  updated_at: string;
} | null;
type WorkspaceSection = "overview" | "sales" | "referrals" | "recruit" | "community" | "payout" | "guidelines" | "account";
type ReferralSummary = {
  referral_clicks: number;
  attributed_customers: number;
  attributed_orders: number;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value || 0);
const label = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, character => character.toUpperCase());
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
const monthStart = () => today().slice(0, 7) + "-01";
const monthLabel = () =>
  new Date(monthStart() + "T12:00:00").toLocaleDateString("en-NG", { month: "long", year: "numeric" });
const getCompetitionClock = (): CompetitionClock => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Lagos", year: "numeric", month: "numeric",
  }).formatToParts(new Date());
  const year = Number(parts.find(part => part.type === "year")?.value);
  const month = Number(parts.find(part => part.type === "month")?.value);
  // The month closes at 23:59:59.999 in Africa/Lagos (UTC+1).
  const closesAt = Date.UTC(year, month, 1) - 60 * 60 * 1000 - 1;
  const remaining = Math.max(0, closesAt - Date.now());
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining % 86_400_000) / 3_600_000),
    minutes: Math.floor((remaining % 3_600_000) / 60_000),
    closed: remaining === 0,
  };
};
const periodDateLabel = (value: string) =>
  new Date(value + "T12:00:00").toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
const saleItemsText = (sale: Sale) =>
  sale.affiliate_program_sale_items?.map(item =>
    (item.products?.[0]?.name || "Product") + " · " +
    (item.product_variants?.[0]?.pack_size || "Pack") + " × " + item.quantity
  ).join(" · ") || "Product details pending";

export default function AffiliatePortalPage() {
  const [email, setEmail] = useState("");
  const [applicationStatusMode, setApplicationStatusMode] = useState(false);
  const [password, setPassword] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");
  const [applicantPassword, setApplicantPassword] = useState("");
  const [applicantPasswordConfirm, setApplicantPasswordConfirm] = useState("");

  const [member, setMember] = useState<Member | null>(null);
  const [applicant, setApplicant] = useState<Application | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [monthlyLeaderboard, setMonthlyLeaderboard] = useState<LeaderboardRow[]>([]);
  const [leaderboardView, setLeaderboardView] = useState<LeaderboardView>("monthly");
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [pointsGuideOpen, setPointsGuideOpen] = useState(false);
  const [commentatorOpen, setCommentatorOpen] = useState(false);
  const [commentatorIndex, setCommentatorIndex] = useState(0);
  const [competitionClock, setCompetitionClock] = useState<CompetitionClock>(getCompetitionClock);
  const [benchmarkPeriod, setBenchmarkPeriod] = useState<BenchmarkPeriod | null>(null);
  const [communityLinks, setCommunityLinks] = useState<CommunityLink[]>([]);
  const [affiliateMaintenance, setAffiliateMaintenance] = useState<{ enabled: boolean; message: string }>({ enabled: false, message: "The affiliate portal is temporarily under maintenance. Please check back soon." });
  const [complianceActions, setComplianceActions] = useState<ComplianceAction[]>([]);
  const [referralSummary, setReferralSummary] = useState<ReferralSummary | null>(null);
  const [recruitmentReferralCount, setRecruitmentReferralCount] = useState(0);
  const [payout, setPayout] = useState<Payout>(null);
  const [payoutForm, setPayoutForm] = useState({ bank_name: "", account_name: "", account_number: "" });
  const [profileName, setProfileName] = useState("");
  const [profileNameDraft, setProfileNameDraft] = useState("");
  const [affiliatePasskeys, setAffiliatePasskeys] = useState<AffiliatePasskey[]>([]);
  const [passkeysLoading, setPasskeysLoading] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyError, setPasskeyError] = useState("");
  const [passkeyNotice, setPasskeyNotice] = useState("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeSection, setActiveSection] = useState<WorkspaceSection>("overview");
  const [showDeactivateConfirmation, setShowDeactivateConfirmation] = useState(false);
  const [showReactivateConfirmation, setShowReactivateConfirmation] = useState(false);

  const [saleDate, setSaleDate] = useState(today());
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [stockSource, setStockSource] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const signInAttemptedRef = useRef(false);

  const loadAffiliatePasskeys = useCallback(async () => {
    if (!supabase) return;
    setPasskeysLoading(true);
    setPasskeyError("");
    try {
      const { data, error: listError } = await supabase.auth.passkey.list();
      if (listError) {
        setPasskeyError("We could not load your saved passkeys. Please refresh and try again.");
        return;
      }
      setAffiliatePasskeys((data || []) as AffiliatePasskey[]);
    } catch {
      setPasskeyError("We could not load your saved passkeys. Please refresh and try again.");
    } finally {
      setPasskeysLoading(false);
    }
  }, []);

  const variants = useMemo(
    () => products.flatMap(product =>
      product.variants.map(variant => ({
        ...variant,
        productId: product.id,
        productName: product.name,
      }))
    ),
    [products]
  );
  const selected = variants.find(variant => variant.id === variantId);
  const stockSources = useMemo(() => {
    const unique = new Map<string, { key: string; label: string }>();
    transfers
      .filter(transfer =>
        transfer.transfer_status === "confirmed" &&
        ["paid", "not_required"].includes(transfer.payment_status)
      )
      .forEach(transfer => {
        const key = transfer.source_type === "company"
          ? "company"
          : transfer.source_type + ":" + (transfer.source_name || "");
        const name = transfer.source_type === "company"
          ? "eCuisine Foods"
          : (transfer.source_name || label(transfer.source_type));
        unique.set(key, {
          key,
          label: transfer.source_type === "company" ? name : name + " · " + label(transfer.source_type),
        });
      });
    return Array.from(unique.values());
  }, [transfers]);
  useEffect(() => {
    if (stockSources.length === 1) setStockSource(stockSources[0].key);
    else if (stockSource && !stockSources.some(source => source.key === stockSource)) setStockSource("");
  }, [stockSources, stockSource]);
  const ownLeaderboardRow = leaderboard.find(row => row.affiliate_code === member?.affiliate_code);
  const ownMonthlyRow = monthlyLeaderboard.find(row => row.affiliate_code === member?.affiliate_code);
  const monthlyLeader = monthlyLeaderboard.find(row => Number(row.points_total) > 0) || null;
  const commentatorLines = useMemo(() => {
    const ranked = monthlyLeaderboard.filter(row => Number(row.points_total) > 0);
    const leader = ranked[0] || null;
    if (!leader) {
      return [
        "The monthly race is open. No verified points have been recorded yet, so your next eligible activity could be the first move on the board.",
        "This competition is decided by verified results. Keep building consistent activity and check back as the standings update.",
      ];
    }

    const lines: string[] = [];
    const ownIndex = member?.affiliate_code
      ? monthlyLeaderboard.findIndex(row => row.affiliate_code === member.affiliate_code)
      : -1;

    if (ownIndex === 0) {
      lines.push("You're currently leading the monthly competition with " + Number(leader.points_total) + " verified points. Protect that position with steady, eligible activity.");
    } else if (ownIndex > 0) {
      const ownRow = monthlyLeaderboard[ownIndex];
      const rowAbove = monthlyLeaderboard[ownIndex - 1];
      const gap = Math.max(0, Number(rowAbove.points_total) - Number(ownRow.points_total));
      lines.push(
        "You're currently ranked " + ownRow.rank_position + ". " +
        (gap > 0
          ? gap + " points separate you from " + rowAbove.display_name + " above you. Your next verified result can narrow that gap."
          : "You're level on points with " + rowAbove.display_name + ". The next verified result could change the order.")
      );
    } else {
      lines.push("You're not on this month's verified points table yet. Your first eligible, verified activity can bring you into the race.");
    }

    lines.push(
      leader.display_name + " currently leads the monthly table with " +
      Number(leader.points_total) + " verified points. The standings can change as new results are confirmed."
    );

    if (ranked.length > 1) {
      const runnerUp = ranked[1];
      const topGap = Math.max(0, Number(leader.points_total) - Number(runnerUp.points_total));
      lines.push(
        topGap === 0
          ? leader.display_name + " and " + runnerUp.display_name + " are level at the top. This is a close race."
          : "There are " + topGap + " points between first place and " + runnerUp.display_name + " in second. The top of the table is still in play."
      );
    }

    if (competitionClock.closed) {
      lines.push("The monthly competition has closed. The final position is based on the verified points recorded for the month.");
    } else if (competitionClock.days === 0) {
      lines.push("The competition closes tonight at 11:59 p.m. Lagos time. Only eligible activity verified before the close counts.");
    } else if (competitionClock.days <= 3) {
      lines.push("The final stretch is here: " + competitionClock.days + " day" + (competitionClock.days === 1 ? "" : "s") + " remain before the monthly competition closes.");
    } else {
      lines.push(ranked.length + " affiliates currently have verified points this month. Consistency can make the difference as the deadline approaches.");
    }

    return lines;
  }, [monthlyLeaderboard, member?.affiliate_code, competitionClock]);
  const commentatorMessage = commentatorLines[commentatorIndex % commentatorLines.length];
  const competitionCountdownLabel = competitionClock.closed
    ? "Closed for this month"
    : `${competitionClock.days}d ${competitionClock.hours}h ${competitionClock.minutes}m`;
  const benchmarkEffectiveEnd = benchmarkPeriod && today() < benchmarkPeriod.end_date ? today() : benchmarkPeriod?.end_date || today();
  const leaderboardSubtitle = leaderboardView === "monthly"
    ? monthLabel()
    : leaderboardView === "quarterly" && benchmarkPeriod
      ? `3-month benchmark · ${periodDateLabel(benchmarkPeriod.start_date)} – ${periodDateLabel(benchmarkEffectiveEnd)}`
      : "All-time verified records";
  const pendingSales = sales.filter(sale => sale.status === "pending_verification").length;
  const approvedSales = sales.filter(sale => sale.status === "approved").length;

  const loadLeaderboardView = useCallback(async (view: LeaderboardView, benchmark: BenchmarkPeriod | null) => {
    if (!supabase) return;
    setLeaderboardLoading(true);
    setError("");
    let result;
    if (view === "monthly") {
      result = await supabase.rpc("get_affiliate_program_points_leaderboard", { p_period_month: monthStart() });
    } else {
      const start = view === "quarterly" ? benchmark?.start_date : "1900-01-01";
      const end = view === "quarterly"
        ? (benchmark && today() < benchmark.end_date ? today() : benchmark?.end_date)
        : today();
      if (!start || !end) {
        setError("The three-month benchmark period could not be loaded. Refresh and try again.");
        setLeaderboardLoading(false);
        return;
      }
      result = await supabase.rpc("get_affiliate_program_period_leaderboard", {
        p_period_start: start,
        p_period_end: end,
      });
    }
    if (result.error) {
      setError("The selected leaderboard could not be loaded. Please refresh and try again.");
    } else {
      setLeaderboard(result.data || []);
      if (view === "monthly") setMonthlyLeaderboard(result.data || []);
      setLeaderboardView(view);
    }
    setLeaderboardLoading(false);
  }, []);

  const load = useCallback(async () => {
    if (!supabase) {
      setError("The portal database connection is not configured.");
      setLoading(false);
      return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setMember(null);
      setLoading(false);
      return;
    }

    // Expired temporary restrictions are restored by a guarded server-side function.
    // The helper checks the signed-in member identity and cannot lift a permanent ban.
    await supabase.rpc("affiliate_program_refresh_own_restriction");

    const { data: currentMember, error: memberError } = await supabase
      .from("affiliate_program_members")
      .select("id,application_id,affiliate_code,affiliate_model,level,status,self_deactivated_at,restricted_until,restriction_reason,programme_start_date")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (memberError) {
      setError("We could not load your affiliate access. Please refresh or contact the programme team.");
      setLoading(false);
      return;
    }

    if (!currentMember) {
      const accountEmail = session.user.email?.trim().toLowerCase();
      if (accountEmail) {
        // Claim the most recent non-duplicate application submitted with this
        // verified email. Use the application ID returned by the protected
        // function instead of relying on a second broad user_id lookup.
        const { data: claimedApplicationId, error: claimError } = await supabase.rpc(
          "claim_ecuisine_affiliate_application"
        );

        const applicationResult = typeof claimedApplicationId === "string" && claimedApplicationId
          ? await supabase
              .from("affiliate_program_applications")
              .select("id,full_name,email,requested_model,status,created_at")
              .eq("id", claimedApplicationId)
              .eq("user_id", session.user.id)
              .eq("is_duplicate", false)
              .maybeSingle()
          : await supabase
              .from("affiliate_program_applications")
              .select("id,full_name,email,requested_model,status,created_at")
              .eq("user_id", session.user.id)
              .eq("is_duplicate", false)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();

        if (applicationResult.error) {
          setError("We could not load your application dashboard. Please refresh and try again. If the issue continues, sign out and request a new secure sign-in email using the exact address on your application.");
          setLoading(false);
          return;
        }

        if (applicationResult.data) {
          const application = applicationResult.data;
          setApplicant(application as Application);
          setProfileName(application.full_name);
          setProfileNameDraft(application.full_name);
          setMember(null);
          setLoading(false);
          return;
        }

        if (claimError) {
          const claimMessage = claimError.message.toLowerCase();
          setNotice(
            claimMessage.includes("confirm your email") || claimMessage.includes("verified email")
              ? "Please open the secure sign-in email sent to " + accountEmail + " and complete email verification before viewing your application."
              : "We could not match this signed-in email to an application. Sign out and request a secure sign-in email using the exact email address you entered on your application."
          );
        } else {
          setNotice("No active application was found for " + accountEmail + ". Check that you signed in with the same email address used on your application, or contact the programme team.");
        }
      } else if (signInAttemptedRef.current) {
        setNotice("This sign-in does not have a verified email address. Please sign out and sign in with the email address used on your application.");
      } else {
        setNotice("");
      }
      setMember(null);
      setLoading(false);
      return;
    }

    setApplicant(null);
    setMember(currentMember as Member);

    if (currentMember.status !== "active") {
      const { data: actions } = await supabase
        .from("affiliate_program_compliance_actions")
        .select("id,action_type,action_note,created_at")
        .eq("member_id", currentMember.id)
        .order("created_at", { ascending: false })
        .limit(10);
      setComplianceActions((actions || []) as ComplianceAction[]);
      setLoading(false);
      return;
    }

    const profileResult = currentMember.application_id
      ? await supabase.from("affiliate_program_applications")
        .select("full_name")
        .eq("id", currentMember.application_id)
        .eq("user_id", session.user.id)
        .maybeSingle()
      : await supabase.from("affiliate_program_applications")
        .select("full_name")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (profileResult.error) {
      setError("Your affiliate profile name could not be loaded. Please refresh or contact programme support.");
    }
    const ownName = profileResult.data?.full_name || "";
    setProfileName(ownName);
    setProfileNameDraft(ownName);

    const [saleResult, transferResult, productResult, leaderboardResult, actionsResult, payoutResult, settingsResult, recruitmentResult, benchmarkResult] = await Promise.all([
      supabase.from("affiliate_program_sales")
        .select("id,sale_number,sale_date,payment_status,status,review_note,affiliate_program_sale_items(id,quantity,products(name),product_variants(pack_size))")
        .eq("member_id", currentMember.id)
        .order("submitted_at", { ascending: false })
        .limit(20),
      supabase.from("affiliate_program_stock_transfers")
        .select("id,transfer_status,payment_status,source_type,source_name")
        .eq("recipient_member_id", currentMember.id)
        .order("transferred_at", { ascending: false })
        .limit(50),
      supabase.from("products")
        .select("id,name,product_variants(id,pack_size,price)")
        .eq("is_active", true)
        .order("name"),
      supabase.rpc("get_affiliate_program_points_leaderboard", { p_period_month: monthStart() }),
      supabase.from("affiliate_program_compliance_actions")
        .select("id,action_type,action_note,created_at")
        .eq("member_id", currentMember.id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase.rpc("get_affiliate_program_own_payout_details"),
      supabase.from("affiliate_program_portal_settings").select("community_links,maintenance_mode,maintenance_message").eq("id", "default").maybeSingle(),
      supabase.rpc("get_affiliate_program_own_recruitment_referrals"),
      supabase.rpc("get_affiliate_program_current_benchmark"),
    ]);

    if (saleResult.error || transferResult.error || productResult.error || leaderboardResult.error || actionsResult.error || settingsResult.error || benchmarkResult.error) {
      setError("Some dashboard information could not be loaded. Refresh or contact the programme team.");
    }

    setSales((saleResult.data || []) as unknown as Sale[]);
    setTransfers((transferResult.data || []) as Transfer[]);
    setLeaderboard((leaderboardResult.data || []) as LeaderboardRow[]);
    setMonthlyLeaderboard((leaderboardResult.data || []) as LeaderboardRow[]);
    const benchmarkRow = Array.isArray(benchmarkResult.data) ? benchmarkResult.data[0] : benchmarkResult.data;
    setBenchmarkPeriod(benchmarkRow ? benchmarkRow as BenchmarkPeriod : null);
    const recruitmentRow = Array.isArray(recruitmentResult.data) ? recruitmentResult.data[0] : recruitmentResult.data;
    setRecruitmentReferralCount(Number(recruitmentRow?.referral_count || 0));
    setCommunityLinks(Array.isArray(settingsResult.data?.community_links) ? settingsResult.data.community_links as CommunityLink[] : []);
    setAffiliateMaintenance({
      enabled: settingsResult.data?.maintenance_mode === true,
      message: typeof settingsResult.data?.maintenance_message === "string" && settingsResult.data.maintenance_message.trim()
        ? settingsResult.data.maintenance_message
        : "The affiliate portal is temporarily under maintenance. Please check back soon.",
    });
    setComplianceActions((actionsResult.data || []) as ComplianceAction[]);

    const productRows = (productResult.data || []) as unknown as {
      id: string;
      name: string;
      product_variants: { id: string; pack_size: string; price: number }[];
    }[];
    setProducts(productRows.map(row => ({
      id: row.id,
      name: row.name,
      variants: (row.product_variants || []).map(variant => ({ ...variant, price: Number(variant.price) })),
    })));

    const ownPayout = ((payoutResult.data || []) as {
      bank_name: string; account_name: string; account_number: string; updated_at: string;
    }[])[0] || null;
    setPayout(ownPayout);
    setPayoutForm({
      bank_name: ownPayout?.bank_name || "",
      account_name: ownPayout?.account_name || "",
      account_number: ownPayout?.account_number || "",
    });

    if (currentMember.affiliate_model === "commission" || currentMember.affiliate_model === "both") {
      const { data: summary, error: summaryError } = await supabase.rpc("get_affiliate_program_own_referral_summary");
      if (summaryError) setError("Your referral figures are temporarily unavailable.");
      else if (summary) {
        const summaryRow = Array.isArray(summary) ? summary[0] : summary;
        setReferralSummary(summaryRow as ReferralSummary);
      }
    } else {
      setReferralSummary(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const refreshCompetitionClock = () => setCompetitionClock(getCompetitionClock());
    refreshCompetitionClock();
    const interval = window.setInterval(refreshCompetitionClock, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  async function refreshDashboard() {
    setLoading(true);
    await load();
    if (!supabase) return;
    const { data, error: benchmarkError } = await supabase.rpc("get_affiliate_program_current_benchmark");
    if (benchmarkError) {
      setError("The current reporting period could not be refreshed.");
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    const current = row ? row as BenchmarkPeriod : null;
    setBenchmarkPeriod(current);
    await loadLeaderboardView(leaderboardView, current);
  }

  // Check the signed-in member's own status periodically so an owner restriction
  // is reflected in an already-open dashboard without requiring a manual refresh.
  useEffect(() => {
    const client = supabase;
    if (!client || !member || member.status !== "active") return;
    const checkAccountStatus = async () => {
      const { data: latest, error: statusError } = await client
        .from("affiliate_program_members")
        .select("status")
        .eq("id", member.id)
        .maybeSingle();
      if (!statusError && latest && latest.status !== member.status) void load();
    };
    const timer = window.setInterval(() => { void checkAccountStatus(); }, 30000);
    return () => window.clearInterval(timer);
  }, [member?.id, member?.status, load]);

  useEffect(() => {
    if (activeSection !== "account" || member?.status !== "active") return;
    void loadAffiliatePasskeys();
  }, [activeSection, member?.id, member?.status, loadAffiliatePasskeys]);

  useEffect(() => {
    if (member?.status !== "restricted" || !member.restricted_until) return;
    const remaining = new Date(member.restricted_until).getTime() - Date.now();
    const timer = window.setTimeout(() => { void load(); }, Math.max(remaining + 1000, 1000));
    return () => window.clearTimeout(timer);
  }, [member?.status, member?.restricted_until, load]);

  useEffect(() => {
    if (!applicant) return;
    const timer = window.setInterval(() => { void load(); }, 20000);
    return () => window.clearInterval(timer);
  }, [applicant?.id, applicant?.status, load]);


  useEffect(() => {
    const syncSectionFromUrl = () => {
      const requested = new URLSearchParams(window.location.search).get("view");
      const allowed: WorkspaceSection[] = ["overview", "sales", "referrals", "recruit", "community", "payout", "guidelines", "account"];
      setActiveSection(allowed.includes(requested as WorkspaceSection) ? requested as WorkspaceSection : "overview");
    };
    syncSectionFromUrl();
    window.addEventListener("popstate", syncSectionFromUrl);
    return () => window.removeEventListener("popstate", syncSectionFromUrl);
  }, []);

  useEffect(() => {
    const requestedEmail = new URLSearchParams(window.location.search).get("email");
    if (requestedEmail) setEmail(requestedEmail.trim().toLowerCase());
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setLoading(false);
        setError("");
        setNotice("");
      }
      if (event === "SIGNED_IN") {
        signInAttemptedRef.current = true;
        window.setTimeout(() => {
          setLoading(true);
          void load();
        }, 0);
      }
    });
    return () => subscription.unsubscribe();
  }, [load]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (signInError) {
      const code = (signInError as { code?: string }).code;
      setError(
        code === "email_not_confirmed" || signInError.message.toLowerCase().includes("email not confirmed")
          ? "Please confirm your email address using the verification link sent after registration. Check your spam folder if needed."
          : code === "invalid_credentials"
            ? "The email address or password is incorrect. Check your details or reset your password."
            : "We could not sign you in. Please try again or contact the programme team."
      );
      setBusy(false);
      return;
    }
    signInAttemptedRef.current = true;
    setLoading(true);
    await load();
    setBusy(false);
  }

  async function sendApplicantSignInLink() {
    if (!supabase) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Enter the same email address you used on your affiliate application.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const { error: linkError } = await supabase.auth.signInWithOtp({
      email: normalizedEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: window.location.origin + "/affiliate",
      },
    });
    if (linkError) {
      setError("We could not send the secure sign-in email. Please wait a moment and try again. If the problem continues, contact the programme team.");
    } else {
      setNotice("If an application is linked to this email address, a secure status-access link has been sent. Open it from your inbox to view the latest decision. No password is needed. Check your spam folder if it does not arrive.");
    }
    setBusy(false);
  }

  async function completeApplicantSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !applicant || applicant.status !== "approved") return;
    if (applicantPassword.length < 10) {
      setError("Choose a password with at least 10 characters.");
      return;
    }
    if (applicantPassword !== applicantPasswordConfirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || session.user.email?.trim().toLowerCase() !== applicant.email.trim().toLowerCase()) {
      setError("Please sign in again using the same verified email address you used on this application.");
      setBusy(false);
      return;
    }
    const { error: passwordError } = await supabase.auth.updateUser({ password: applicantPassword });
    if (passwordError) {
      setError("We could not save your password. Please try again.");
      setBusy(false);
      return;
    }
    const { error: activationError } = await supabase.rpc("affiliate_program_activate_own_application");
    if (activationError) {
      setError("Your password has been saved, but we could not finish activating your affiliate account. Please try again or contact the programme team.");
      setBusy(false);
      return;
    }
    setApplicantPassword("");
    setApplicantPasswordConfirm("");
    setApplicant(null);
    setLoading(true);
    await load();
    setNotice("Your password is set and your affiliate dashboard is now active.");
    setBusy(false);
  }

  async function signInWithAffiliatePasskey() {
    if (!supabase) return;
    if (typeof window === "undefined" || !window.isSecureContext || !("PublicKeyCredential" in window)) {
      setError("This browser or device does not support passkey sign-in here. Please use your email and password.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data, error: passkeySignInError } = await supabase.auth.signInWithPasskey();
      if (passkeySignInError) {
        const code = (passkeySignInError as { code?: string }).code;
        setError(
          code === "passkey_disabled"
            ? "Fingerprint/passkey sign-in has not been enabled yet. Please use your email and password for now."
            : code === "email_not_confirmed"
              ? "Please confirm your email address before using passkey sign-in."
              : "We could not verify this passkey. Try again or use your email and password."
        );
        return;
      }
      if (!data.user) {
        setError("We could not confirm the passkey sign-in. Please try again.");
        return;
      }
      signInAttemptedRef.current = true;
      setLoading(true);
      await load();
    } catch {
      setError("The passkey request was cancelled or could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function registerAffiliatePasskey() {
    if (!supabase) return;
    if (typeof window === "undefined" || !window.isSecureContext || !("PublicKeyCredential" in window)) {
      setPasskeyError("This browser or device does not support passkey registration here. Use a recent browser on a secure HTTPS connection.");
      return;
    }
    setPasskeyBusy(true);
    setPasskeyError("");
    setPasskeyNotice("");
    try {
      const { data, error: registerError } = await supabase.auth.registerPasskey();
      if (registerError) {
        const code = (registerError as { code?: string }).code;
        setPasskeyError(
          code === "passkey_disabled"
            ? "Passkey sign-in has not been enabled for eCuisinefoods yet. The programme team must enable it in Supabase Authentication settings first."
            : code === "webauthn_credential_exists"
              ? "This passkey is already registered to your account."
              : "We could not add this device. Please try again or use another supported device."
        );
        return;
      }
      setPasskeyNotice(data && data.friendly_name
        ? data.friendly_name + " was added to your account."
        : "This device's passkey was added to your account.");
      await loadAffiliatePasskeys();
    } catch {
      setPasskeyError("The device verification was cancelled or could not be completed. Please try again.");
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function removeAffiliatePasskey(passkeyId: string) {
    if (!supabase) return;
    const selectedPasskey = affiliatePasskeys.find(passkey => passkey.id === passkeyId);
    const passkeyLabel = selectedPasskey?.friendly_name || "this passkey";
    if (!window.confirm("Remove " + passkeyLabel + " from your affiliate account? You will no longer be able to sign in with it.")) return;
    setPasskeyBusy(true);
    setPasskeyError("");
    setPasskeyNotice("");
    try {
      const { error: deleteError } = await supabase.auth.passkey.delete({ passkeyId });
      if (deleteError) {
        setPasskeyError("We could not remove this passkey. Please try again.");
        return;
      }
      setAffiliatePasskeys(current => current.filter(passkey => passkey.id !== passkeyId));
      setPasskeyNotice("The passkey was removed from your account.");
    } catch {
      setPasskeyError("We could not remove this passkey. Please try again.");
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function updateRecoveredPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setError("");
    setNotice("");
    if (recoveryPassword.length < 8) {
      setError("Please choose a password with at least 8 characters.");
      return;
    }
    if (recoveryPassword !== recoveryConfirm) {
      setError("Your passwords do not match.");
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: recoveryPassword });
    if (updateError) {
      setError("We could not update your password. The reset link may have expired. Please request a new one.");
      setBusy(false);
      return;
    }
    await supabase.auth.signOut();
    setRecoveryMode(false);
    setRecoveryPassword("");
    setRecoveryConfirm("");
    setPassword("");
    setNotice("Your password has been updated. You can now sign in with your new password.");
    setMember(null);
    setLoading(false);
    setBusy(false);
  }

  async function submitSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selected) return;
    const units = Number(quantity);
    const cataloguePrice = Number(selected.price);
    if (!Number.isInteger(units) || units < 1 || !Number.isFinite(cataloguePrice) || cataloguePrice <= 0) {
      setError("Select a product pack and enter a valid whole-number quantity.");
      return;
    }
    if (!receiptFile || !stockSource) {
      setError("Choose a confirmed stock source and upload the customer payment receipt.");
      return;
    }
    const receiptExtension = receiptFile.name.split(".").pop()?.toLowerCase() || "";
    const isSupportedReceipt = receiptFile.type.startsWith("image/") || receiptFile.type === "application/pdf" ||
      ["jpg", "jpeg", "png", "webp", "heic", "heif", "avif", "gif", "pdf"].includes(receiptExtension);
    if (!isSupportedReceipt) {
      setError("Upload a screenshot, image or PDF receipt.");
      return;
    }
    if (receiptFile.size > 10 * 1024 * 1024) {
      setError("The payment receipt must be 10 MB or smaller.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setError("Please sign in again.");
      setBusy(false);
      return;
    }
    const safeName = receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const evidencePath = session.user.id + "/" + Date.now() + "-" + safeName;
    const { error: uploadError } = await supabase.storage
      .from("affiliate-sale-evidence")
      .upload(evidencePath, receiptFile, { upsert: false, contentType: receiptFile.type || "application/octet-stream" });

    if (uploadError) {
      setError("Receipt upload failed: " + uploadError.message + ". Please try again with an image or PDF under 10 MB.");
      setBusy(false);
      return;
    }

    const { error: submitError } = await supabase.rpc("affiliate_program_submit_sale", {
      p_sale_date: saleDate,
      p_payment_status: "paid",
      p_payment_reference: null,
      p_payment_evidence_url: evidencePath,
      p_submitted_note: null,
      p_stock_received_from: stockSource,
      p_items: [{
        product_id: selected.productId,
        variant_id: selected.id,
        quantity: units,
        unit_selling_price: cataloguePrice,
      }],
    });

    if (submitError) {
      await supabase.storage.from("affiliate-sale-evidence").remove([evidencePath]);
      setError(submitError.message);
      setBusy(false);
      return;
    }

    setVariantId("");
    setQuantity("1");
    setReceiptFile(null);
    setStockSource("");
    if (receiptInputRef.current) receiptInputRef.current.value = "";
    await load();
    setNotice("Your product sale has been submitted for management verification.");
    openWorkspaceSection("sales");
    setBusy(false);
  }

  function openWorkspaceSection(section: WorkspaceSection) {
    window.history.pushState({}, "", section === "overview" ? "/affiliate" : "/affiliate?view=" + section);
    setActiveSection(section);
    setError("");
    setNotice("");
    setShowDeactivateConfirmation(false);
    setShowReactivateConfirmation(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function signOut() {
    await supabase?.auth.signOut();
    signInAttemptedRef.current = false;
    setMember(null);
    setApplicant(null);
    window.history.replaceState({}, "", "/affiliate");
    setActiveSection("overview");
    setSales([]);
    setLeaderboard([]);
    setNotice("You have signed out.");
  }

  async function deactivateMembership() {
    if (!supabase || !member) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error: deactivateError } = await supabase.rpc("affiliate_program_deactivate_own_account");
    if (deactivateError) {
      setError("We could not deactivate your membership. Please try again or contact the programme team.");
      setBusy(false);
      return;
    }
    const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
    setMember(null);
    setApplicant(null);
    setShowDeactivateConfirmation(false);
    setActiveSection("overview");
    setNotice(signOutError
      ? "Your affiliate membership is inactive. Your programme history has been retained. Please sign out on any other devices."
      : "Your affiliate membership has been deactivated and your sessions have been signed out. Your programme history has been retained. Contact the programme team if you wish to return.");
    setLoading(false);
    setBusy(false);
  }

  async function saveAffiliateName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const normalizedName = profileNameDraft.trim().replace(/\s+/g, " ");
    if (normalizedName.length < 2 || normalizedName.length > 160) {
      setError("Enter a name between 2 and 160 characters.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const { data, error: saveError } = await supabase.rpc("affiliate_program_update_own_name", {
      p_full_name: normalizedName,
    });
    if (saveError) {
      setError(saveError.message);
    } else {
      const savedName = typeof data === "string" ? data : normalizedName;
      setProfileName(savedName);
      setProfileNameDraft(savedName);
      setNotice("Your name has been updated and will appear in the affiliate management roster and leaderboard.");
    }
    setBusy(false);
  }

  async function reactivateMembership() {
    if (!supabase || !member || member.status !== "inactive") return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error: reactivateError } = await supabase.rpc("affiliate_program_reactivate_own_account");
    if (reactivateError) {
      setError(reactivateError.message);
      setBusy(false);
      return;
    }
    setShowReactivateConfirmation(false);
    setLoading(true);
    await load();
    setActiveSection("account");
    setNotice("Your membership is active again. You can continue using your affiliate dashboard.");
    setBusy(false);
  }

  async function savePayout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error: saveError } = await supabase.rpc("affiliate_program_update_own_payout_details", {
      p_bank_name: payoutForm.bank_name.trim(),
      p_account_name: payoutForm.account_name.trim(),
      p_account_number: payoutForm.account_number.trim(),
    });
    if (saveError) {
      setError(saveError.message);
    } else {
      await load();
      setNotice("Your payout details have been securely updated.");
    }
    setBusy(false);
  }

  if (recoveryMode) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
        <section className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 sm:p-8">
          <header className="text-center"><p className="text-[10px] font-black uppercase tracking-[.2em]">Our Affiliate Program</p><p className="mt-1 text-[8px] uppercase tracking-[.18em] text-[#888]">Account security</p></header>
          <h1 className="mt-6 text-center text-xl font-black">Create a new password</h1>
          <form onSubmit={updateRecoveredPassword} className="mt-5 space-y-3">
            <label className="block text-[10px] font-bold text-[#ddd]">New password
              <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={recoveryPassword} onChange={event => setRecoveryPassword(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
            </label>
            <label className="block text-[10px] font-bold text-[#ddd]">Confirm new password
              <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={recoveryConfirm} onChange={event => setRecoveryConfirm(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
            </label>
            {error && <p role="alert" className="rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] text-[#ffcaca]">{error}</p>}
            <button disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-xs font-black text-black disabled:opacity-50">{busy ? <LoaderCircle className="animate-spin" size={14}/> : null}Save new password</button>
          </form>
          <p className="mt-4 text-center text-[9px] text-[#888]">Need help? <a href="mailto:ecuisinefoods@gmail.com" className="font-bold text-white underline">Contact us</a>.</p>
        </section>
      </main>
    );
  }

  if (loading) {
    return <main className="affiliate-loading-page grid min-h-screen place-items-center bg-black text-sm font-semibold text-white"><LoaderCircle className="mr-2 animate-spin"/>Loading affiliate portal…</main>;
  }

  if (applicant) {
    const statusText = applicant.status === "approved"
      ? "Approved · Password setup available"
      : applicant.status === "rejected"
        ? "Application not approved"
        : applicant.status === "withdrawn"
          ? "Application withdrawn"
          : "Application under review";
    return (
      <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
        <section className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 sm:p-7">
          <header className="text-center">
            <p className="text-[15px] font-black tracking-tight text-white">eCuisine Foods</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#888]">Applicant dashboard</p>
          </header>
          <div className="mt-6 rounded-xl border border-[#4a402b] bg-[#11100b] p-3 text-center">
            <p className="text-[10px] font-black text-[#e2c477]">{statusText}</p>
          </div>
          <h1 className="mt-5 text-xl font-black">Hello, {applicant.full_name.split(" ")[0]}.</h1>
          <p className="mt-2 text-[11px] leading-6 text-[#aaa]">
            {applicant.status === "submitted" || applicant.status === "under_review"
              ? "Your application is under review. You can return to this dashboard at any time to check for an update. Once the programme team approves it, your password setup will appear here."
              : applicant.status === "approved"
                ? "Your application has been approved. Set your password below to activate your affiliate membership and open your dashboard."
                : "Your application is not currently approved. Contact the programme team if you need clarification."}
          </p>
          <div className="mt-4 rounded-lg border border-[#303030] bg-black p-3">
            <p className="text-[8px] font-bold uppercase tracking-wide text-[#888]">Application status</p>
            <p className="mt-1 text-xs font-bold text-white">{applicant.status === "submitted" ? "Under review" : label(applicant.status)}</p>
          </div>
          {applicant.status === "approved" ? (
            <form onSubmit={completeApplicantSetup} className="mt-5 space-y-3 rounded-xl border border-[#6a5932] bg-[#151208] p-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[.14em] text-[#d9c187]">Complete your account</p>
                <p className="mt-1 text-[10px] leading-5 text-[#bcb39a]">Choose a password with at least 10 characters. You will use this with your email to sign in next time.</p>
              </div>
              <label className="block text-[10px] font-bold text-[#eee3c8]">Create password
                <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={applicantPassword} onChange={event => setApplicantPassword(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#51472e] bg-black px-3 py-2.5 text-sm text-white"/>
              </label>
              <label className="block text-[10px] font-bold text-[#eee3c8]">Confirm password
                <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={applicantPasswordConfirm} onChange={event => setApplicantPasswordConfirm(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#51472e] bg-black px-3 py-2.5 text-sm text-white"/>
              </label>
              <button type="submit" disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#c8b27c] px-4 py-3 text-xs font-black text-[#151515] disabled:opacity-50">
                {busy ? <LoaderCircle size={14} className="animate-spin"/> : <KeyRound size={14}/>} Set password & activate dashboard
              </button>
            </form>
          ) : null}
          {error ? <p role="alert" className="mt-4 rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] leading-5 text-[#ffcaca]">{error}</p> : null}
          {notice ? <p role="status" className="mt-4 rounded-lg border border-[#315a3d] bg-[#0b170e] p-3 text-[10px] leading-5 text-[#d5f0da]">{notice}</p> : null}
          <button type="button" onClick={() => {setLoading(true);void load();}} disabled={busy} className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#444] px-4 py-2.5 text-[10px] font-bold text-white disabled:opacity-50">
            <RefreshCw size={13}/> Refresh application status
          </button>
          <a href="mailto:ecuisinefoods@gmail.com" className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-[#444] px-4 py-2.5 text-[10px] font-bold text-white">Contact the programme team</a>
          <button onClick={() => void signOut()} className="mt-2 min-h-10 w-full rounded-lg bg-white px-4 py-2.5 text-[10px] font-black text-black">Sign out</button>
        </section>
      </main>
    );
  }

  if (!member) {
    if (applicationStatusMode) {
      return (
        <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
          <section className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 shadow-2xl sm:p-8">
            <header className="text-center">
              <p className="text-[15px] font-black tracking-tight text-white sm:text-lg">eCuisine Foods</p>
              <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#c7ad70]">Affiliate programme</p>
            </header>
            <div className="mt-7 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#6b5930] bg-[#17140d] text-[#e6d5a8]">
                <Mail size={20}/>
              </div>
              <h1 className="mt-4 text-xl font-black text-white sm:text-2xl">Check your application status</h1>
              <p className="mt-2 text-[10px] leading-5 text-[#999]">
                Enter the email address you used when applying. We will send a secure access link to that inbox so you can see your latest application status. You do not need a password.
              </p>
            </div>
            <form onSubmit={event => { event.preventDefault(); void sendApplicantSignInLink(); }} className="mt-6 space-y-3">
              <label className="block text-[10px] font-bold text-[#ddd]">Application email address
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white placeholder:text-[#666]"
                />
              </label>
              {error && <p role="alert" className="rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] leading-5 text-[#ffcaca]">{error}</p>}
              {notice && <p role="status" className="rounded-lg border border-[#315a3d] bg-[#0b170e] p-3 text-[10px] leading-5 text-[#d5f0da]">{notice}</p>}
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#c8b27c] px-4 py-3 text-xs font-black text-[#151515] transition hover:bg-[#ddca98] disabled:opacity-50"
              >
                {busy ? <LoaderCircle className="animate-spin" size={14}/> : <Mail size={14}/>}
                Email me a secure status link
              </button>
            </form>
            <div className="mt-4 rounded-lg border border-[#39352a] bg-[#11100b] p-3 text-[9px] leading-5 text-[#b9ad8f]">
              For your privacy, application details are only shown after you open the secure link sent to your email. If your application is approved, you can create your password from the same page.
            </div>
            <button
              type="button"
              onClick={() => { setApplicationStatusMode(false); setError(""); setNotice(""); }}
              className="mt-4 min-h-10 w-full rounded-lg border border-[#444] px-4 py-2.5 text-[10px] font-bold text-white transition hover:bg-[#171717]"
            >
              Back to affiliate sign in
            </button>
            <p className="mt-4 text-center text-[9px] leading-5 text-[#999]">
              Need help? <a href="mailto:ecuisinefoods@gmail.com" className="font-bold text-white underline underline-offset-2">Contact the programme team</a>.
            </p>
          </section>
        </main>
      );
    }

    return (
      <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
        <section className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 shadow-2xl sm:p-8">
          <header className="text-center">
            <p className="text-[15px] font-black tracking-tight text-white sm:text-lg">eCuisine Foods</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#c7ad70]">Affiliate member access</p>
          </header>
          <div className="mt-7 text-center">
            <h1 className="text-xl font-black text-white sm:text-2xl">Welcome back</h1>
            <p className="mt-2 text-[10px] leading-5 text-[#999]">Sign in to manage your sales, referrals and monthly points.</p>
          </div>
          <form onSubmit={signIn} className="mt-6 space-y-3">
            <label className="block text-[10px] font-bold text-[#ddd]">Email address
              <input required type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
            </label>
            <label className="block text-[10px] font-bold text-[#ddd]">Password
              <input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
            </label>
            <div className="flex justify-end"><Link href="/affiliate/forgot-password" className="text-[10px] font-bold text-[#d5bb7b] underline underline-offset-2">Forgot password?</Link></div>
            {error && <p role="alert" className="rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] leading-5 text-[#ffcaca]">{error}</p>}
            {notice && <p role="status" className="rounded-lg border border-[#315a3d] bg-[#0b170e] p-3 text-[10px] leading-5 text-[#d5f0da]">{notice}</p>}
            <button disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-xs font-black text-black disabled:opacity-50">
              {busy ? <LoaderCircle className="animate-spin" size={14}/> : null} Sign in
            </button>
            <div className="flex items-center gap-3 py-1 text-[8px] font-bold uppercase tracking-[.16em] text-[#777]">
              <span className="h-px flex-1 bg-[#333]"/>
              <span>or use your device</span>
              <span className="h-px flex-1 bg-[#333]"/>
            </div>
            <button type="button" onClick={() => void signInWithAffiliatePasskey()} disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#bca56f] bg-[#17140d] px-4 py-3 text-xs font-black text-[#e6d5a8] transition hover:bg-[#241e11] disabled:opacity-50">
              {busy ? <LoaderCircle className="animate-spin" size={15}/> : <Fingerprint size={17}/>}
              Sign in with fingerprint or passkey
            </button>
            <p className="text-center text-[9px] leading-5 text-[#888]">Use fingerprint, Face ID, Windows Hello or your device screen lock, depending on what your device supports.</p>
          </form>
          <div className="mt-5 border-t border-[#292929] pt-4">
            <p className="text-center text-[10px] font-bold text-[#d8d0bd]">Already applied?</p>
            <p className="mt-1 text-center text-[9px] leading-5 text-[#888]">
              You do not need a password to check your application progress.
            </p>
            <button
              type="button"
              onClick={() => { setApplicationStatusMode(true); setError(""); setNotice(""); setPassword(""); }}
              disabled={busy}
              className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#574a2d] bg-[#14120d] px-4 py-2.5 text-[10px] font-black text-[#e6d5a8] transition hover:border-[#bca56f] hover:bg-[#1c190f] disabled:opacity-50"
            >
              <Mail size={13}/> Check application status
            </button>
          </div>
          <Link href="/affiliates/register" className="mt-4 flex min-h-11 w-full items-center justify-center rounded-lg border border-[#bca56f] bg-[#c8b27c] px-4 py-3 text-xs font-black text-[#151515] transition hover:bg-[#ddca98] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#9ba99e]">
            Create your affiliate account
          </Link>
          <p className="mt-4 text-center text-[9px] leading-5 text-[#999]">Need help? <a href="mailto:ecuisinefoods@gmail.com" className="font-bold text-white underline underline-offset-2">Contact the programme team</a>.</p>
        </section>
      </main>
    );
  }

  if (member.status !== "active") {
    return (
      <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
        <section className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 sm:p-7">
          <header className="text-center">
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-white">Our Affiliate Program</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#888]">Member access</p>
          </header>
          <div className="mt-6 flex justify-center"><ShieldCheck size={28} className="text-[#d7b96f]"/></div>
          <h1 className="mt-3 text-center text-lg font-black">Your access is {label(member.status).toLowerCase()}.</h1>
          <p className="mt-2 text-center text-[10px] leading-5 text-[#b9b9b9]">
            {member.status === "restricted"
              ? "Your affiliate access has been temporarily restricted by programme management. " +
                (member.restricted_until
                  ? "Your restriction is scheduled to end on " + new Date(member.restricted_until).toLocaleString("en-NG", { dateStyle: "long", timeStyle: "short" }) + ". Access will be restored automatically after this time."
                  : "Please contact programme support for the review timeline.")
              : member.status === "banned"
                ? "Your affiliate membership has been permanently banned by programme management. This decision cannot be reversed from the member dashboard. You may contact the programme team to request a review."
                : member.status === "inactive"
                  ? "Your affiliate membership is currently inactive. You can reactivate it here to return to your dashboard. Your previous programme records will remain available."
                  : "Your membership status was set by programme management. This restriction cannot be reversed from the member dashboard. Contact programme support for assistance."}
          </p>
          {(member.status === "restricted" || member.status === "banned") && (
            <div className="mt-4 rounded-xl border border-[#6b5830] bg-[#161209] p-3">
              <p className="text-[9px] font-black uppercase tracking-[.15em] text-[#d7bd78]">
                {member.status === "banned" ? "Permanent account decision" : "Temporary access restriction"}
              </p>
              {member.restriction_reason && <p className="mt-2 text-[10px] leading-5 text-[#e0d9c6]">{member.restriction_reason}</p>}
              {member.restricted_until && <p className="mt-2 text-[9px] text-[#bcae87]">Scheduled end: {new Date(member.restricted_until).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p>}
              <p className="mt-2 text-[9px] leading-5 text-[#a99b75]">This notice and the decision details are also saved in your account history below.</p>
            </div>
          )}


          {member.status === "inactive" && (
            <div className="mt-4 rounded-xl border border-[#315b43] bg-[#0b170e] p-4">
              <p className="text-[11px] font-black text-white">Reactivate your affiliate account</p>
              <p className="mt-1 text-[10px] leading-5 text-[#b5c8b9]">Your membership is inactive. Reactivate it to return to your affiliate dashboard. Your previous sales, referrals and programme history will remain available.</p>
              {!showReactivateConfirmation ? (
                <button type="button" onClick={() => { setShowReactivateConfirmation(true); setError(""); }} className="mt-3 min-h-11 w-full rounded-lg bg-white px-4 py-2.5 text-[11px] font-black text-black">Reactivate my account</button>
              ) : (
                <div className="mt-3 rounded-lg border border-[#49634d] bg-[#08110a] p-3">
                  <p className="text-[10px] font-bold text-white">Confirm that you want to return to the programme?</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => setShowReactivateConfirmation(false)} disabled={busy} className="min-h-10 flex-1 rounded-lg border border-[#444] px-3 py-2 text-[9px] font-bold text-white">Not now</button>
                    <button type="button" onClick={() => void reactivateMembership()} disabled={busy} className="min-h-10 flex-1 rounded-lg bg-white px-3 py-2 text-[9px] font-black text-black disabled:opacity-50">{busy ? <LoaderCircle size={13} className="animate-spin"/> : "Confirm reactivation"}</button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 space-y-2">
            {complianceActions.length ? complianceActions.map(action => (
              <article key={action.id} className="rounded-lg border border-[#333] bg-black p-3">
                <div className="flex flex-wrap justify-between gap-2"><b className="text-[10px] text-white">{label(action.action_type)}</b><span className="text-[8px] text-[#777]">{new Date(action.created_at).toLocaleDateString("en-NG")}</span></div>
                <p className="mt-1.5 text-[10px] leading-5 text-[#aaa]">{action.action_note}</p>
              </article>
            )) : <p className="rounded-lg border border-[#333] bg-black p-3 text-[10px] text-[#999]">No additional management note is available.</p>}
          </div>
          <a href="mailto:ecuisinefoods@gmail.com" className="mt-4 block text-center text-[10px] font-bold text-white underline underline-offset-4">Contact programme support</a>
          <button onClick={() => void signOut()} className="mt-4 min-h-10 w-full rounded-lg border border-[#444] px-4 py-2.5 text-[10px] font-bold text-white">Sign out</button>
        </section>
      </main>
    );
  }

  if (affiliateMaintenance.enabled) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#080909] px-4 py-10 text-white">
        <section className="w-full max-w-lg rounded-3xl border border-[#343434] bg-[#111313] p-6 text-center shadow-2xl sm:p-9">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-[#65552f] bg-[#211c10] text-[#e1c879]">
            <Settings size={25}/>
          </span>
          <p className="mt-6 text-[9px] font-black uppercase tracking-[.22em] text-[#d6bd79]">eCuisine Foods</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Affiliate portal under maintenance</h1>
          <p className="mt-3 text-sm leading-7 text-[#b8bcbc]">{affiliateMaintenance.message}</p>
          <p className="mt-5 rounded-xl border border-[#303434] bg-[#0b0d0d] px-4 py-3 text-[11px] leading-6 text-[#9fa5a2]">
            Your membership and historical records remain safely stored. Please return after the programme team completes its updates.
          </p>
          <a href="mailto:ecuisinefoods@gmail.com?subject=Affiliate%20portal%20maintenance" className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#4c4c4c] px-4 py-3 text-xs font-bold text-white hover:bg-white/[.05]">Contact programme support</a>
          <button onClick={() => void signOut()} className="mt-3 min-h-11 w-full rounded-xl bg-white px-4 py-3 text-xs font-black text-black">Sign out</button>
        </section>
      </main>
    );
  }

  const referralUrl = typeof window !== "undefined"
    ? window.location.origin + "/shop?ref=" + encodeURIComponent(member.affiliate_code)
    : "/shop?ref=" + member.affiliate_code;
  const roleDuties = [
    "Engage genuinely and appropriately with official eCuisine Foods social content.",
    "Share approved WhatsApp status updates and campaign materials as instructed.",
    "Participate constructively and stay responsive in the affiliate WhatsApp group.",
    "Learn current, approved product information and never invent product claims or details.",
    "Engage potential customers honestly, respectfully and professionally.",
    "Follow programme guidance, campaign instructions and updates throughout your membership.",
  ];
  return (
    <main className="affiliate-portal-shell min-h-screen bg-[#050505] pb-10 text-white">
      <div className="mx-auto w-full max-w-5xl px-3 py-3 sm:px-6 sm:py-5">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-[#292929] pb-3">
          <div aria-hidden="true" />
          <div className="text-center">
            <p className="whitespace-nowrap text-[13px] font-black tracking-tight text-white sm:text-sm">eCuisine Foods</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[.2em] text-[#c7ad70]">Affiliate dashboard</p>
          </div>
          <div className="flex items-center justify-end gap-1.5">
            <button type="button" onClick={() => { void refreshDashboard(); }} aria-label="Refresh dashboard" title="Refresh" className="grid h-9 w-9 place-items-center rounded-lg border border-[#373737] bg-[#101010] text-[#ddd] hover:bg-[#1a1a1a]">
              <RefreshCw size={14}/>
            </button>
            <button type="button" onClick={() => void signOut()} aria-label="Sign out" title="Sign out" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#373737] bg-[#101010] px-2.5 text-[10px] font-bold text-[#ddd] hover:bg-[#1a1a1a]">
              <LogOut size={13}/><span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        {activeSection === "overview" && (
          <section className="mt-3 flex min-w-0 items-center gap-2 overflow-hidden rounded-xl border border-[#343434] bg-[#080808] px-2 py-2 shadow-[0_8px_24px_rgba(0,0,0,.2)] sm:px-3" aria-label="Affiliate workspace navigation">
            <div className="hidden shrink-0 items-center gap-1.5 border-r border-[#303030] pr-3 text-[9px] font-black uppercase tracking-[.14em] text-[#c6a969] lg:flex">
              <LayoutDashboard size={13}/> Workspace
            </div>
            <nav className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible" aria-label="Workspace sections">
              <button type="button" onClick={() => openWorkspaceSection("overview")} aria-current="page" title="Overview & standings" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#8f7748] bg-[#211a0d] text-[#f0d99c]"}><LayoutDashboard size={13}/> Overview</button>
              <button type="button" onClick={() => openWorkspaceSection("sales")} title="Record a sale" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#333] bg-[#111] text-[#d5d5d5] hover:border-[#8f7748] hover:bg-[#17130c]"}><ClipboardList size={13}/> Record sale</button>
              <button type="button" onClick={() => openWorkspaceSection("referrals")} title="Customer sales link" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#333] bg-[#111] text-[#d5d5d5] hover:border-[#8f7748] hover:bg-[#17130c]"}><Link2 size={13}/> Sales link</button>
              <button type="button" onClick={() => openWorkspaceSection("recruit")} title="Refer affiliates" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#333] bg-[#111] text-[#d5d5d5] hover:border-[#8f7748] hover:bg-[#17130c]"}><Users size={13}/> Refer affiliates</button>
              <button type="button" onClick={() => openWorkspaceSection("community")} title="WhatsApp & community" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#333] bg-[#111] text-[#d5d5d5] hover:border-[#8f7748] hover:bg-[#17130c]"}><MessageCircle size={13}/> Community</button>
              <button type="button" onClick={() => openWorkspaceSection("guidelines")} title="Programme guide" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#333] bg-[#111] text-[#d5d5d5] hover:border-[#8f7748] hover:bg-[#17130c]"}><BookOpen size={13}/> Guide</button>
              <button type="button" onClick={() => openWorkspaceSection("payout")} title="Payout details" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#333] bg-[#111] text-[#d5d5d5] hover:border-[#8f7748] hover:bg-[#17130c]"}><Wallet size={13}/> Payout</button>
              <button type="button" onClick={() => openWorkspaceSection("account")} title="Account settings" className={"inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[9px] font-bold transition sm:px-3 sm:text-[10px] " + "border-[#333] bg-[#111] text-[#d5d5d5] hover:border-[#8f7748] hover:bg-[#17130c]"}><Settings size={13}/> Account</button>
            </nav>
          </section>
        )}
        {activeSection !== "overview" && (
          <button type="button" onClick={() => openWorkspaceSection("overview")} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#383838] bg-[#101010] px-3.5 text-[10px] font-bold text-[#e5e5e5] transition hover:border-[#b69b61] hover:bg-[#17140e]">
            <span aria-hidden="true">←</span> Return to workspace
          </button>
        )}

        {error && <p role="alert" className="mt-3 rounded-xl border border-[#713b3b] bg-[#190b0b] px-3 py-2.5 text-[11px] leading-5 text-[#ffcaca]">{error}</p>}
        {notice && <p role="status" className="mt-3 rounded-xl border border-[#315a3d] bg-[#0b170e] px-3 py-2.5 text-[11px] leading-5 text-[#d5f0da]">{notice}</p>}

        {activeSection === "overview" && (
          <section className="mt-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#b69b61]">Affiliate programme</p>
                <h1 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">Affiliate leaderboard</h1>
                <p className="mt-1 text-[10px] text-[#999]">{leaderboardSubtitle} · Ranked by verified points.</p>
              </div>
            </div>

            <section className="mt-4 overflow-hidden rounded-2xl border border-[#705a32] bg-[radial-gradient(circle_at_top_right,_rgba(190,158,91,.2),_transparent_50%),#0c0c0c] p-4 shadow-[0_16px_50px_rgba(0,0,0,.3)] sm:p-5" aria-label="Monthly competition tracker">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[.18em] text-[#dfc27f]"><Trophy size={13}/> {monthLabel()} · Monthly competition</p>
                  <h2 className="mt-2 text-base font-black leading-6 text-white sm:text-lg">Who will finish the month at the top?</h2>
                  <p className="mt-1 text-[10px] leading-5 text-[#aaa]">The affiliate with the highest verified points leads when the month closes. The tracker uses Nigeria time.</p>
                </div>
                <span className="rounded-full border border-[#5b4b2d] bg-[#17130c] px-3 py-1.5 text-[8px] font-black uppercase tracking-wide text-[#e0c783]">Live monthly tracker</span>
              </div>

              <div className="mt-4 rounded-xl border border-[#4b402b] bg-[#080808] p-3.5">
                {competitionClock.closed ? (
                  <div className="flex items-center gap-2 text-sm font-black text-[#e4c77f]"><Clock3 size={17}/> Competition closed for this month</div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[9px] font-black uppercase tracking-[.16em] text-[#cbb67e]">Competition closes in</p>
                      <p className="text-[8px] font-semibold text-[#8f8f8f]">11:59 p.m. · Lagos time</p>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2">
                      {[
                        { value: competitionClock.days, unit: "Days" },
                        { value: competitionClock.hours, unit: "Hours" },
                        { value: competitionClock.minutes, unit: "Minutes" },
                      ].map(item => (
                        <div key={item.unit} className="rounded-lg border border-[#403724] bg-[#13110c] px-2 py-3 text-center">
                          <p className="text-2xl font-black tabular-nums leading-none text-[#e6ca84] sm:text-3xl">{String(item.value).padStart(2,"0")}</p>
                          <p className="mt-1.5 text-[8px] font-bold uppercase tracking-[.14em] text-[#a89a77]">{item.unit}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[#303030] bg-[#101010] px-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#999]">Current leader</p>
                    <p className="mt-1 truncate text-sm font-black text-white">{monthlyLeader?.display_name || "No points recorded yet"}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xl font-black tabular-nums text-[#e5c87e]">{monthlyLeader?.points_total ?? 0}</p>
                    <p className="text-[8px] font-bold uppercase tracking-wide text-[#999]">Total points</p>
                  </div>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[#303030] bg-[#101010] px-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#999]">Your monthly position</p>
                    <p className="mt-1 text-sm font-black text-white">{ownMonthlyRow ? "Rank " + ownMonthlyRow.rank_position : "Not ranked yet"}</p>
                  </div>
                  <p className="shrink-0 text-lg font-black tabular-nums text-[#e5c87e]">{ownMonthlyRow?.points_total ?? 0} pts</p>
                </div>
              </div>

              <section className="mt-3 rounded-xl border border-[#50452f] bg-[#090909] p-3.5" aria-label="Monthly competition commentator">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#5c4b2e] bg-[#1b160c] text-[#e2c47d]"><MessageCircle size={16}/></span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-[.15em] text-[#dfc27f]">Competition commentator</p>
                      <p className="mt-1 text-[9px] leading-4 text-[#999]">Written race updates based on the live verified standings.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-expanded={commentatorOpen}
                    onClick={() => {
                      if (!commentatorOpen) {
                        setCommentatorIndex(0);
                        setCommentatorOpen(true);
                      } else {
                        setCommentatorIndex(index => (index + 1) % commentatorLines.length);
                      }
                    }}
                    className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#6a5834] bg-[#20190d] px-3 py-2 text-[9px] font-black text-[#ecd69f] transition hover:bg-[#30230f]"
                  >
                    <MessageCircle size={12}/>{commentatorOpen ? "Next race update" : "Read commentator"}
                  </button>
                </div>
                {commentatorOpen ? (
                  <div className="mt-3 rounded-lg border border-[#3d3526] bg-[#12100b] px-3.5 py-3" role="status" aria-live="polite">
                    <p className="text-[10px] font-black uppercase tracking-[.12em] text-[#b89b5c]">From the competition desk</p>
                    <p className="mt-1.5 text-[11px] leading-6 text-[#f0e8d5]">{commentatorMessage}</p>
                    <p className="mt-2 text-[8px] font-semibold text-[#827963]">Monthly competition · Updates when verified standings refresh</p>
                  </div>
                ) : null}
              </section>

              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => { setLeaderboardView("monthly"); void loadLeaderboardView("monthly", benchmarkPeriod); }} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-[#e7d4a2] px-3 py-2 text-[10px] font-black text-[#17130a] transition hover:bg-[#f0dfb2]">View monthly standings</button>
                <button type="button" onClick={() => setPointsGuideOpen(true)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#50452f] px-3 py-2 text-[10px] font-bold text-[#e4d4ae] transition hover:bg-white/[.04]"><Info size={12}/> How monthly points work</button>
              </div>
            </section>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <article className="min-w-0 rounded-xl border border-[#303030] bg-[#0c0c0c] p-3">
                <p className="text-[8px] font-bold uppercase tracking-wide text-[#929292]">Your rank</p>
                <p className="mt-1 text-xl font-black text-white">{ownLeaderboardRow ? "#" + ownLeaderboardRow.rank_position : "—"}</p>
              </article>
              <article className="min-w-0 rounded-xl border border-[#303030] bg-[#0c0c0c] p-3">
                <p className="text-[8px] font-bold uppercase tracking-wide text-[#929292]">Your points</p>
                <p className="mt-1 text-xl font-black text-[#e1c477]">{ownLeaderboardRow?.points_total ?? 0}</p>
              </article>
              <article className="min-w-0 rounded-xl border border-[#303030] bg-[#0c0c0c] p-3">
                <p className="text-[8px] font-bold uppercase tracking-wide text-[#929292]">Sales awaiting review</p>
                <p className="mt-1 text-xl font-black text-white">{pendingSales}</p>
              </article>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#303030] pb-3">
              <div>
                <h2 className="text-xs font-black text-white">
                  {leaderboardView === "monthly" ? "Monthly standings" : leaderboardView === "quarterly" ? "Three-month standings" : "All-time records"}
                </h2>
                <p className="mt-1 text-[9px] text-[#888]">All active affiliates · ranked by points</p>
              </div>
              <span className="text-[9px] font-bold text-[#999]">{leaderboard.length} affiliates</span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-[#303030] bg-[#080808] p-1">
              <button type="button" onClick={() => { setLeaderboardView("monthly"); void loadLeaderboardView("monthly", benchmarkPeriod); }} className={"min-h-10 rounded-lg px-2 text-[9px] font-black transition " + (leaderboardView === "monthly" ? "bg-[#e7d4a2] text-[#17130a]" : "bg-transparent text-[#bdbdbd] hover:bg-[#171717]")}>Monthly</button>
              <button type="button" onClick={() => { setLeaderboardView("quarterly"); void loadLeaderboardView("quarterly", benchmarkPeriod); }} className={"min-h-10 rounded-lg px-2 text-[9px] font-black transition " + (leaderboardView === "quarterly" ? "bg-[#e7d4a2] text-[#17130a]" : "bg-transparent text-[#bdbdbd] hover:bg-[#171717]")}>Quarterly</button>
              <button type="button" onClick={() => { setLeaderboardView("all_time"); void loadLeaderboardView("all_time", benchmarkPeriod); }} className={"min-h-10 rounded-lg px-2 text-[9px] font-black transition " + (leaderboardView === "all_time" ? "bg-[#e7d4a2] text-[#17130a]" : "bg-transparent text-[#bdbdbd] hover:bg-[#171717]")}>All-time</button>
            </div>

            {leaderboardLoading ? (
              <div className="mt-3 flex min-h-28 items-center justify-center gap-2 rounded-xl border border-[#303030] bg-[#090909] text-[10px] text-[#999]"><LoaderCircle size={14} className="animate-spin"/>Loading standings…</div>
            ) : leaderboard.length ? (
              <div className="mt-3 overflow-hidden rounded-xl border border-[#343434] bg-[#090909]">
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed border-collapse text-left">
                    <thead className="bg-[#171717]">
                      <tr className="text-[8px] font-black uppercase tracking-[.06em] text-[#aaa] sm:text-[9px]">
                        <th className="w-[42px] px-1.5 py-3 sm:w-[64px] sm:px-3">Rank</th>
                        <th className="px-1.5 py-3 sm:px-3">Affiliate</th>
                        <th className="w-[54px] px-1 py-3 text-center sm:w-[92px] sm:px-3">Activity</th>
                        <th className="w-[72px] px-1 py-3 text-right sm:w-[112px] sm:px-3">Sales</th>
                        <th className="hidden w-[112px] px-3 py-3 text-center sm:table-cell">New affiliates</th>
                        <th className="hidden w-[100px] px-3 py-3 text-center sm:table-cell">Pack units</th>
                        <th className="w-[70px] px-1.5 py-3 text-right sm:w-[94px] sm:px-3">Total points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map(row => {
                        const isYou = row.affiliate_code === member.affiliate_code;
                        const rankMedal = row.rank_position === 1 ? "🥇" : row.rank_position === 2 ? "🥈" : row.rank_position === 3 ? "🥉" : null;
                        return (
                          <tr key={row.affiliate_code} className={"border-t border-[#292929] transition-colors " + (isYou ? "bg-[#19150c]" : "hover:bg-[#111]")}>
                            <td className="px-1.5 py-3 text-center text-[10px] font-black text-[#d9bd78] sm:px-3 sm:text-xs">
                              {rankMedal ? <span role="img" aria-label={row.rank_position === 1 ? "Gold medal, first place" : row.rank_position === 2 ? "Silver medal, second place" : "Bronze medal, third place"} title={row.rank_position === 1 ? "1st place" : row.rank_position === 2 ? "2nd place" : "3rd place"} className="text-base">{rankMedal}</span> : "#" + row.rank_position}
                            </td>
                            <td className="truncate px-1.5 py-3 text-[9px] font-bold text-white sm:px-3 sm:text-[11px]">{row.display_name}{isYou ? " · You" : ""}</td>
                            <td className="px-1 py-3 text-center text-[9px] font-semibold text-[#ddd] sm:px-3 sm:text-xs">{row.activity_count}</td>
                            <td className="px-1 py-3 text-right text-[8px] font-semibold tabular-nums text-[#ddd] sm:px-3 sm:text-xs">{money(Number(row.approved_sales_amount))}</td>
                            <td className="hidden px-3 py-3 text-center text-xs font-semibold text-[#ddd] sm:table-cell">{row.recruitment_referrals}</td>
                            <td className="hidden px-3 py-3 text-center text-xs font-semibold text-[#ddd] sm:table-cell">{row.approved_units}</td>
                            <td className="px-1.5 py-3 text-right text-[9px] font-black tabular-nums text-[#e3c477] sm:px-3 sm:text-sm">{row.points_total}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-[#343434] p-5 text-center text-[10px] text-[#999]">
                {leaderboardView === "all_time" ? "No all-time records are available yet." : "No qualifying activity has been recorded for this period yet."}
              </p>
            )}
          </section>
        )}

        {pointsGuideOpen && (
          <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-5">
            <section role="dialog" aria-modal="true" aria-labelledby="monthly-points-title" className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#5b4b2d] bg-[#101010] p-4 text-white shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#d4b975]">Monthly scoring guide</p>
                  <h2 id="monthly-points-title" className="mt-1 text-lg font-black">How your monthly points work</h2>
                  <p className="mt-1 text-[10px] leading-5 text-[#aaa]">The monthly leaderboard totals eligible records dated within the calendar month, using Nigeria time.</p>
                </div>
                <button type="button" onClick={() => setPointsGuideOpen(false)} aria-label="Close points guide" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#444] text-[#ddd] hover:bg-white/[.06]"><X size={15}/></button>
              </div>

              <div className="mt-4 space-y-2.5">
                <article className="rounded-xl border border-[#333] bg-[#080808] p-3">
                  <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-black">Verified sales</h3><span className="text-xs font-black text-[#e3c477]">3 points / kg</span></div>
                  <p className="mt-1.5 text-[10px] leading-5 text-[#bbb]">1kg earns 3 points. 500g earns 1.5 points. 250g earns 0.75 points. Points increase with the total weight of eligible packs sold.</p>
                  <p className="mt-2 text-[10px] leading-5 text-[#bbb]"><b className="text-white">Customer sales link:</b> an attributed customer order is credited automatically when the order is marked Completed in the order management dashboard. No reseller sales-form approval is required for this route.</p>
                  <p className="mt-2 text-[10px] leading-5 text-[#bbb]"><b className="text-white">Reseller sales form:</b> your submission remains pending and earns no points until the owner approves it. Approved reseller submissions must be paid and pass the stock check.</p>
                </article>
                <article className="rounded-xl border border-[#333] bg-[#080808] p-3">
                  <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-black">Social media engagement</h3><span className="text-xs font-black text-[#e3c477]">1 point</span></div>
                  <p className="mt-1.5 text-[10px] leading-5 text-[#bbb]">Earn 1 point for each completed, verified social media engagement record.</p>
                </article>
                <article className="rounded-xl border border-[#333] bg-[#080808] p-3">
                  <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-black">WhatsApp status participation</h3><span className="text-xs font-black text-[#e3c477]">1 point</span></div>
                  <p className="mt-1.5 text-[10px] leading-5 text-[#bbb]">Earn 1 point for each completed, verified participation record for approved WhatsApp status activities.</p>
                </article>
                <article className="rounded-xl border border-[#333] bg-[#080808] p-3">
                  <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-black">Affiliate group participation</h3><span className="text-xs font-black text-[#e3c477]">1 point</span></div>
                  <p className="mt-1.5 text-[10px] leading-5 text-[#bbb]">Earn 1 point for each completed, verified participation record in the affiliate group.</p>
                </article>
                <article className="rounded-xl border border-[#333] bg-[#080808] p-3">
                  <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-black">Successful affiliate recruitment</h3><span className="text-xs font-black text-[#e3c477]">1 point</span></div>
                  <p className="mt-1.5 text-[10px] leading-5 text-[#bbb]">A referred applicant earns this point for you only after their application is approved and their affiliate membership is fully activated. Customer purchases are sales referrals, not recruitment referrals.</p>
                </article>
              </div>

              <p className="mt-3 rounded-xl border border-[#5a4a2d] bg-[#19150d] px-3 py-2.5 text-[10px] leading-5 text-[#e3d4ae]">Pending reseller submissions and unverified activities do not add points. The live standings update as eligible records are confirmed.</p>
              <button type="button" onClick={() => setPointsGuideOpen(false)} className="mt-4 min-h-11 w-full rounded-lg bg-white px-4 py-3 text-xs font-black text-black">Done</button>
            </section>
          </div>
        )}

        {activeSection === "sales" && (
          <section className="mt-4 mx-auto max-w-2xl">
            <div className="mb-3">
              <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b69b61]">Product reselling</p>
              <h1 className="mt-1 text-lg font-black text-white">Record a sale</h1>
              <p className="mt-1 text-[10px] leading-5 text-[#999]">Enter the product and quantity, select your stock source and attach the customer’s payment receipt.</p>
            </div>

            <form onSubmit={submitSale} className="space-y-3 rounded-xl border border-[#303030] bg-[#0b0b0b] p-3 sm:p-5">
              <label className="block text-[10px] font-bold text-[#ddd]">Date of sale
                <input type="date" required max={today()} value={saleDate} onChange={event => setSaleDate(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
              </label>
              <div>
                <p className="text-[10px] font-bold text-[#ddd]">Product and pack size</p>
                <p className="mt-1 text-[9px] text-[#888]">Choose the exact pack you sold.</p>
                {products.length ? (
                  <div className="mt-2.5 space-y-3">
                    {products.map(product => (
                      <section key={product.id} className="rounded-xl border border-[#333] bg-[#101010] p-3">
                        <h3 className="mb-2 text-[10px] font-black text-white">{product.name}</h3>
                        <div role="radiogroup" aria-label={product.name + " pack sizes"} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {product.variants.map(variant => {
                            const chosen = variantId === variant.id;
                            return (
                              <button key={variant.id} type="button" role="radio" aria-checked={chosen} onClick={() => setVariantId(variant.id)} className={"flex min-h-[76px] flex-col items-start justify-between rounded-lg border p-3 text-left transition " + (chosen ? "border-[#c9aa68] bg-[linear-gradient(145deg,rgba(193,158,91,.2),rgba(33,27,16,.95))] shadow-[0_0_0_1px_rgba(201,170,104,.18)]" : "border-[#333] bg-[#080808] hover:border-[#6e5a35] hover:bg-[#15120c]")}>
                                <span className="text-[11px] font-black text-white">{variant.pack_size}</span>
                                <span className="flex w-full items-center justify-between gap-2 text-[9px] text-[#aaa]">
                                  <span>{money(Number(variant.price))}</span>
                                  {chosen && <CheckCircle2 size={13} className="shrink-0 text-[#e0c783]"/>}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 rounded-lg border border-dashed border-[#3a3a3a] bg-[#101010] px-3 py-4 text-center text-[10px] text-[#999]">No active product packs are available for selection.</p>
                )}
              </div>
              <label className="block text-[10px] font-bold text-[#ddd]">Quantity sold
                <input required type="number" min="1" step="1" inputMode="numeric" value={quantity} onChange={event => setQuantity(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
              </label>

              <div>
                <p className="text-[10px] font-bold text-[#ddd]">Stock source</p>
                <p className="mt-1 text-[9px] text-[#888]">Choose which confirmed stock you sold from.</p>
                {stockSources.length ? (
                  <div role="radiogroup" aria-label="Stock source" className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {stockSources.map(source => {
                      const chosen = stockSource === source.key;
                      return (
                        <button key={source.key} type="button" role="radio" aria-checked={chosen} onClick={() => setStockSource(source.key)} className={"flex min-h-12 items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left text-[10px] font-bold transition " + (chosen ? "border-[#c9aa68] bg-[linear-gradient(120deg,rgba(193,158,91,.18),rgba(33,27,16,.95))] text-white" : "border-[#333] bg-[#080808] text-[#ccc] hover:border-[#6e5a35] hover:bg-[#15120c]")}>
                          <span>{source.label}</span>
                          {chosen && <CheckCircle2 size={14} className="shrink-0 text-[#e0c783]"/>}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-2 rounded-lg border border-[#6d572c] bg-[#171108] px-3 py-3 text-[10px] leading-5 text-[#e1c477]">A confirmed stock source will appear here once management records your stock transfer.</p>
                )}
              </div>

              <label className="block text-[10px] font-bold text-[#ddd]">Customer payment receipt
                <input ref={receiptInputRef} required type="file" accept="image/*,.pdf,application/pdf" onChange={event => setReceiptFile(event.target.files?.[0] || null)} className="mt-1.5 block min-h-11 w-full rounded-lg border border-[#444] bg-black px-2 py-2 text-[10px] text-[#ccc] file:mr-2 file:rounded-md file:border-0 file:bg-[#242424] file:px-2 file:py-1.5 file:text-[10px] file:font-bold file:text-white"/>
                <span className="mt-1 block text-[9px] font-normal text-[#888]">Phone screenshots and image files (including HEIC/HEIF) or PDF · Maximum 10 MB</span>
              </label>
              <p className="rounded-lg bg-[#141414] px-3 py-2 text-[9px] leading-5 text-[#aaa]">Your sale will remain pending until the team verifies the receipt and stock source. Approved, paid sales earn 3 points per kilogram sold (500g = 1.5 points).</p>
              <button disabled={busy || !selected || !stockSources.length} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-xs font-black text-black disabled:opacity-40">
                {busy ? <LoaderCircle className="animate-spin" size={14}/> : <Send size={14}/>} Submit sale
              </button>
            </form>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-2"><h2 className="text-xs font-black text-white">Recent sales</h2><span className="text-[9px] text-[#888]">{sales.length} records</span></div>
              <div className="mt-2 space-y-2">
                {sales.length ? sales.slice(0, 8).map(sale => (
                  <article key={sale.id} className="rounded-lg border border-[#303030] bg-[#0b0b0b] px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2"><b className="truncate text-[10px] text-white">{sale.sale_number}</b><span className={"shrink-0 rounded-full px-2 py-1 text-[8px] font-black uppercase " + (sale.status === "approved" ? "bg-[#142416] text-[#a8d3a9]" : sale.status === "rejected" ? "bg-[#2b1414] text-[#e9a6a6]" : "bg-[#282111] text-[#e1c477]")}>{label(sale.status)}</span></div>
                    <p className="mt-1 text-[9px] text-[#888]">{new Date(sale.sale_date + "T12:00:00").toLocaleDateString("en-NG")} · {saleItemsText(sale)}</p>
                    {sale.review_note && <p className="mt-1 text-[9px] leading-4 text-[#c7a969]">Team note: {sale.review_note}</p>}
                  </article>
                )) : <p className="rounded-lg border border-dashed border-[#333] p-4 text-center text-[10px] text-[#888]">No sales recorded yet.</p>}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#111] p-2.5"><p className="text-[8px] font-bold uppercase text-[#888]">Approved records</p><p className="mt-1 text-base font-black text-white">{approvedSales}</p></div>
                <div className="rounded-lg bg-[#111] p-2.5"><p className="text-[8px] font-bold uppercase text-[#888]">Awaiting review</p><p className="mt-1 text-base font-black text-[#e1c477]">{pendingSales}</p></div>
              </div>
            </div>
          </section>
        )}

        {activeSection === "referrals" && (
          <section className="mt-4 mx-auto max-w-2xl">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b69b61]">Customer sales</p>
            <h1 className="mt-1 text-lg font-black text-white">Your customer sales link</h1>
            <p className="mt-1 text-[10px] leading-5 text-[#999]">Share this customer sales link with people who may want to order. An attributed order is automatically recorded as your sale when our team marks its status Completed in the order management dashboard. Points are based on pack size: 1kg earns 3 points and 500g earns 1.5 points. Customer purchases do not count as affiliate recruitment referrals.</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[{label:"Clicks",value:referralSummary?.referral_clicks ?? 0},{label:"Customers",value:referralSummary?.attributed_customers ?? 0},{label:"Orders",value:referralSummary?.attributed_orders ?? 0}].map(item=><article key={item.label} className="min-w-0 rounded-lg border border-[#303030] bg-[#0c0c0c] p-2.5 text-center"><p className="text-[8px] font-bold uppercase text-[#888]">{item.label}</p><p className="mt-1 text-lg font-black text-white">{item.value}</p></article>)}
            </div>
            <div className="mt-3 rounded-xl border border-[#343434] bg-[#0b0b0b] p-3">
              <p className="text-[8px] font-black uppercase tracking-[.14em] text-[#999]">Customer sales code</p>
              <div className="mt-1.5 flex items-center justify-between gap-2"><p className="min-w-0 truncate text-base font-black tracking-wider text-white">{member.affiliate_code}</p><button type="button" onClick={() => void navigator.clipboard.writeText(member.affiliate_code)} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#444] px-3 text-[10px] font-bold text-white"><Copy size={12}/>Copy</button></div>
            </div>
            <div className="mt-2 rounded-xl border border-[#343434] bg-[#0b0b0b] p-3">
              <p className="text-[8px] font-black uppercase tracking-[.14em] text-[#999]">Customer sales link</p>
              <p className="mt-2 break-all rounded-lg bg-black p-2.5 text-[10px] leading-5 text-[#ddd]">{referralUrl}</p>
              <button type="button" onClick={() => void navigator.clipboard.writeText(referralUrl)} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-black text-black"><Copy size={13}/>Copy customer sales link</button>
            </div>
          </section>
        )}

        {activeSection === "recruit" && (
          <section className="mt-4 mx-auto max-w-2xl">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b69b61]">Affiliate recruitment</p>
            <h1 className="mt-1 text-lg font-black text-white">Refer other affiliates</h1>
            <p className="mt-1 text-[10px] leading-5 text-[#999]">Share this link with people who would like to join the eCuisine Foods Affiliate Programme. Your referral is counted only after their application is approved and their affiliate membership is activated.</p>
            <article className="mt-3 rounded-xl border border-[#343434] bg-[#0b0b0b] p-4">
              <p className="text-[8px] font-black uppercase tracking-[.14em] text-[#999]">Successful affiliate referrals</p>
              <p className="mt-1 text-2xl font-black text-white">{recruitmentReferralCount}</p>
            </article>
            <article className="mt-3 rounded-xl border border-[#343434] bg-[#0b0b0b] p-3">
              <p className="text-[8px] font-black uppercase tracking-[.14em] text-[#999]">Your affiliate recruitment link</p>
              <p className="mt-2 break-all rounded-lg bg-black p-2.5 text-[10px] leading-5 text-[#ddd]">{typeof window !== "undefined" ? window.location.origin + "/affiliates/guidelines?ref=" + encodeURIComponent(member.affiliate_code) : "/affiliates/guidelines?ref=" + member.affiliate_code}</p>
              <button type="button" onClick={() => void navigator.clipboard.writeText(window.location.origin + "/affiliates/guidelines?ref=" + encodeURIComponent(member.affiliate_code))} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#444] bg-[#171717] px-4 py-2.5 text-xs font-black text-white"><Copy size={13}/>Copy recruitment link</button>
              <a href={"https://wa.me/?text=" + encodeURIComponent("Join the eCuisine Foods Affiliate Programme. Read the guidelines and apply using my referral link: " + (typeof window !== "undefined" ? window.location.origin + "/affiliates/guidelines?ref=" + encodeURIComponent(member.affiliate_code) : "/affiliates/guidelines?ref=" + member.affiliate_code))} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1b6b43] px-4 py-3 text-xs font-black text-white hover:bg-[#247c50]"><MessageCircle size={14}/>Share on WhatsApp</a>
            </article>
          </section>
        )}

        {activeSection === "community" && (
          <section className="mt-4 mx-auto max-w-2xl">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b69b61]">Affiliate community</p>
            <h1 className="mt-1 text-lg font-black text-white">Stay connected</h1>
            <p className="mt-1 text-[10px] leading-5 text-[#999]">Join the official groups and follow the approved programme updates.</p>
            <div className="mt-3 space-y-2">
              {communityLinks.map(link => {
                const Icon = link.platform.toLowerCase() === "instagram" ? Instagram : link.platform.toLowerCase() === "facebook" ? Facebook : MessageCircle;
                return <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#343434] bg-[#0b0b0b] px-3 py-3">
                  <span className="flex min-w-0 items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#171717]"><Icon size={17} className={link.platform.toLowerCase()==="whatsapp" ? "text-[#65d18a]" : "text-[#ddd]"}/></span><span className="min-w-0"><b className="block truncate text-xs text-white">{link.label}</b><span className="text-[9px] text-[#888]">{link.platform}</span></span></span>
                  <ExternalLink size={14} className="shrink-0 text-[#888]"/>
                </a>;
              })}
              {!communityLinks.length && <p className="rounded-xl border border-dashed border-[#333] p-5 text-center text-[10px] text-[#888]">Community links will appear here when the programme team adds them.</p>}
            </div>
          </section>
        )}

        {activeSection === "payout" && (
          <section className="mt-4 mx-auto max-w-2xl">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b69b61]">Private account information</p>
            <h1 className="mt-1 text-lg font-black text-white">Payout details</h1>
            <p className="mt-1 text-[10px] leading-5 text-[#999]">Keep your bank information accurate. Only you can update your details; authorised programme management uses them for payout administration.</p>
            <form onSubmit={savePayout} className="mt-3 space-y-3 rounded-xl border border-[#303030] bg-[#0b0b0b] p-3 sm:p-5">
              <label className="block text-[10px] font-bold text-[#ddd]">Bank name<input required maxLength={100} value={payoutForm.bank_name} onChange={event=>setPayoutForm(value=>({...value,bank_name:event.target.value}))} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/></label>
              <label className="block text-[10px] font-bold text-[#ddd]">Account name<input required maxLength={160} value={payoutForm.account_name} onChange={event=>setPayoutForm(value=>({...value,account_name:event.target.value}))} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/></label>
              <label className="block text-[10px] font-bold text-[#ddd]">10-digit account number<input required inputMode="numeric" pattern="[0-9]{10}" maxLength={10} value={payoutForm.account_number} onChange={event=>setPayoutForm(value=>({...value,account_number:event.target.value.replace(/\\D/g,"").slice(0,10)}))} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/></label>
              <button disabled={busy} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-xs font-black text-black disabled:opacity-50">{busy ? <LoaderCircle size={14} className="animate-spin"/> : <Wallet size={14}/>}Save payout details</button>
              {payout?.updated_at && <p className="text-[9px] text-[#777]">Last updated {new Date(payout.updated_at).toLocaleDateString("en-NG")}</p>}
            </form>
          </section>
        )}

        {activeSection === "guidelines" && (
          <section className="mt-4 mx-auto max-w-2xl">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b69b61]">Programme information</p>
            <h1 className="mt-1 text-lg font-black text-white">Your responsibilities</h1>
            <p className="mt-1 text-[10px] leading-5 text-[#999]">These commitments remain part of your affiliate membership.</p>
            <div className="mt-3 space-y-2">
              {roleDuties.map((duty,index)=><div key={index} className="flex gap-2 rounded-lg border border-[#303030] bg-[#0b0b0b] p-3 text-[10px] leading-5 text-[#ccc]"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#b69b61]"/>{duty}</div>)}
            </div>
            {complianceActions.length > 0 && (
              <div className="mt-3 rounded-xl border border-[#4a3c26] bg-[#100d08] p-3">
                <p className="text-[8px] font-black uppercase tracking-[.16em] text-[#c4a86b]">Latest programme reminder</p>
                <p className="mt-1 text-[10px] leading-5 text-[#ddd]">{complianceActions[0].action_note}</p>
                <p className="mt-1 text-[8px] text-[#888]">{new Date(complianceActions[0].created_at).toLocaleDateString("en-NG")}</p>
              </div>
            )}
          </section>
        )}

        {activeSection === "account" && (
          <section className="mt-4 mx-auto max-w-2xl">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b69b61]">Account settings</p>
            <h1 className="mt-1 text-lg font-black text-white">Profile, membership & access</h1>
            <form onSubmit={saveAffiliateName} className="mt-3 rounded-xl border border-[#303030] bg-[#0b0b0b] p-4">
              <h2 className="text-sm font-black text-white">Your display name</h2>
              <p className="mt-1 text-[9px] leading-5 text-[#999]">This name appears in your affiliate profile, the management roster and the monthly leaderboard.</p>
              <label className="mt-3 block text-[10px] font-bold text-[#ddd]">Full name
                <input required minLength={2} maxLength={160} value={profileNameDraft} onChange={event => setProfileNameDraft(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
              </label>
              <button disabled={busy} className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-[10px] font-black text-black disabled:opacity-50">
                {busy ? <LoaderCircle size={13} className="animate-spin"/> : <Save size={13}/>}Save name
              </button>
              {profileName && <p className="mt-2 text-[9px] text-[#777]">Current saved name: {profileName}</p>}
            </form>
            <article className="mt-3 rounded-xl border border-[#303030] bg-[#0b0b0b] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black text-white">Fingerprint & passkey sign-in</h2>
                  <p className="mt-1 text-[9px] leading-5 text-[#999]">Register this device so you can sign in without entering your password next time.</p>
                </div>
                <Fingerprint size={22} className="shrink-0 text-[#d5bb7b]"/>
              </div>
              <p className="mt-2 text-[9px] leading-5 text-[#aaa]">Your device handles the biometric check. eCuisinefoods does not receive or store your fingerprint or face scan. Depending on your device, it may ask for a fingerprint, Face ID, Windows Hello, a device PIN or another screen-lock method.</p>
              <button type="button" onClick={() => void registerAffiliatePasskey()} disabled={passkeyBusy} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#bca56f] bg-[#c8b27c] px-4 py-2.5 text-[10px] font-black text-[#151515] hover:bg-[#ddca98] disabled:opacity-50">
                {passkeyBusy ? <LoaderCircle size={14} className="animate-spin"/> : <Fingerprint size={15}/>}
                Add this device's fingerprint / passkey
              </button>
              {passkeyError && <p role="alert" className="mt-3 rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[9px] leading-5 text-[#ffcaca]">{passkeyError}</p>}
              {passkeyNotice && <p role="status" className="mt-3 rounded-lg border border-[#315a3d] bg-[#0b170e] p-3 text-[9px] leading-5 text-[#d5f0da]">{passkeyNotice}</p>}
              <div className="mt-4 border-t border-[#303030] pt-3">
                <p className="text-[8px] font-black uppercase tracking-[.14em] text-[#999]">Your registered devices</p>
                {passkeysLoading ? (
                  <p className="mt-3 flex items-center gap-2 text-[9px] text-[#aaa]"><LoaderCircle size={12} className="animate-spin"/>Loading saved passkeys…</p>
                ) : affiliatePasskeys.length ? (
                  <div className="mt-2 space-y-2">
                    {affiliatePasskeys.map(passkey => (
                      <div key={passkey.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#333] bg-black/40 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-bold text-white">{passkey.friendly_name || "Saved passkey"}</p>
                          <p className="mt-1 text-[8px] text-[#888]">Added {new Date(passkey.created_at).toLocaleDateString("en-NG")}{passkey.last_used_at && <> · Last used {new Date(passkey.last_used_at).toLocaleDateString("en-NG")}</>}</p>
                        </div>
                        <button type="button" disabled={passkeyBusy} onClick={() => void removeAffiliatePasskey(passkey.id)} className="min-h-9 rounded-lg border border-[#704040] px-3 py-2 text-[9px] font-bold text-[#f0b6b6] disabled:opacity-50">Remove</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-[9px] leading-5 text-[#888]">No passkeys have been registered yet. Add this device to enable faster sign-in.</p>
                )}
              </div>
            </article>
            <article className="mt-3 rounded-xl border border-[#303030] bg-[#0b0b0b] p-4">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-[8px] font-bold uppercase tracking-wide text-[#888]">Membership status</p><p className="mt-1 text-sm font-black text-white">Active</p></div>
                <span className="rounded-full border border-[#315b43] bg-[#0b170e] px-3 py-1 text-[8px] font-black uppercase tracking-wider text-[#b9e3c4]">Active</span>
              </div>
              <p className="mt-3 text-[10px] leading-5 text-[#aaa]">You can deactivate your affiliate membership whenever you choose. Deactivation immediately ends access to affiliate tools. Your sales, payout and programme history will be retained for business, verification and financial recordkeeping. When you later sign in, you can reactivate this account yourself unless programme management has separately imposed a restriction.</p>
              <p className="mt-2 text-[10px] leading-5 text-[#888]">If you want to permanently erase personal information, contact the programme team so the request can be reviewed against outstanding payments and legal recordkeeping requirements.</p>
              {!showDeactivateConfirmation ? (
                <button type="button" onClick={() => { setShowDeactivateConfirmation(true); setError(""); setNotice(""); }} className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-[#704040] bg-[#180d0d] px-4 py-2.5 text-[10px] font-black text-[#f0b6b6] hover:bg-[#241010] focus-visible:outline-none focus-visible:ring-0">Deactivate my membership</button>
              ) : (
                <div className="mt-4 rounded-lg border border-[#704040] bg-[#150b0b] p-3">
                  <p className="text-[11px] font-black text-white">Are you sure you want to deactivate?</p>
                  <p className="mt-1 text-[9px] leading-5 text-[#bbb]">Your affiliate access will end immediately. You can reactivate a voluntary deactivation yourself from the member-access screen the next time you sign in.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => setShowDeactivateConfirmation(false)} disabled={busy} className="min-h-10 rounded-lg border border-[#444] px-4 py-2 text-[10px] font-bold text-white">Keep my account</button>
                    <button type="button" onClick={() => void deactivateMembership()} disabled={busy} className="min-h-10 rounded-lg bg-white px-4 py-2 text-[10px] font-black text-black disabled:opacity-50">{busy ? <LoaderCircle size={13} className="animate-spin"/> : "Confirm deactivation"}</button>
                  </div>
                </div>
              )}
              <a href="mailto:ecuisinefoods@gmail.com?subject=Affiliate%20account%20deletion%20request" className="mt-4 inline-flex text-[9px] font-bold text-[#ccc] underline underline-offset-2">Request permanent account deletion</a>
            </article>
          </section>
        )}
      </div>
    </main>
  );
}
