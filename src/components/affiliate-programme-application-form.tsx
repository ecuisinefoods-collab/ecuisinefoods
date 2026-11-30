"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LoaderCircle, LockKeyhole, Send, UserRoundCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

const RESPONSIBILITIES_VERSION = "2026-11-v6";
const ACK_KEY = "ecuisine_affiliate_guidelines_ack_2026-11-v6";

export function AffiliateProgrammeApplicationForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [guidelinesVerified, setGuidelinesVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [showAccountLink, setShowAccountLink] = useState(false);
  const [accountPassword, setAccountPassword] = useState("");
  const [accountUserId, setAccountUserId] = useState<string | null>(null);
  const [accountLinked, setAccountLinked] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (sessionStorage.getItem(ACK_KEY) !== "accepted") {
      router.replace("/affiliates/guidelines");
      return;
    }
    setGuidelinesVerified(true);
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user?.id) {
        setAccountUserId(user.id);
        setAccountLinked(true);
        if (user.email) setEmail(user.email);
      }
    });
  }, [router]);

  async function linkExistingAccount() {
    setAccountError("");
    setError("");
    if (!supabase) {
      setAccountError("Account sign-in is temporarily unavailable. Please try again later.");
      return;
    }
    if (!email.trim() || !accountPassword) {
      setAccountError("Enter the email address and password for your existing eCuisine account.");
      return;
    }
    setAccountBusy(true);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: accountPassword
    });
    setAccountBusy(false);
    if (signInError || !data.user?.id) {
      setAccountError("We could not sign you in with those details. Check your email and password and try again.");
      return;
    }
    setAccountUserId(data.user.id);
    setEmail(data.user.email ?? email.trim().toLowerCase());
    setAccountPassword("");
    setAccountLinked(true);
    setShowAccountLink(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (website.trim()) { setSuccess(true); return; }
    if (!guidelinesVerified) {
      setError("Please read and accept the Affiliate Guidelines before submitting.");
      return;
    }
    if (!supabase) {
      setError("Applications are temporarily unavailable. Please try again later.");
      return;
    }

    setBusy(true);
    const normalizedEmail = email.trim().toLowerCase();
    const referral = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
    const referredByCode = referral && /^[A-Z0-9-]{4,24}$/.test(referral) ? referral : null;
    const { error: submitError } = await supabase.from("affiliate_program_applications").insert({
      referred_by_code: referredByCode,
      ...(accountUserId ? { user_id: accountUserId } : {}),
      full_name: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      location: location.trim() || null,
      requested_model: "both",
      responsibilities_accepted: true,
      responsibilities_version: RESPONSIBILITIES_VERSION,
      responsibilities_accepted_at: new Date().toISOString()
    });
    setBusy(false);

    if (submitError) {
      setError("We could not submit your application. Please check your details and try again. If the problem continues, contact ecuisinefoods@gmail.com.");
      return;
    }

    sessionStorage.removeItem(ACK_KEY);
    setSuccess(true);
    setFullName("");
    setEmail("");
    setPhone("");
    setLocation("");
  }

  if (!guidelinesVerified) return null;

  if (success) return (
    <div role="status" className="affiliate-form-success rounded-2xl border border-[#333] !bg-black p-5 shadow-2xl sm:p-8" style={{ backgroundColor: "#000", color: "#fff" }}>
      <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#444] !bg-black text-white"><CheckCircle2 size={22}/></span>
      <h2 className="mt-4 text-xl font-black text-white sm:text-2xl">Your application has been received.</h2>
      <p className="mt-2 text-sm leading-6 text-[#b8b8b8]">Thank you for your interest in the eCuisinefoods Affiliate Programme. Your application will be reviewed by our team. If approved, you will receive the next steps by email.</p>
    </div>
  );

  return (
    <form id="affiliate-registration-form" onSubmit={submit} className="affiliate-form-card rounded-2xl border border-[#303030] !bg-black p-3.5 shadow-[0_24px_70px_rgba(0,0,0,.42)] sm:p-6" style={{ backgroundColor: "#000", color: "#fff", colorScheme: "dark" }}>
      <div className="affiliate-form-details-heading mt-4 rounded-lg border border-[#444] !bg-black px-3.5 py-2.5" style={{ backgroundColor: "#000", color: "#fff" }}>
        <h2 className="text-base font-extrabold text-white sm:text-xl">Your details</h2>
        <p className="mt-1 text-[10px] leading-5 text-[#aaa]">Complete the details below to apply to the programme.</p>
      </div>

      <div className="mt-3 grid gap-x-4 gap-y-2.5 sm:grid-cols-2 sm:gap-y-3">
        <label className="text-[11px] font-semibold text-white sm:text-xs">Full name *
          <input required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Your full name"/>
        </label>
        <label className="text-[11px] font-semibold text-white sm:text-xs">Email address *
          <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} readOnly={accountLinked} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888] read-only:opacity-80" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="you@example.com"/>
        </label>
        <label className="text-[11px] font-semibold text-white sm:text-xs">Phone / WhatsApp *
          <input required type="tel" maxLength={40} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="+234 ..."/>
        </label>
        <label className="text-[11px] font-semibold text-white sm:text-xs">Town / State <span className="font-normal text-[#bdbdbd]">(optional)</span>
          <input maxLength={160} value={location} onChange={e=>setLocation(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="e.g. Jos, Plateau"/>
        </label>
      </div>

      <div className="mt-4 rounded-xl border border-[#3d3d3d] !bg-[#101010] p-3.5" style={{backgroundColor:"#101010",color:"#fff"}}>
        {accountLinked ? (
          <div className="flex items-start gap-2.5">
            <UserRoundCheck size={18} className="mt-0.5 shrink-0 text-[#b7d8bd]"/>
            <div>
              <p className="text-xs font-bold text-white">Your eCuisine account is linked</p>
              <p className="mt-1 text-[11px] leading-5 text-[#bdbdbd]">This application will be connected to your signed-in account. Your existing account and password will remain unchanged.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-2.5">
              <LockKeyhole size={17} className="mt-0.5 shrink-0 text-[#c7b17c]"/>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white">Already have an eCuisine account?</p>
                <p className="mt-1 text-[11px] leading-5 text-[#bdbdbd]">Sign in here to link your existing account to this affiliate application. You do not need to create another account.</p>
              </div>
            </div>
            {!showAccountLink ? (
              <button type="button" onClick={()=>{setShowAccountLink(true);setAccountError("");}} className="mt-3 min-h-9 rounded-full border border-[#666] px-4 text-[11px] font-bold text-white transition hover:bg-[#242424]">Sign in and link account</button>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <label className="text-[10px] font-semibold text-white">Account email
                  <input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-xs font-normal !text-white outline-none placeholder:!text-[#bdbdbd]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Your account email"/>
                </label>
                <label className="text-[10px] font-semibold text-white">Account password
                  <input type="password" autoComplete="current-password" value={accountPassword} onChange={e=>setAccountPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-xs font-normal !text-white outline-none placeholder:!text-[#bdbdbd]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Your password"/>
                </label>
                <button type="button" onClick={linkExistingAccount} disabled={accountBusy} className="min-h-10 rounded-full border border-[#777] bg-[#222] px-4 text-[11px] font-bold text-white disabled:opacity-50">{accountBusy ? "Signing in…" : "Link account"}</button>
                <button type="button" onClick={()=>{setShowAccountLink(false);setAccountPassword("");setAccountError("");}} className="min-h-10 rounded-full px-3 text-[10px] font-semibold text-[#aaa] hover:text-white">Cancel</button>
              </div>
            )}
            {accountError ? <p role="alert" className="mt-2 text-[11px] text-red-300">{accountError}</p> : null}
          </>
        )}
      </div>

      <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label>Leave empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
      {error ? <p role="alert" className="mt-3 rounded-lg border border-red-900 bg-[#2a1111] px-3 py-2.5 text-xs text-red-200">{error}</p> : null}
      <button type="submit" disabled={busy || (showAccountLink && !accountLinked)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#414141] bg-[#111111] px-5 py-2.5 text-xs font-extrabold text-white transition hover:border-[#666] hover:bg-[#1d1d1d] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm">
        {busy ? <><LoaderCircle size={15} className="animate-spin"/> Submitting application…</> : <>Submit application <Send size={14}/></>}
      </button>
    </form>
  );
}
