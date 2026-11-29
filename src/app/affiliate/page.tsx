"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  BadgeCheck, CheckCircle2, ChevronRight, Copy, LoaderCircle, LogOut,
  RefreshCw, Send, ShieldCheck, Trophy, Wallet, MessageCircle, Instagram, Facebook, ExternalLink, Sparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type Member = {
  id: string;
  affiliate_code: string;
  affiliate_model: "reseller" | "commission" | "both";
  level: string;
  status: string;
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
  sale_points: number;
};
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
const saleItemsText = (sale: Sale) =>
  sale.affiliate_program_sale_items?.map(item =>
    (item.products?.[0]?.name || "Product") + " · " +
    (item.product_variants?.[0]?.pack_size || "Pack") + " × " + item.quantity
  ).join(" · ") || "Product details pending";

export default function AffiliatePortalPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");

  const [member, setMember] = useState<Member | null>(null);
  const [applicant, setApplicant] = useState<Application | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [communityLinks, setCommunityLinks] = useState<CommunityLink[]>([]);
  const [monthCountdown, setMonthCountdown] = useState({ days: 0, hours: 0, minutes: 0 });
  const [complianceActions, setComplianceActions] = useState<ComplianceAction[]>([]);
  const [referralSummary, setReferralSummary] = useState<ReferralSummary | null>(null);
  const [payout, setPayout] = useState<Payout>(null);
  const [payoutForm, setPayoutForm] = useState({ bank_name: "", account_name: "", account_number: "" });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState<"leaderboard" | "record">("leaderboard");

  const [saleDate, setSaleDate] = useState(today());
  const [paymentReference, setPaymentReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [stockSource, setStockSource] = useState("");
  const [saleNote, setSaleNote] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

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
          ? "eCuisinefoods"
          : (transfer.source_name || label(transfer.source_type));
        unique.set(key, {
          key,
          label: transfer.source_type === "company" ? name : name + " · " + label(transfer.source_type),
        });
      });
    return Array.from(unique.values());
  }, [transfers]);
  const ownLeaderboardRow = leaderboard.find(row => row.affiliate_code === member?.affiliate_code);
  const verifiedUnits = ownLeaderboardRow?.approved_units ?? 0;
  const pendingSales = sales.filter(sale => sale.status === "pending_verification").length;
  const approvedSales = sales.filter(sale => sale.status === "approved").length;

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

    const { data: currentMember, error: memberError } = await supabase
      .from("affiliate_program_members")
      .select("id,affiliate_code,affiliate_model,level,status,programme_start_date")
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
        await supabase.rpc("claim_ecuisine_affiliate_application");
        const { data: application, error: applicationError } = await supabase
          .from("affiliate_program_applications")
          .select("id,full_name,email,requested_model,status,created_at")
          .eq("user_id", session.user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (applicationError) {
          setError("We could not load your application. Please refresh or contact the programme team.");
          setLoading(false);
          return;
        }
        if (application) {
          setApplicant(application as Application);
          setMember(null);
          setLoading(false);
          return;
        }
      }
      setMember(null);
      setNotice("We could not find an affiliate application linked to this email. Please contact the programme team.");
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

    const [saleResult, transferResult, productResult, leaderboardResult, actionsResult, payoutResult, settingsResult] = await Promise.all([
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
      supabase.from("affiliate_program_portal_settings").select("community_links").eq("id", "default").maybeSingle(),
    ]);

    if (saleResult.error || transferResult.error || productResult.error || leaderboardResult.error || actionsResult.error || settingsResult.error) {
      setError("Some dashboard information could not be loaded. Refresh or contact the programme team.");
    }

    setSales((saleResult.data || []) as unknown as Sale[]);
    setTransfers((transferResult.data || []) as Transfer[]);
    setLeaderboard((leaderboardResult.data || []) as LeaderboardRow[]);
    setCommunityLinks(Array.isArray(settingsResult.data?.community_links) ? settingsResult.data.community_links as CommunityLink[] : []);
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
    const updateCountdown = () => {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Lagos", year: "numeric", month: "numeric" }).formatToParts(new Date());
      const year = Number(parts.find(part => part.type === "year")?.value);
      const month = Number(parts.find(part => part.type === "month")?.value);
      const monthEnd = Date.UTC(year, month, 1) - 60 * 60 * 1000;
      const remaining = Math.max(0, monthEnd - Date.now());
      const totalMinutes = Math.floor(remaining / 60000);
      setMonthCountdown({ days: Math.floor(totalMinutes / 1440), hours: Math.floor((totalMinutes % 1440) / 60), minutes: totalMinutes % 60 });
    };
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 60000);
    return () => window.clearInterval(interval);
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
    });
    return () => subscription.unsubscribe();
  }, []);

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
    setLoading(true);
    await load();
    setBusy(false);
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
      .upload(evidencePath, receiptFile, { upsert: false, contentType: receiptFile.type });

    if (uploadError) {
      setError("Receipt upload failed. Use a JPG, PNG, WEBP or PDF file up to 10 MB.");
      setBusy(false);
      return;
    }

    const { error: submitError } = await supabase.rpc("affiliate_program_submit_sale", {
      p_sale_date: saleDate,
      p_payment_status: "paid",
      p_payment_reference: paymentReference.trim() || null,
      p_payment_evidence_url: evidencePath,
      p_submitted_note: saleNote.trim() || null,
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
    setPaymentReference("");
    setReceiptFile(null);
    setStockSource("");
    setSaleNote("");
    if (receiptInputRef.current) receiptInputRef.current.value = "";
    await load();
    setNotice("Your product sale has been submitted for management verification.");
    setActiveTab("record");
    setBusy(false);
  }

  async function signOut() {
    await supabase?.auth.signOut();
    setMember(null);
    setApplicant(null);
    setSales([]);
    setLeaderboard([]);
    setNotice("You have signed out.");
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
      <main className="affiliate-security-page grid min-h-screen place-items-center bg-black px-4 py-12 text-white">
        <section className="affiliate-security-card w-full max-w-lg rounded-[2rem] border border-[#303030] bg-black p-8 text-white shadow-2xl sm:p-12">
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9b7835]">Affiliate account security</p>
          <h1 className="mt-3 text-3xl font-black">Create a new password</h1>
          <form onSubmit={updateRecoveredPassword} className="mt-8 space-y-4">
            <label className="block text-xs font-bold">New password
              <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={recoveryPassword} onChange={event => setRecoveryPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dce5db] bg-[#fbfcfa] px-4 py-3.5 text-sm font-normal"/>
            </label>
            <label className="block text-xs font-bold">Confirm new password
              <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={recoveryConfirm} onChange={event => setRecoveryConfirm(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dce5db] bg-[#fbfcfa] px-4 py-3.5 text-sm font-normal"/>
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b6849] px-5 py-4 text-sm font-extrabold text-white disabled:opacity-60">
              {busy ? <LoaderCircle className="animate-spin"/> : null} Save new password
            </button>
          </form>
          <p className="mt-5 text-xs text-[#89958a]">Having trouble? <a href="mailto:ecuisinefoods@gmail.com" className="font-bold text-[#236448] underline">Contact our team</a>.</p>
        </section>
      </main>
    );
  }

  if (loading) {
    return <main className="affiliate-loading-page grid min-h-screen place-items-center bg-black text-sm font-semibold text-white"><LoaderCircle className="mr-2 animate-spin"/>Loading affiliate portal…</main>;
  }

  if (applicant) {
    return (
      <main className="affiliate-applicant-page min-h-screen bg-black px-4 py-12 text-white">
        <div className="affiliate-applicant-card mx-auto max-w-3xl overflow-hidden rounded-[2rem] border border-[#303030] bg-black shadow-xl">
          <header className="flex items-center justify-between border-b border-[#e7ece4] px-6 py-5 sm:px-9">
            <div><b className="text-sm">eCuisinefoods</b><p className="text-[10px] font-bold uppercase tracking-widest text-[#849184]">Affiliate programme</p></div>
            <button onClick={() => void signOut()} className="rounded-lg border px-3 py-2 text-xs font-bold">Sign out</button>
          </header>
          <section className="p-7 sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#ead9a9] bg-[#fbf6e8] px-4 py-2 text-xs font-extrabold text-[#8b6a22]">
              <ShieldCheck size={15}/> {applicant.status === "approved" ? "Approved · Setup pending" : applicant.status === "rejected" ? "Application not approved" : applicant.status === "withdrawn" ? "Application withdrawn" : "Awaiting approval"}
            </div>
            <h1 className="mt-5 text-3xl font-black">Welcome, {applicant.full_name.split(" ")[0]}.</h1>
            <h2 className="mt-3 text-xl font-extrabold">{applicant.status === "approved" ? "Your application has been approved." : "Your application is awaiting management review."}</h2>
            <p className="mt-3 text-sm leading-7 text-[#718174]">
              {applicant.status === "submitted" || applicant.status === "under_review"
                ? "Your registration has been received. You can sign in, but sales and referral tools remain locked until your membership is approved and activated."
                : applicant.status === "approved"
                  ? "The programme team is completing your access setup. Your affiliate tools will appear when your membership is activated."
                  : "Your application is not currently approved. Please contact the programme team if you need clarification."}
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#f7f9f5] p-4"><p className="text-[10px] font-black uppercase tracking-widest text-[#899689]">Application status</p><p className="mt-2 text-sm font-extrabold text-[#315b43]">{label(applicant.status)}</p></div>
              <div className="rounded-2xl bg-[#f7f9f5] p-4"><p className="text-[10px] font-black uppercase tracking-widest text-[#899689]">Programme access</p><p className="mt-2 text-sm font-extrabold text-[#315b43]">Reselling & referrals</p></div>
            </div>
            <p className="mt-6 text-xs leading-6 text-[#879487]">Need assistance? <a className="font-bold text-[#236448] underline" href="mailto:ecuisinefoods@gmail.com">Contact the programme team</a>.</p>
          </section>
        </div>
      </main>
    );
  }

  if (!member) {
    return (
      <main className="affiliate-login-page relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-black px-4 py-10 text-white sm:py-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_12%,rgba(201,171,105,.18),transparent_38%),radial-gradient(ellipse_at_88%_88%,rgba(37,105,71,.24),transparent_42%),linear-gradient(135deg,#111b16_0%,#1a2c20_52%,#111a15_100%)]"/>
        <div className="affiliate-login-card relative mx-auto grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-[#c8ad70]/30 bg-[#111b16] shadow-[0_28px_90px_rgba(0,0,0,.48)] lg:grid-cols-[.94fr_1.06fr]">
          <section className="affiliate-login-brand relative isolate overflow-hidden bg-[#111b16] p-8 text-white sm:p-12">
            <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-20 h-72 w-72 rounded-full border border-[#e9cd79]/15"/>
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full border border-[#e9cd79]/15"/>
            <p className="relative inline-flex items-center rounded-full border border-[#e9cd79]/55 bg-[#f1d98d]/10 px-4 py-2 text-[10px] font-black uppercase tracking-[.22em] text-[#f3dc9b] shadow-[0_5px_22px_rgba(0,0,0,.12)]">Our Affiliate Program</p>
            <h1 className="relative mt-9 max-w-md text-4xl font-black leading-[1.08] tracking-[-.045em] sm:text-[2.8rem]">Your sales. Your position. Clear progress.</h1>
            <p className="relative mt-5 max-w-md text-sm leading-7 text-[#d0ded2]">Your dedicated workspace to record product sales, monitor performance and follow your monthly progress.</p>
            <div className="relative mt-10 space-y-4 text-sm text-[#e0e8dd]">
              <p className="flex items-center gap-3"><ShieldCheck className="shrink-0 text-[#e9cd79]"/>Private access for approved affiliates</p>
              <p className="flex items-center gap-3"><BadgeCheck className="shrink-0 text-[#e9cd79]"/>Sales reviewed before they count</p>
              <p className="flex items-center gap-3"><Trophy className="shrink-0 text-[#e9cd79]"/>Monthly leaderboard and progress</p>
            </div>
            <div aria-hidden="true" className="relative mt-12 h-px w-20 bg-gradient-to-r from-[#e9cd79] to-transparent"/>
            <p className="relative mt-4 text-[10px] font-semibold uppercase tracking-[.18em] text-[#c7b783]">Good Food. Better Living.</p>
          </section>
          <section className="affiliate-login-form-panel bg-[#111b16] p-8 text-[#fffaf0] sm:p-12">
                        <p className="mt-7 text-[10px] font-black uppercase tracking-[.2em] text-[#e1c98c]">Member access</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-[#fffaf0]">Welcome back</h2>
            <p className="mt-3 text-sm leading-6 text-[#c4c6c1]">Sign in with the email address and password you registered with.</p>
            <form onSubmit={signIn} className="mt-8 space-y-4">
              <label className="block text-xs font-bold">Email address
                <input required type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dce5db] bg-[#fbfcfa] px-4 py-3.5 text-sm font-normal"/>
              </label>
              <label className="block text-xs font-bold">Password
                <input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dce5db] bg-[#fbfcfa] px-4 py-3.5 text-sm font-normal"/>
              </label>
              <div className="-mt-1 flex justify-end"><Link href="/affiliate/forgot-password" className="text-xs font-bold text-[#236448] underline underline-offset-2">Forgot password?</Link></div>
              {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
              {notice && <p role="status" className="rounded-xl bg-[#edf4e9] p-3 text-xs text-[#315b43]">{notice}</p>}
              <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b6849] px-5 py-4 text-sm font-extrabold text-white disabled:opacity-60">
                {busy ? <LoaderCircle className="animate-spin"/> : null} Sign in
              </button>
            </form>
          </section>
        </div>
      </main>
    );
  }

  if (member.status !== "active") {
    return (
      <main className="affiliate-access-page min-h-screen bg-black px-4 py-12 text-white">
        <div className="affiliate-access-card mx-auto max-w-2xl rounded-3xl border border-[#303030] bg-black p-7 text-white shadow-xl sm:p-9">
          <ShieldCheck size={34} className="text-[#a47e32]"/>
          <h1 className="mt-5 text-2xl font-black">Your affiliate access is currently {label(member.status).toLowerCase()}.</h1>
          <p className="mt-3 text-sm leading-7 text-[#788579]">Your membership status has been changed following programme review. Please read the management notes below and contact the programme team if you need clarification.</p>
          <h2 className="mt-7 font-black">Programme reminders and decisions</h2>
          <div className="mt-3 space-y-2">
            {complianceActions.length ? complianceActions.map(action => (
              <article key={action.id} className="rounded-xl bg-[#f7f9f5] p-4">
                <div className="flex flex-wrap justify-between gap-2"><b className="text-xs">{label(action.action_type)}</b><span className="text-[10px] text-[#879487]">{new Date(action.created_at).toLocaleDateString("en-NG")}</span></div>
                <p className="mt-2 text-xs leading-5 text-[#718174]">{action.action_note}</p>
              </article>
            )) : <p className="rounded-xl bg-[#f7f9f5] p-4 text-xs text-[#879487]">No additional notes have been recorded.</p>}
          </div>
          <p className="mt-5 text-xs leading-6 text-[#788579]">Contact <a className="font-bold text-[#236448] underline" href="mailto:ecuisinefoods@gmail.com">ecuisinefoods@gmail.com</a> for assistance.</p>
          <button onClick={() => void signOut()} className="mt-6 rounded-xl border px-5 py-3 text-xs font-bold">Sign out</button>
        </div>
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
  const opportunityLabel = member.affiliate_model === "both"
    ? "Product reselling + referrals"
    : member.affiliate_model === "reseller"
      ? "Product reselling"
      : "Customer referrals";

  return (
    <main className="affiliate-portal-shell min-h-screen bg-black pb-12 text-white">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e6e7db] bg-[#fffefa] px-4 py-4 shadow-sm sm:px-5">
          <div className="min-w-0">
            <p className="text-lg font-black tracking-tight text-white">eCuisine Foods</p>
            <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[.18em] text-[#8a967f]">Affiliate portal</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-[#dce7d8] bg-[#f2f7ef] px-3 py-2 text-[10px] font-bold text-[#3d6947] sm:inline-flex">
              <BadgeCheck className="mr-1.5" size={13}/>{opportunityLabel}
            </span>
            <button type="button" onClick={() => { setLoading(true); void load(); }} aria-label="Refresh dashboard" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#dce5d9] bg-white px-3 py-2 text-xs font-bold text-[#46654a] hover:bg-[#f7faf4]">
              <RefreshCw size={14}/><span className="hidden sm:inline">Refresh</span>
            </button>
            <button type="button" onClick={() => void signOut()} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#143f2d] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0f3425]">
              <LogOut size={14}/><span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <section className="affiliate-dashboard-intro mb-4 rounded-2xl border border-[#303030] bg-black px-4 py-5 sm:px-6 sm:py-6">
          <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#a9a9a9]">Member workspace</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">Your affiliate workspace</h1>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-[#bdbdbd]">Track your verified sales, follow your monthly position and manage your customer referrals.</p>
        </section>

        <div className="affiliate-code-strip mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#303030] bg-black px-4 py-3 sm:px-5">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[.15em] text-[#8e783e]">Your affiliate code</p>
            <p className="mt-1 text-base font-black tracking-wider text-[#284b35]">{member.affiliate_code}</p>
          </div>
          <button type="button" onClick={() => void navigator.clipboard.writeText(member.affiliate_code)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#ddd8c6] bg-[#fbfaf5] px-3 py-2 text-[10px] font-bold text-[#5f704f] hover:bg-[#f8fbf6]">
            <Copy size={14}/> Copy code
          </button>
        </div>

        {communityLinks.length > 0 && (
          <section className="mb-5 rounded-2xl border border-[#303030] bg-black p-4 sm:p-5">
            <div className="flex items-center gap-2"><MessageCircle size={18} className="text-[#65d18a]"/><div><h2 className="text-sm font-black text-white">Stay connected</h2><p className="mt-1 text-[10px] text-[#aaa]">Join the official affiliate community and follow approved updates.</p></div></div>
            <div className="mt-4 flex flex-wrap gap-2">
              {communityLinks.map(link => {
                const Icon = link.platform.toLowerCase() === "instagram" ? Instagram : link.platform.toLowerCase() === "facebook" ? Facebook : MessageCircle;
                return <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#3b3b3b] bg-[#090909] px-4 py-2.5 text-xs font-bold text-white transition hover:border-[#888]"><Icon size={15} className={link.platform.toLowerCase() === "whatsapp" ? "text-[#65d18a]" : "text-[#ddd]"}/>{link.label}<ExternalLink size={12} className="text-[#888]"/></a>;
              })}
            </div>
          </section>
        )}

        <nav aria-label="Affiliate tasks" className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[#e3e7dc] bg-[#fffefa] p-2 shadow-sm">
          <button type="button" aria-pressed={activeTab === "leaderboard"} onClick={() => setActiveTab("leaderboard")} className={"flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-extrabold transition " + (activeTab === "leaderboard" ? "bg-[#173f2e] text-white shadow-sm" : "text-[#657666] hover:bg-[#f1f5ed]")}>
            <Trophy size={16}/> Leaderboard
          </button>
          <button type="button" aria-pressed={activeTab === "record"} onClick={() => setActiveTab("record")} className={"flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-extrabold transition " + (activeTab === "record" ? "bg-[#173f2e] text-white shadow-sm" : "text-[#657666] hover:bg-[#f1f5ed]")}>
            <Send size={16}/> Sales & referrals
          </button>
        </nav>

        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-[#d6e6d3] bg-[#eef5e9] px-4 py-3 text-xs font-medium text-[#315b43]">{notice}</p>}

        {activeTab === "leaderboard" && (
          <section className="rounded-2xl border border-[#303030] bg-black p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#c2a66a]">Monthly challenge · {monthLabel()}</p>
                <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">Affiliate leaderboard</h1>
                <p className="mt-1 text-xs text-[#aaa]">Earn points through verified activity, successful referrals and completed sales.</p>
              </div>
              <div className="rounded-xl border border-[#3a3325] bg-[#0b0a08] px-4 py-3 text-right">
                <p className="text-[9px] font-black uppercase tracking-[.15em] text-[#c2a66a]">Month ends in</p>
                <p className="mt-1 text-xl font-black tabular-nums text-white">{monthCountdown.days}d {monthCountdown.hours}h {monthCountdown.minutes}m</p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <article className="rounded-xl border border-[#333] bg-[#080808] p-4"><p className="text-[9px] font-bold uppercase tracking-wide text-[#999]">Your current position</p><p className="mt-1 text-3xl font-black text-white">{ownLeaderboardRow ? "#" + ownLeaderboardRow.rank_position : "—"}</p></article>
              <article className="rounded-xl border border-[#333] bg-[#080808] p-4"><p className="text-[9px] font-bold uppercase tracking-wide text-[#999]">Your points this month</p><p className="mt-1 text-3xl font-black text-[#e4c77e]">{ownLeaderboardRow?.points_total ?? 0}</p></article>
              <article className="rounded-xl border border-[#333] bg-[#080808] p-4"><p className="text-[9px] font-bold uppercase tracking-wide text-[#999]">Verified product units</p><p className="mt-1 text-3xl font-black text-white">{verifiedUnits}</p></article>
            </div>
            {ownLeaderboardRow && (
              <div className="mt-4 rounded-xl border border-[#383126] bg-[#090806] p-4">
                <div className="flex items-center gap-2"><Sparkles size={15} className="text-[#e4c77e]"/><h2 className="text-xs font-black text-white">Your points breakdown</h2></div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-[10px] sm:grid-cols-5">
                  {[["Social engagement",ownLeaderboardRow.social_points],["WhatsApp sharing",ownLeaderboardRow.whatsapp_points],["Community",ownLeaderboardRow.community_points],["Referrals",ownLeaderboardRow.referral_points],["Sales",ownLeaderboardRow.sale_points]].map(([name,value])=><div key={String(name)}><p className="text-[#999]">{name}</p><p className="mt-1 text-base font-black text-white">{value}</p></div>)}
                </div>
              </div>
            )}
            <div className="mt-6 flex items-center justify-between gap-3 border-b border-[#303030] pb-3">
              <div><h2 className="text-sm font-black text-white">Top performers</h2><p className="mt-1 text-[10px] text-[#999]">Ranked by total points earned this month.</p></div>
              <span className="text-[10px] font-bold text-[#999]">{leaderboard.length} affiliates</span>
            </div>
            {leaderboard.length >= 1 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {leaderboard.slice(0,3).map(row => (
                  <article key={row.affiliate_code} className={"relative overflow-hidden rounded-2xl border p-4 " + (row.rank_position===1 ? "border-[#8e7138] bg-[#100d06] sm:-translate-y-2" : "border-[#343434] bg-[#080808]")}>
                    <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#c2a66a]">{row.rank_position===1 ? "Champion" : row.rank_position===2 ? "Runner-up" : "Third place"}</p>
                    <div className="mt-3 flex items-center justify-between gap-2"><span className="grid h-10 w-10 place-items-center rounded-full border border-[#62502c] bg-[#171108] text-sm font-black text-[#e4c77e]">#{row.rank_position}</span><Trophy size={20} className="text-[#d5b66e]"/></div>
                    <p className="mt-4 truncate text-base font-black text-white">{row.display_name}{row.affiliate_code===member.affiliate_code ? " · You" : ""}</p>
                    <p className="mt-1 text-[10px] text-[#999]">{row.affiliate_code} · {label(row.level)}</p>
                    <p className="mt-4 text-3xl font-black tabular-nums text-[#e4c77e]">{row.points_total}<span className="ml-1 text-[10px] font-bold text-[#aaa]">pts</span></p>
                    <p className="mt-1 text-[10px] text-[#999]">{row.approved_units} product units · {row.approved_sales_amount.toLocaleString("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0})} verified sales value</p>
                  </article>
                ))}
              </div>
            ) : <p className="mt-4 rounded-xl border border-dashed border-[#333] p-6 text-center text-xs text-[#999]">The monthly leaderboard will appear as qualifying activity is recorded.</p>}
            {leaderboard.length > 3 && (
              <div className="mt-4 overflow-hidden rounded-xl border border-[#303030]">
                {leaderboard.slice(3).map(row => <article key={row.affiliate_code} className={"grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 border-b border-[#252525] px-3 py-3 last:border-0 sm:grid-cols-[44px_minmax(0,1fr)_110px_110px] " + (row.affiliate_code===member.affiliate_code ? "bg-[#111]" : "bg-black")}>
                  <span className="grid h-8 w-8 place-items-center rounded-full border border-[#383838] text-xs font-black text-[#ddd]">#{row.rank_position}</span>
                  <div className="min-w-0"><p className="truncate text-xs font-bold text-white">{row.display_name}{row.affiliate_code===member.affiliate_code ? " · You" : ""}</p><p className="mt-1 text-[9px] text-[#888]">{row.affiliate_code} · {label(row.level)}</p></div>
                  <p className="text-right text-sm font-black text-[#e4c77e]">{row.points_total} pts</p><p className="hidden text-right text-[10px] text-[#999] sm:block">{row.approved_units} units</p>
                </article>)}
              </div>
            )}
            <div className="mt-5 rounded-xl border border-[#2c2c2c] bg-[#080808] p-4">
              <p className="text-xs font-black text-white">Every action counts. Every month is a fresh opportunity.</p>
              <p className="mt-2 text-[10px] leading-6 text-[#aaa]">Earn points by engaging with official social media content, sharing approved WhatsApp updates, contributing to the affiliate community, bringing in new customers and completing verified product sales. Points are calculated from eligible records only. A sale earns points after management approval and full payment confirmation; referral points are awarded for uniquely attributed customers, not clicks. Keep showing up consistently—the next position is always within reach.</p>
              <p className="mt-2 text-[9px] text-[#777]">Pending or rejected sales and unverified activities do not count. Rankings refresh when you refresh your dashboard.</p>
            </div>
          </section>
        )}

        {activeTab === "record" && (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
            <section className="rounded-2xl border border-[#e4e8dd] bg-white p-4 shadow-sm sm:p-6">
              <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#9a7b37]">Product reselling</p>
              <h1 className="mt-1 text-2xl font-black text-[#1c422e]">Record a product sale</h1>
              <p className="mt-1 text-xs leading-5 text-[#879487]">Select what you sold and the quantity. The catalogue price is applied automatically; you do not enter money.</p>

              <form onSubmit={submitSale} className="mt-5 space-y-4">
                <label className="block text-xs font-bold text-[#405443]">Date of sale
                  <input type="date" required max={today()} value={saleDate} onChange={event => setSaleDate(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-3 text-sm"/>
                </label>
                <label className="block text-xs font-bold text-[#405443]">Product and pack size
                  <select required value={variantId} onChange={event => setVariantId(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-3 text-sm">
                    <option value="">Choose a product</option>
                    {products.map(product => (
                      <optgroup key={product.id} label={product.name}>
                        {product.variants.map(variant => <option key={variant.id} value={variant.id}>{product.name} · {variant.pack_size}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label className="block max-w-[220px] text-xs font-bold text-[#405443]">Quantity sold
                  <input required type="number" min="1" step="1" inputMode="numeric" value={quantity} onChange={event => setQuantity(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-3 text-sm"/>
                </label>
                <label className="block text-xs font-bold text-[#405443]">Stock source
                  <select required value={stockSource} onChange={event => setStockSource(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-3 text-sm">
                    <option value="">Choose where this stock came from</option>
                    {stockSources.map(source => <option key={source.key} value={source.key}>{source.label}</option>)}
                  </select>
                  {stockSources.length === 0 && <span className="mt-1.5 block text-[10px] font-normal leading-5 text-[#9b7835]">Your stock source will appear after management confirms the stock transfer.</span>}
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-[#405443]">Payment receipt
                    <input ref={receiptInputRef} required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => setReceiptFile(event.target.files?.[0] || null)} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-xs"/>
                    <span className="mt-1 block text-[10px] font-normal text-[#879487]">Required · JPG, PNG, WEBP or PDF · max. 10 MB</span>
                  </label>
                  <label className="block text-xs font-bold text-[#405443]">Payment reference (optional)
                    <input maxLength={160} value={paymentReference} onChange={event => setPaymentReference(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-3 text-sm"/>
                  </label>
                </div>
                <label className="block text-xs font-bold text-[#405443]">Note (optional)
                  <textarea rows={2} maxLength={600} value={saleNote} onChange={event => setSaleNote(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-3 text-sm"/>
                </label>
                <p className="rounded-xl bg-[#f5f8f2] px-3 py-2.5 text-[10px] leading-5 text-[#66806a]">Sales remain pending until management verifies the product, quantity, payment receipt and stock source.</p>
                <button disabled={busy || !selected || !stockSources.length} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0b6849] px-5 py-3 text-sm font-extrabold text-white disabled:opacity-50">
                  {busy ? <LoaderCircle className="animate-spin" size={15}/> : <Send size={15}/>} Submit product sale
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-[#e4e8dd] bg-white p-4 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div><h2 className="font-black text-[#24452f]">Your recent sales</h2><p className="mt-1 text-[10px] text-[#879487]">The latest submitted records and their review status.</p></div>
                <span className="rounded-full bg-[#f3f6ef] px-3 py-1.5 text-[9px] font-black text-[#617962]">{sales.length} records</span>
              </div>
              <div className="mt-4 space-y-3">
                {sales.length ? sales.slice(0, 8).map(sale => (
                  <article key={sale.id} className="rounded-xl border border-[#edf0e9] bg-[#fbfcfa] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b className="text-xs text-[#31523a]">{sale.sale_number}</b>
                      <span className={"rounded-full px-2.5 py-1 text-[9px] font-black uppercase " + (sale.status === "approved" ? "bg-[#e8f3e5] text-[#3b7247]" : sale.status === "rejected" ? "bg-[#faece9] text-[#a45148]" : "bg-[#f6f1e3] text-[#8b7138]")}>{label(sale.status)}</span>
                    </div>
                    <p className="mt-1 text-[10px] text-[#879487]">{new Date(sale.sale_date + "T12:00:00").toLocaleDateString("en-NG")} · {label(sale.payment_status)}</p>
                    <p className="mt-1 break-words text-[11px] font-semibold leading-5 text-[#56715c]">{saleItemsText(sale)}</p>
                    {sale.review_note && <p className="mt-2 text-[10px] leading-5 text-[#8a6a35]">Management note: {sale.review_note}</p>}
                  </article>
                )) : <p className="rounded-xl bg-[#f7f9f5] p-5 text-center text-xs text-[#879487]">You have not submitted any sales yet.</p>}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#f5f8f2] p-3"><p className="text-[9px] font-bold uppercase text-[#819084]">Approved records</p><p className="mt-1 text-xl font-black text-[#315b43]">{approvedSales}</p></div>
                <div className="rounded-xl bg-[#f5f8f2] p-3"><p className="text-[9px] font-bold uppercase text-[#819084]">Awaiting review</p><p className="mt-1 text-xl font-black text-[#8b7138]">{pendingSales}</p></div>
              </div>
            </section>
          </div>
        )}

        {activeTab === "record" && (
          <section className="rounded-2xl border border-[#e4e8dd] bg-white p-4 shadow-sm sm:p-6">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#9a7b37]">Customer referrals</p>
            <h1 className="mt-1 text-2xl font-black text-[#1c422e]">Your referral tools</h1>
            <p className="mt-1 text-xs leading-5 text-[#879487]">Share your personal code or link. eCuisinefoods handles customer orders, payments and fulfilment.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[{ label: "Referral clicks", value: referralSummary?.referral_clicks ?? 0 }, { label: "Customers referred", value: referralSummary?.attributed_customers ?? 0 }, { label: "Orders attributed", value: referralSummary?.attributed_orders ?? 0 }].map(item => (
                <article key={item.label} className="rounded-xl bg-[#f5f8f2] p-4"><p className="text-[9px] font-black uppercase text-[#819084]">{item.label}</p><p className="mt-1 text-2xl font-black text-[#315b43]">{item.value}</p></article>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-[#e7ece5] p-4">
              <p className="text-[10px] font-bold uppercase text-[#879487]">Your referral code</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3"><b className="text-lg tracking-wider text-[#284b35]">{member.affiliate_code}</b><button type="button" onClick={() => void navigator.clipboard.writeText(member.affiliate_code)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold"><Copy size={14}/>Copy code</button></div>
            </div>
            <div className="mt-3 rounded-xl border border-[#e7ece5] p-4">
              <p className="text-[10px] font-bold uppercase text-[#879487]">Your referral link</p>
              <p className="mt-2 break-all text-xs font-semibold text-[#315b43]">{referralUrl}</p>
              <button type="button" onClick={() => void navigator.clipboard.writeText(referralUrl)} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#0b6849] px-4 py-2.5 text-xs font-bold text-white"><Copy size={14}/>Copy referral link</button>
            </div>
          </section>
        )}

        <section className="mt-5 rounded-2xl border border-[#e4e8dd] bg-[#fffefa] p-4 sm:p-5">
          <div className="flex items-center gap-2"><ShieldCheck size={17} className="text-[#477554]"/><h2 className="text-sm font-black text-[#24452f]">Your programme responsibilities</h2></div>
          <p className="mt-1 text-[10px] leading-5 text-[#879487]">Please uphold these commitments and follow the affiliate guidelines. Violations may result in suspension or a ban from the programme.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {roleDuties.map((duty, index) => <p key={index} className="flex gap-2 rounded-lg bg-[#f6f8f3] p-3 text-[10px] leading-5 text-[#667969]"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#67906a]"/>{duty}</p>)}
          </div>
          {complianceActions.length > 0 && (
            <div className="mt-4 border-t border-[#e8ece4] pt-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-[#8b7138]">Latest programme reminder</p>
              <p className="mt-1 text-[10px] leading-5 text-[#6f7e6f]">{complianceActions[0].action_note}</p>
              <p className="mt-1 text-[9px] text-[#98a195]">{new Date(complianceActions[0].created_at).toLocaleDateString("en-NG")}</p>
            </div>
          )}
        </section>

        <details className="mt-4 rounded-2xl border border-[#e4e8dd] bg-white p-4 shadow-sm sm:p-5">
          <summary className="cursor-pointer list-none text-xs font-extrabold text-[#42694b]">Account and payout details <span className="ml-1 text-[10px] font-normal text-[#899687]">Optional</span></summary>
          <p className="mt-3 text-[10px] leading-5 text-[#879487]">Your bank details are private. Only you can update them; authorised programme management uses them for payout administration.</p>
          <form onSubmit={savePayout} className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-[10px] font-bold text-[#607465]">Bank name
              <input required maxLength={100} value={payoutForm.bank_name} onChange={event => setPayoutForm(value => ({ ...value, bank_name: event.target.value }))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs"/>
            </label>
            <label className="text-[10px] font-bold text-[#607465]">Account name
              <input required maxLength={160} value={payoutForm.account_name} onChange={event => setPayoutForm(value => ({ ...value, account_name: event.target.value }))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs"/>
            </label>
            <label className="text-[10px] font-bold text-[#607465]">10-digit account number
              <input required inputMode="numeric" pattern="[0-9]{10}" maxLength={10} value={payoutForm.account_number} onChange={event => setPayoutForm(value => ({ ...value, account_number: event.target.value.replace(/\D/g, "").slice(0, 10) }))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs"/>
            </label>
            <div className="sm:col-span-3">
              <button disabled={busy} className="min-h-10 rounded-xl bg-[#0b6849] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save payout details"}</button>
              {payout?.updated_at && <span className="ml-3 text-[10px] text-[#879487]">Last updated {new Date(payout.updated_at).toLocaleDateString("en-NG")}</span>}
            </div>
          </form>
        </details>

        <p className="mt-4 text-center text-[9px] leading-5 text-[#9aa294]">Only verified, eligible sales count towards your programme performance. Management reviews all sales and controls approval and payout reconciliation.</p>
      </div>
    </main>
  );
}
