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

  return <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
    <section className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 sm:p-8">
      <header className="text-center">
        <p className="text-[10px] font-black uppercase tracking-[.2em]">Our Affiliate Program</p>
        <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#888]">Account recovery</p>
      </header>
      {sent ? <>
        <span className="mx-auto mt-6 grid h-12 w-12 place-items-center rounded-full border border-[#3a3a3a] bg-[#171717] text-[#dfc477]"><MailCheck size={23}/></span>
        <h1 className="mt-4 text-center text-xl font-black">Check your email</h1>
        <p role="status" className="mt-2 text-center text-[10px] leading-6 text-[#aaa]">If an affiliate account exists for <strong className="text-white">{email.trim()}</strong>, we’ve sent a password-reset link. Follow the instructions in that email to create a new password.</p>
        <Link href="/affiliate" className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-[10px] font-black text-black"><ArrowLeft size={13}/>Return to sign in</Link>
      </> : <>
        <h1 className="mt-6 text-center text-xl font-black">Forgot your password?</h1>
        <p className="mt-2 text-center text-[10px] leading-5 text-[#999]">Enter the email address linked to your affiliate account. We’ll send you a secure reset link.</p>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block text-[10px] font-bold text-[#ddd]">Email address
            <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white" placeholder="you@example.com"/>
          </label>
          {error&&<p role="alert" className="rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] text-[#ffcaca]">{error}</p>}
          <button disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-xs font-black text-black disabled:opacity-50">{busy?<LoaderCircle size={14} className="animate-spin"/>:null}Send reset link</button>
        </form>
        <Link href="/affiliate" className="mt-5 inline-flex items-center gap-2 text-[10px] font-bold text-[#ddd] underline underline-offset-2"><ArrowLeft size={13}/>Back to sign in</Link>
      </>}
    </section>
  </main>;
}
