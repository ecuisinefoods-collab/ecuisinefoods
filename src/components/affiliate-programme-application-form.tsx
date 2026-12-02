"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";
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
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (sessionStorage.getItem(ACK_KEY) !== "accepted") {
      router.replace("/affiliates/guidelines");
      return;
    }
    setGuidelinesVerified(true);
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setDuplicateEmail(false);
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
      if (submitError.code === "23505") {
        const { error: duplicateLogError } = await supabase.from("affiliate_program_duplicate_application_attempts").insert({
          full_name: fullName.trim(),
          email: normalizedEmail,
          phone: phone.trim(),
          location: location.trim() || null
        });
        setDuplicateEmail(true);
        setError(duplicateLogError
          ? "You cannot submit this application because this email address has already been used to apply to the eCuisinefoods Affiliate Programme. Each email address can only be used for one application. Your original application remains on record. Please contact ecuisinefoods@gmail.com if you need help."
          : "You cannot submit this application because this email address has already been used to apply to the eCuisinefoods Affiliate Programme. Each email address can only be used for one application. Your repeat attempt has been flagged for admin review, and your original application remains on record. Please contact ecuisinefoods@gmail.com if you need help.");
      } else {
        setError("We could not submit your application. Please check your details and try again. If the problem continues, contact ecuisinefoods@gmail.com.");
      }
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
    <div role="status" className="affiliate-form-success rounded-2xl border border-[#333] bg-black p-5 shadow-2xl sm:p-8">
      <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#444] bg-black text-white"><CheckCircle2 size={22}/></span>
      <h2 className="mt-4 text-xl font-black text-white sm:text-2xl">Your application has been received.</h2>
      <p className="mt-2 text-sm leading-6 text-[#b8b8b8]">Thank you for your interest in the eCuisinefoods Affiliate Programme. Our team will review your application and contact you through the phone or WhatsApp number you provided. If approved, you will receive a secure activation link after the review process.</p>
    </div>
  );

  return (
    <form id="affiliate-registration-form" onSubmit={submit} className="affiliate-form-card rounded-2xl border border-[#303030] bg-black p-3.5 shadow-[0_24px_70px_rgba(0,0,0,.42)] sm:p-6">
      <div className="affiliate-form-details-heading mt-4 rounded-lg border border-[#444] bg-black px-3.5 py-2.5" style={{ backgroundColor: "#000", borderColor: "#444", color: "#fff" }}>
        <h2 className="text-base font-extrabold text-white sm:text-xl">Your details</h2>
        <p className="mt-1 text-[10px] leading-5 text-[#aaa]">Complete this application first. You will create your sign-in password only after your contact details have been verified and your application approved.</p>
      </div>

      <div className="mt-3 grid gap-x-4 gap-y-2.5 sm:grid-cols-2 sm:gap-y-3">
        <label className="text-[11px] font-semibold text-white sm:text-xs">Full name *
          <input required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Your full name"/>
        </label>
        <label className="text-[11px] font-semibold text-white sm:text-xs">Email address *
          <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="you@example.com"/>
        </label>
        <label className="text-[11px] font-semibold text-white sm:text-xs">Phone / WhatsApp *
          <input required type="tel" maxLength={40} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="+234 ..."/>
        </label>
        <label className="text-[11px] font-semibold text-white sm:text-xs">Town / State <span className="font-normal text-[#bdbdbd]">(optional)</span>
          <input maxLength={160} value={location} onChange={e=>setLocation(e.target.value)} className="mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="e.g. Jos, Plateau"/>
        </label>
      </div>

      <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label>Leave empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
      {error ? <p role="alert" className={duplicateEmail ? "mt-3 rounded-lg border border-amber-700/70 bg-amber-950/40 px-3 py-2.5 text-xs leading-5 text-amber-100" : "mt-3 rounded-lg border border-red-900 bg-[#2a1111] px-3 py-2.5 text-xs text-red-200"}>{error}</p> : null}
      <button type="submit" disabled={busy} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#414141] bg-[#111111] px-5 py-2.5 text-xs font-extrabold text-white transition hover:border-[#666] hover:bg-[#1d1d1d] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm">
        {busy ? <><LoaderCircle size={15} className="animate-spin"/> Submitting application…</> : <>Submit application <Send size={14}/></>}
      </button>
    </form>
  );
}
