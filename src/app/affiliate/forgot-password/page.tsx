"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function AffiliateForgotPasswordPage() {
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [sent,setSent]=useState(false);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!supabase){setError("Password recovery is temporarily unavailable. Please contact ecuisinefoods@gmail.com.");return;}
    setBusy(true);setError("");
    const {error:requestError}=await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(),{
      redirectTo:`${window.location.origin}/affiliate`
    });
    setBusy(false);
    if(requestError){setError("We could not send the reset request right now. Please try again or contact ecuisinefoods@gmail.com.");return;}
    setSent(true);
  }

  return <main className="grid min-h-screen place-items-center bg-[#f5f8f2] px-4 py-12 text-[#203b2b]">
    <section className="w-full max-w-lg rounded-[2rem] border border-white bg-white p-8 shadow-2xl sm:p-12">
      <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9b7835]">eCuisinefoods Affiliate Programme</p>
      {sent ? <>
        <span className="mt-7 grid h-14 w-14 place-items-center rounded-2xl bg-[#e7f3e8] text-[#176044]"><MailCheck size={27}/></span>
        <h1 className="mt-5 text-3xl font-black">Check your email</h1>
        <p role="status" className="mt-3 text-sm leading-7 text-[#718174]">If an affiliate account exists for <strong>{email.trim()}</strong>, we’ve sent a password-reset link. Follow the link in that email to create a new password. If it doesn’t arrive, check your spam folder or request another link.</p>
        <Link href="/affiliate" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#0b6849] px-5 py-3.5 text-xs font-extrabold text-white"><ArrowLeft size={15}/>Return to sign in</Link>
      </> : <>
        <h1 className="mt-7 text-3xl font-black">Forgot your password?</h1>
        <p className="mt-3 text-sm leading-7 text-[#718174]">Enter the email address connected to your affiliate account. We’ll send you a secure link to reset your password.</p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          <label className="block text-xs font-bold">Email address
            <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-[#dce5db] bg-[#fbfcfa] px-4 py-3.5 text-sm font-normal" placeholder="you@example.com"/>
          </label>
          {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b6849] px-5 py-4 text-sm font-extrabold text-white disabled:opacity-60">{busy?<LoaderCircle className="animate-spin"/>:null}Send reset link</button>
        </form>
        <Link href="/affiliate" className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-[#236448] underline underline-offset-2"><ArrowLeft size={14}/>Back to sign in</Link>
      </>}
    </section>
  </main>;
}
