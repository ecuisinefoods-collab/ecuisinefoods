"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";

const RESPONSIBILITIES_VERSION = "2026-11-v6";

export function AffiliateProgrammeApplicationForm() {
  const [fullName,setFullName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [phone,setPhone]=useState("");
  const [location,setLocation]=useState("");
  const [website,setWebsite]=useState("");
  const [accepted,setAccepted]=useState(false);
  const [guidelinesVerified,setGuidelinesVerified]=useState(false);
  const router=useRouter();

  useEffect(()=>{
    const acknowledged=sessionStorage.getItem("ecuisine_affiliate_guidelines_ack_2026-11-v6")==="accepted";
    if(!acknowledged){router.replace("/affiliates/guidelines");return;}
    setAccepted(true);
    setGuidelinesVerified(true);
  },[router]);
  const [busy,setBusy]=useState(false);
  const [success,setSuccess]=useState(false);
  const [existingAccountCompleted,setExistingAccountCompleted]=useState(false);
  const [error,setError]=useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (website.trim()) { setSuccess(true); return; }
    if (!accepted) { setError("Please read and accept the Affiliate Guidelines before submitting."); return; }
    if (!supabase) { setError("Registration is temporarily unavailable. Please email ecuisinefoods@gmail.com."); return; }
    if (password.length < 8) { setError("Please choose a password with at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Your passwords do not match. Please enter the same password in both fields."); return; }

    setBusy(true);
    const normalizedEmail = email.trim().toLowerCase();
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { emailRedirectTo: `${window.location.origin}/affiliate`, data: { full_name: fullName.trim() } },
    });

    const existingAccount = Boolean(
      (authError && /already registered|user exists|email exists/i.test(authError.message)) ||
      (!authError && authData.user?.identities?.length === 0)
    );

    if (authError && !existingAccount) {
      setBusy(false);
      setError(authError.message);
      return;
    }

    let linkedUserId: string | null = null;
    if (existingAccount) {
      // Recover the common partial-signup case: Auth created the account, but the
      // application insert failed. Only the account owner can complete this step.
      const { data: signedIn, error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInError || !signedIn.user) {
        setBusy(false);
        setError("This email already has an account, but we could not verify the password. Please use Forgot password on the sign-in page, then return here to complete your application.");
        return;
      }
      linkedUserId = signedIn.user.id;

      const { data: existingApplication, error: lookupError } = await supabase
        .from("affiliate_program_applications")
        .select("id")
        .eq("user_id", linkedUserId)
        .limit(1)
        .maybeSingle();
      if (lookupError) {
        setBusy(false);
        setError("We signed you in, but could not check your application. Please try again or contact ecuisinefoods@gmail.com.");
        return;
      }
      if (existingApplication) {
        setBusy(false);
        setError("An affiliate application is already linked to this account. Please continue through the sign-in page instead of submitting another application.");
        return;
      }
    } else if (!authData.user) {
      setBusy(false);
      setError("We could not create your account. Please try again or contact ecuisinefoods@gmail.com.");
      return;
    }

    const rawReferralCode = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
    const referredByCode = rawReferralCode && /^[A-Z0-9-]{4,24}$/.test(rawReferralCode) ? rawReferralCode : null;
    const { error: submitError } = await supabase.from("affiliate_program_applications").insert({
      ...(linkedUserId ? { user_id: linkedUserId } : {}),
      referred_by_code: referredByCode,
      full_name: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      location: location.trim() || null,
      requested_model: "both",
      responsibilities_accepted: true,
      responsibilities_version: RESPONSIBILITIES_VERSION,
      responsibilities_accepted_at: new Date().toISOString(),
    });
    setBusy(false);
    if (submitError) {
      setError("Your account exists, but we could not save the affiliate application yet. You can safely return here and try again with the same email and password, or contact ecuisinefoods@gmail.com.");
      return;
    }
    setExistingAccountCompleted(Boolean(linkedUserId));
    setSuccess(true);
    sessionStorage.removeItem("ecuisine_affiliate_guidelines_ack_2026-11-v6");
    setFullName(""); setEmail(""); setPassword(""); setConfirmPassword(""); setPhone(""); setLocation(""); setAccepted(false);
  }
  if(!guidelinesVerified) return null;

  if(success) return <div role="status" className="affiliate-form-success rounded-2xl border border-[#333] bg-black p-5 shadow-2xl sm:p-8">
    <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#444] bg-black text-white"><CheckCircle2 size={22}/></span>
    <h2 className="mt-4 text-xl font-black text-white sm:text-2xl">Your registration has been received.</h2>
    <p className="mt-2 text-sm leading-6 text-[#b8b8b8]">{existingAccountCompleted ? "Your existing account has been securely connected to this application. You can now sign in to follow its review status. Application approval is still required before affiliate membership is activated." : "Please check your email to confirm your address. Your application will remain pending until management reviews and approves it. Creating an account does not activate affiliate membership."}</p>
    <Link href="/affiliate" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-5 py-3 text-xs font-extrabold text-black transition hover:bg-[#e5e5e5]">Sign in to your affiliate account</Link>
  </div>;

  return <>
  <form id="affiliate-registration-form" onSubmit={submit} className="affiliate-form-card rounded-2xl border border-[#303030] bg-black p-3.5 shadow-[0_24px_70px_rgba(0,0,0,.42)] sm:p-6">
    <div className="affiliate-registration-details-heading mt-4 rounded-lg border border-[#444] bg-black px-3.5 py-2.5">
      <h2 className="text-base font-extrabold text-white sm:text-xl">Your details</h2>
    </div>

    <div className="affiliate-registration-fields mt-3 grid gap-x-4 gap-y-2.5 sm:grid-cols-2 sm:gap-y-3">
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Full name *
        <input required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Your full name"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Email address *
        <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="you@example.com"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Phone / WhatsApp *
        <input required type="tel" maxLength={40} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="+234 ..."/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Town / State <span className="font-normal text-[#bdbdbd]">(optional)</span>
        <input maxLength={160} value={location} onChange={e=>setLocation(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="e.g. Jos, Plateau"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Create password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="At least 8 characters"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Confirm password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Enter password again"/>
      </label>
    </div>

    <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label>Leave empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
    {error?<p role="alert" className="mt-3 rounded-lg border border-red-900 bg-[#2a1111] px-3 py-2.5 text-xs text-red-200">{error}</p>:null}
    <button type="submit" disabled={busy||!accepted} className="affiliate-registration-submit mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#414141] bg-[#111111] px-5 py-2.5 text-xs font-extrabold text-white transition hover:border-[#666] hover:bg-[#1d1d1d] disabled:cursor-not-allowed disabled:border-[#292929] disabled:bg-[#171717] disabled:text-[#858585] disabled:opacity-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#89978d] sm:text-sm">
      {busy?<><LoaderCircle size={15} className="animate-spin"/> Creating account…</>:<>Create account & register <Send size={14}/></>}
    </button>
  </form>

  </>;
}
