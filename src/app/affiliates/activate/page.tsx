"use client";

import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, LoaderCircle, ShieldCheck } from "lucide-react";

function AffiliateActivationForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password,setPassword] = useState("");
  const [confirmPassword,setConfirmPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [success,setSuccess] = useState(false);
  const [affiliateCode,setAffiliateCode] = useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!token) { setError("This activation link is missing its security token. Please request a new link from the programme team."); return; }
    if (password.length < 10) { setError("Choose a password with at least 10 characters."); return; }
    if (password !== confirmPassword) { setError("The passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/affiliates/activate", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({token,password})
      });
      const result = await response.json();
      if (!response.ok) setError(result.error || "We could not activate your account.");
      else { setAffiliateCode(result.affiliateCode || ""); setSuccess(true); }
    } catch {
      setError("We could not connect to the activation service. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (success) return <section className="rounded-3xl border border-[#dce9dc] bg-white p-7 shadow-xl">
    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#edf4e9] text-[#286342]"><CheckCircle2 size={24}/></span>
    <h1 className="mt-5 text-2xl font-black text-[#203b2b]">Your affiliate account is active.</h1>
    <p className="mt-2 text-sm leading-6 text-[#687968]">Your sign-in account and affiliate membership have been created. You can now sign in to your affiliate dashboard.</p>
    {affiliateCode ? <p className="mt-4 rounded-xl bg-[#f5f7f2] px-4 py-3 text-sm font-bold text-[#315b43]">Your affiliate code: {affiliateCode}</p> : null}
    <Link href="/affiliate" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1d4b34] px-5 py-3 text-sm font-bold text-white">Sign in to affiliate dashboard</Link>
  </section>;

  return <section className="rounded-3xl border border-[#e4e9df] bg-white p-7 shadow-xl sm:p-9">
    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#edf4e9] text-[#315b43]"><ShieldCheck size={24}/></span>
    <p className="mt-5 text-[10px] font-black uppercase tracking-[.18em] text-[#9b7835]">Secure affiliate onboarding</p>
    <h1 className="mt-2 text-2xl font-black text-[#203b2b]">Set your account password</h1>
    <p className="mt-2 text-sm leading-6 text-[#758276]">Your contact details have been verified and your application approved. Create or update your sign-in password to activate your affiliate membership. If you linked an existing eCuisinefoods account, this will also update the password for that account.</p>
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block text-xs font-bold text-[#405443]">New password
        <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcfa] px-4 py-3 text-sm outline-none focus:border-[#4c805b]" placeholder="At least 10 characters"/>
      </label>
      <label className="block text-xs font-bold text-[#405443]">Confirm new password
        <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcfa] px-4 py-3 text-sm outline-none focus:border-[#4c805b]" placeholder="Enter the password again"/>
      </label>
      {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-xs leading-5 text-red-700">{error}</p> : null}
      <button type="submit" disabled={busy || !token} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1d4b34] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin"/> : <ShieldCheck size={16}/>} Activate affiliate account</button>
    </form>
    <p className="mt-4 text-[10px] leading-5 text-[#899487]">This link is single-use and expires after 48 hours. If it has expired, contact the programme team for a new one.</p>
  </section>;
}

export default function AffiliateActivationPage() {
  return <main className="admin-glass-shell grid min-h-screen place-items-center bg-[#f4f6f1] px-4 py-10">
    <div className="w-full max-w-lg">
      <Link href="/" className="mb-5 inline-flex text-xs font-semibold text-[#42694b]">← Back to eCuisinefoods</Link>
      <Suspense fallback={<div className="rounded-3xl bg-white p-8 text-sm text-[#687968]">Loading secure activation…</div>}>
        <AffiliateActivationForm/>
      </Suspense>
    </div>
  </main>;
}
