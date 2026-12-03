"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, LoaderCircle, Send } from "lucide-react";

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
  const [accessCredentials, setAccessCredentials] = useState<{ reference: string; accessCode: string } | null>(null);
  const [copied, setCopied] = useState("");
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
    setBusy(true);
    const referral = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
    const referredByCode = referral && /^[A-Z0-9-]{4,24}$/.test(referral) ? referral : null;

    try {
      const response = await fetch("/api/affiliates/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          location,
          referralCode: referredByCode,
          responsibilitiesAccepted: true,
          website
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        setDuplicateEmail(result.duplicate === true);
        setError(result.error || "We could not submit your application. Please check your details and try again.");
        setBusy(false);
        return;
      }

      sessionStorage.removeItem(ACK_KEY);
      if (result.applicationReference && result.accessCode) {
        setAccessCredentials({
          reference: result.applicationReference,
          accessCode: result.accessCode
        });
      }
      setSuccess(true);
    } catch {
      setError("We could not connect to the application service. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!guidelinesVerified) return null;

  if (success) return (
    <div role="status" className="affiliate-form-success rounded-2xl border border-[#333] bg-black p-5 shadow-2xl sm:p-8">
      <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#444] bg-black text-white"><CheckCircle2 size={22}/></span>
      <h2 className="mt-4 text-xl font-black text-white sm:text-2xl">Your application is under review.</h2>
      <p className="mt-2 text-sm leading-6 text-[#b8b8b8]">Your application has been received. You can check its progress directly on the eCuisinefoods Affiliate Programme page. No verification email or sign-in link is required.</p>
      {accessCredentials ? (
        <section className="mt-5 rounded-xl border border-[#6a5932] bg-[#151208] p-4 sm:p-5">
          <p className="text-[10px] font-black uppercase tracking-[.14em] text-[#d9c187]">Save your private access details</p>
          <p className="mt-1 text-[10px] leading-5 text-[#bcb39a]">Keep these details somewhere safe. They will not be emailed or displayed again. You will need both to check your application and create your password after approval.</p>
          <div className="mt-4 rounded-lg border border-[#51472e] bg-black p-3">
            <p className="text-[8px] font-bold uppercase tracking-wide text-[#a99a75]">Application reference</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <strong className="break-all font-mono text-sm tracking-[.08em] text-white">{accessCredentials.reference}</strong>
              <button type="button" onClick={() => { void navigator.clipboard?.writeText(accessCredentials.reference); setCopied("reference"); }} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md border border-[#51472e] px-2.5 text-[9px] font-bold text-[#e5d6ae]"><Copy size={12}/>{copied==="reference"?"Copied":"Copy"}</button>
            </div>
          </div>
          <div className="mt-2 rounded-lg border border-[#51472e] bg-black p-3">
            <p className="text-[8px] font-bold uppercase tracking-wide text-[#a99a75]">Private access code</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <strong className="break-all font-mono text-sm tracking-[.08em] text-white">{accessCredentials.accessCode}</strong>
              <button type="button" onClick={() => { void navigator.clipboard?.writeText(accessCredentials.accessCode); setCopied("code"); }} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md border border-[#51472e] px-2.5 text-[9px] font-bold text-[#e5d6ae]"><Copy size={12}/>{copied==="code"?"Copied":"Copy"}</button>
            </div>
          </div>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText("eCuisinefoods Affiliate Application\\nReference: "+accessCredentials.reference+"\\nPrivate access code: "+accessCredentials.accessCode); setCopied("all"); }} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#c8b27c] px-4 py-2.5 text-[10px] font-black text-[#151515]"><Copy size={13}/>{copied==="all"?"Copied both details":"Copy both details"}</button>
          <p className="mt-3 text-[9px] leading-5 text-[#d6c79f]">Important: anyone with both details may access your application. Do not share them publicly.</p>
        </section>
      ) : (
        <p className="mt-4 rounded-lg border border-[#333] bg-[#101010] p-3 text-xs text-[#aaa]">Your application was received. You can now return to the programme page.</p>
      )}
      {accessCredentials ? (
        <Link href={"/affiliates/status?reference="+encodeURIComponent(accessCredentials.reference)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#c8b27c] px-5 py-3 text-xs font-black text-[#151515] transition hover:bg-[#ddca98]">
          Check application status
        </Link>
      ) : null}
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
