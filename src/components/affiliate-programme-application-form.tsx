"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";

const RESPONSIBILITIES_VERSION = "2026-11-v5";
const responsibilitySummary = "Affiliates are expected to engage with our social content, share approved WhatsApp updates, participate in the affiliate community, understand our products, communicate professionally with customers and follow programme guidance.";

export function AffiliateProgrammeApplicationForm() {
  const [fullName,setFullName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [phone,setPhone]=useState("");
  const [location,setLocation]=useState("");
  const [website,setWebsite]=useState("");
  const [accepted,setAccepted]=useState(false);
  const [busy,setBusy]=useState(false);
  const [success,setSuccess]=useState(false);
  const [error,setError]=useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (website.trim()) { setSuccess(true); return; }
    if (!accepted) { setError("Please read and accept the Affiliate Responsibilities & Commitment before submitting."); return; }
    if (!supabase) { setError("Registration is temporarily unavailable. Please email ecuisinefoods@gmail.com."); return; }
    if (password.length < 8) { setError("Please choose a password with at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Your passwords do not match. Please enter the same password in both fields."); return; }
    setBusy(true);
    const {data:authData,error:authError}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{emailRedirectTo:`${window.location.origin}/affiliate`,data:{full_name:fullName.trim()}}});
    if(authError){setBusy(false);setError(authError.message.includes("already registered")?"An account may already exist for this email. Please sign in or reset your password instead.":authError.message);return;}
    if(authData.user?.identities?.length===0){setBusy(false);setError("An account already exists for this email. Please sign in or reset your password.");return;}
    const {error:submitError}=await supabase.from("affiliate_program_applications").insert({
      full_name:fullName.trim(),
      email:email.trim().toLowerCase(),
      phone:phone.trim(),
      location:location.trim() || null,
      requested_model:"both",
      responsibilities_accepted:true,
      responsibilities_version:RESPONSIBILITIES_VERSION,
      responsibilities_accepted_at:new Date().toISOString()
    });
    setBusy(false);
    if(submitError){setError("Your sign-up account may have been created, but we could not complete your affiliate registration. Please contact ecuisinefoods@gmail.com before trying again.");return;}
    setSuccess(true);
    setFullName("");setEmail("");setPassword("");setConfirmPassword("");setPhone("");setLocation("");setAccepted(false);
  }

  if(success) return <div role="status" className="affiliate-form-success rounded-2xl border border-[#333] bg-[#111] p-5 shadow-2xl sm:p-8">
    <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#444] bg-[#1b1b1b] text-white"><CheckCircle2 size={22}/></span>
    <h2 className="mt-4 text-xl font-black text-white sm:text-2xl">Your registration has been received.</h2>
    <p className="mt-2 text-sm leading-6 text-[#b8b8b8]">Please check your email to confirm your address. Your application will remain pending until management reviews and approves it. Creating an account does not activate affiliate membership.</p>
    <Link href="/affiliate" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-5 py-3 text-xs font-extrabold text-black transition hover:bg-[#e5e5e5]">Sign in to your affiliate account</Link>
  </div>;

  return <form onSubmit={submit} className="affiliate-form-card rounded-2xl border border-[#303030] bg-[#111] p-3.5 shadow-[0_24px_70px_rgba(0,0,0,.42)] sm:p-6">
    <section className="affiliate-responsibilities rounded-xl border border-[#303030] bg-[#171717] px-3.5 py-3.5 sm:p-5">
      <h2 className="text-[15px] font-extrabold text-white sm:text-lg">Affiliate responsibilities</h2>
      <p className="mt-1.5 text-[11px] leading-[1.6] text-[#b6b6b6] sm:text-xs">{responsibilitySummary}</p>
    </section>

    <div className="affiliate-registration-details-heading mt-4 rounded-lg border border-[#303030] bg-[#191919] px-3.5 py-2.5">
      <h2 className="text-base font-extrabold text-white sm:text-xl">Your details</h2>
    </div>

    <div className="affiliate-registration-fields mt-3 grid gap-x-4 gap-y-2.5 sm:grid-cols-2 sm:gap-y-3">
      <label className="text-[11px] font-semibold text-white sm:text-xs">Full name *
        <input required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] bg-[#050505] px-3 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white focus:border-[#888]" placeholder="Your full name"/>
      </label>
      <label className="text-[11px] font-semibold text-white sm:text-xs">Email address *
        <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] bg-[#050505] px-3 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white focus:border-[#888]" placeholder="you@example.com"/>
      </label>
      <label className="text-[11px] font-semibold text-white sm:text-xs">Phone / WhatsApp *
        <input required type="tel" maxLength={40} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] bg-[#050505] px-3 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white focus:border-[#888]" placeholder="+234 ..."/>
      </label>
      <label className="text-[11px] font-semibold text-white sm:text-xs">Town / State <span className="font-normal text-[#888]">(optional)</span>
        <input maxLength={160} value={location} onChange={e=>setLocation(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] bg-[#050505] px-3 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white focus:border-[#888]" placeholder="e.g. Jos, Plateau"/>
      </label>
      <label className="text-[11px] font-semibold text-white sm:text-xs">Create password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] bg-[#050505] px-3 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white focus:border-[#888]" placeholder="At least 8 characters"/>
      </label>
      <label className="text-[11px] font-semibold text-white sm:text-xs">Confirm password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] bg-[#050505] px-3 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white focus:border-[#888]" placeholder="Enter password again"/>
      </label>
    </div>

    <label className="affiliate-registration-accept mt-4 flex cursor-pointer items-start rounded-lg border border-[#383838] bg-[#151515] p-3">
      <input required type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-white"/>
      <span className="text-[11px] font-medium leading-[1.55] text-white sm:text-xs">I have read, understood and agree to fulfil these responsibilities and follow eCuisine Foods’ affiliate guidelines.</span>
    </label>
    <div className="affiliate-registration-notice mt-2.5">
      <p className="text-[10px] leading-[1.55] text-[#aaa]"><strong className="font-bold text-white">Please note:</strong> Failure to follow these responsibilities or programme guidelines may lead to corrective action, suspension or removal from the Affiliate Program.</p>
    </div>
    <p className="mt-2 text-[9px] leading-4 text-[#858585]">Your acceptance, including the commitment version and date, will be saved. You can review these responsibilities in your affiliate dashboard.</p>

    <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label>Leave empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
    {error?<p role="alert" className="mt-3 rounded-lg border border-red-900 bg-[#2a1111] px-3 py-2.5 text-xs text-red-200">{error}</p>:null}
    <button type="submit" disabled={busy||!accepted} className="affiliate-registration-submit mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-black transition hover:bg-[#e6e6e6] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm">
      {busy?<><LoaderCircle size={15} className="animate-spin"/> Creating account…</>:<>Create account & register <Send size={14}/></>}
    </button>
  </form>;
}
