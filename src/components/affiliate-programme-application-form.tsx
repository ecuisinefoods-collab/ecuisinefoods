"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, LoaderCircle, Send, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

const RESPONSIBILITIES_VERSION = "2026-11-v3";
const responsibilities = [
  ["Social media engagement", "Engage appropriately with official eCuisine Foods posts through thoughtful likes, comments and shares."],
  ["Approved WhatsApp activities", "Participate in approved WhatsApp status-sharing and posting activities using the content provided."],
  ["Affiliate community participation", "Contribute constructively to the affiliate WhatsApp group and stay informed about important updates."],
  ["Product knowledge", "Learn the approved product information so you can communicate accurately and confidently."],
  ["Professional customer engagement", "Approach potential customers respectfully, answer within your knowledge and never make unsupported product claims."],
  ["Campaigns and programme guidance", "Follow programme instructions, approved campaigns, brand guidelines and updates from the team."]
] as const;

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

  if(success) return <div role="status" className="affiliate-form-success rounded-2xl border border-[#333] bg-[#111] p-6 shadow-2xl sm:p-8">
    <span className="grid h-12 w-12 place-items-center rounded-xl border border-[#444] bg-[#1b1b1b] text-white"><CheckCircle2 size={24}/></span>
    <h2 className="mt-4 text-xl font-black text-white sm:text-2xl">Your registration has been received.</h2>
    <p className="mt-3 text-sm leading-7 text-[#b8b8b8]">Thank you for creating your affiliate account. Please check your email to confirm your address. Your registration will remain pending until management reviews and approves it. Account creation does not activate affiliate membership.</p>
    <Link href="/affiliate" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-5 py-3 text-xs font-extrabold text-black transition hover:bg-[#e5e5e5]">Sign in to your affiliate account</Link>
  </div>;

  return <form onSubmit={submit} className="affiliate-form-card rounded-2xl border border-[#303030] bg-[#111] p-4 shadow-[0_24px_70px_rgba(0,0,0,.42)] sm:p-7">
    <section className="affiliate-responsibilities rounded-xl border border-[#303030] bg-[#171717] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#383838] bg-[#202020] text-white"><ShieldCheck size={18}/></span>
        <div>
          <p className="text-[9px] font-extrabold uppercase tracking-[.19em] text-[#aaa]">Please review before applying</p>
          <h2 className="mt-1 text-base font-extrabold text-white sm:text-lg">Affiliate Responsibilities & Commitment</h2>
          <p className="mt-1.5 text-xs leading-5 text-[#aaa]">Being an affiliate involves active participation, responsible communication and following programme guidance.</p>
        </div>
      </div>
      <div className="affiliate-responsibility-grid mt-4 grid gap-3 sm:grid-cols-2">
        {responsibilities.map(([title,description],index)=><div key={title} className="flex gap-2.5 rounded-lg border border-[#292929] bg-[#111] p-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[#444] text-[10px] font-bold text-white">{index+1}</span>
          <div><h3 className="text-xs font-bold text-white">{title}</h3><p className="mt-1 text-[11px] leading-[1.55] text-[#aaa]">{description}</p></div>
        </div>)}
      </div>
    </section>

    <div className="mt-5 border-b border-[#292929] pb-3">
      <h2 className="text-lg font-extrabold text-white sm:text-xl">Your details</h2>
      <p className="mt-1 text-xs leading-5 text-[#a3a3a3]">Enter your information to create your account and submit your application.</p>
    </div>

    <div className="affiliate-registration-fields mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
      <label className="text-xs font-semibold text-[#e5e5e5]">Full name *
        <input required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#414141] bg-[#1c1c1c] px-3.5 py-3 text-sm font-normal text-white outline-none placeholder:text-[#777] focus:border-[#aaa]" placeholder="Your full name"/>
      </label>
      <label className="text-xs font-semibold text-[#e5e5e5]">Email address *
        <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#414141] bg-[#1c1c1c] px-3.5 py-3 text-sm font-normal text-white outline-none placeholder:text-[#777] focus:border-[#aaa]" placeholder="you@example.com"/>
      </label>
      <label className="text-xs font-semibold text-[#e5e5e5]">Phone / WhatsApp *
        <input required type="tel" maxLength={40} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#414141] bg-[#1c1c1c] px-3.5 py-3 text-sm font-normal text-white outline-none placeholder:text-[#777] focus:border-[#aaa]" placeholder="+234 ..."/>
      </label>
      <label className="text-xs font-semibold text-[#e5e5e5]">Town / State <span className="font-normal text-[#888]">(optional)</span>
        <input maxLength={160} value={location} onChange={e=>setLocation(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#414141] bg-[#1c1c1c] px-3.5 py-3 text-sm font-normal text-white outline-none placeholder:text-[#777] focus:border-[#aaa]" placeholder="e.g. Jos, Plateau"/>
      </label>
      <label className="text-xs font-semibold text-[#e5e5e5]">Create password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#414141] bg-[#1c1c1c] px-3.5 py-3 text-sm font-normal text-white outline-none placeholder:text-[#777] focus:border-[#aaa]" placeholder="At least 8 characters"/>
      </label>
      <label className="text-xs font-semibold text-[#e5e5e5]">Confirm password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#414141] bg-[#1c1c1c] px-3.5 py-3 text-sm font-normal text-white outline-none placeholder:text-[#777] focus:border-[#aaa]" placeholder="Enter your password again"/>
      </label>
    </div>

    <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-[#383838] bg-[#191919] p-3.5">
      <input required type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-white"/>
      <span className="text-xs font-medium leading-5 text-[#e5e5e5]">I confirm that I have read, understood and agree to fulfil the affiliate responsibilities and follow eCuisine Foods’ affiliate guidelines and brand standards.</span>
    </label>
    <div className="mt-3 rounded-lg border border-[#383838] bg-[#1b1b1b] px-3.5 py-3">
      <p className="text-[11px] font-bold text-white">Important programme notice</p>
      <p className="mt-1 text-[11px] leading-[1.6] text-[#b5b5b5]">Failure to meet these responsibilities or follow programme guidelines may result in corrective action, suspension or removal from the Affiliate Program.</p>
    </div>
    <p className="mt-2.5 text-[10px] leading-5 text-[#888]">Your acceptance is recorded with the commitment version and date. These responsibilities remain available in your affiliate dashboard.</p>

    <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label>Leave empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
    {error?<p role="alert" className="mt-4 rounded-lg border border-red-900 bg-[#2a1111] px-4 py-3 text-xs text-red-200">{error}</p>:null}
    <button type="submit" disabled={busy||!accepted} className="affiliate-registration-submit mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-white px-5 py-3 text-sm font-extrabold text-black transition hover:bg-[#e6e6e6] disabled:cursor-not-allowed disabled:opacity-45">
      {busy?<><LoaderCircle size={16} className="animate-spin"/> Creating account…</>:<>Create account & register <Send size={15}/></>}
    </button>
  </form>;
}
