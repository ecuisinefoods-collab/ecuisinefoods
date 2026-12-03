"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, LoaderCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function AffiliateForgotPasswordPage() {
  const router = useRouter();
  const [reference,setReference]=useState("");
  const [accessCode,setAccessCode]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!supabase){setError("Password recovery is temporarily unavailable. Please contact the programme team.");return;}
    if(password.length<10||password.length>128){setError("Choose a password between 10 and 128 characters.");return;}
    if(password!==confirm){setError("The passwords do not match.");return;}
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/affiliates/application-access/activate",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({reference,accessCode,password})
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.success){setError(result.error||"We could not reset your password. Please check your details and try again.");return;}
      if(result.session?.access_token&&result.session?.refresh_token){
        const {error:sessionError}=await supabase.auth.setSession({access_token:result.session.access_token,refresh_token:result.session.refresh_token});
        if(sessionError){setError("Your password has been changed. Please sign in with your application email and new password.");return;}
      }
      router.replace("/affiliate");
    }catch{
      setError("We could not connect to the password recovery service. Please try again.");
    }finally{setBusy(false);}
  }

  return <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
    <section className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 sm:p-8">
      <Link href="/affiliate" className="inline-flex min-h-9 items-center gap-2 text-[10px] font-bold text-[#aaa] hover:text-white"><ArrowLeft size={13}/>Back to sign in</Link>
      <header className="mt-5 text-center">
        <p className="text-[10px] font-black uppercase tracking-[.2em]">eCuisine Foods Affiliate Programme</p>
        <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#888]">Account recovery</p>
      </header>
      <h1 className="mt-6 text-center text-xl font-black">Reset your password</h1>
      <p className="mt-2 text-center text-[10px] leading-5 text-[#999]">Use your application reference and private access code to set a new password. No email or reset link is sent.</p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <label className="block text-[10px] font-bold text-[#ddd]">Application reference
          <input required value={reference} onChange={e=>setReference(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" placeholder="ECF-XXXXXXXXXX" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 font-mono text-sm text-white"/>
        </label>
        <label className="block text-[10px] font-bold text-[#ddd]">Private access code
          <input required value={accessCode} onChange={e=>setAccessCode(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 font-mono text-sm text-white"/>
        </label>
        <label className="block text-[10px] font-bold text-[#ddd]">New password
          <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
        </label>
        <label className="block text-[10px] font-bold text-[#ddd]">Confirm new password
          <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 text-sm text-white"/>
        </label>
        {error&&<p role="alert" className="rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] leading-5 text-[#ffcaca]">{error}</p>}
        <button disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-xs font-black text-black disabled:opacity-50">{busy?<LoaderCircle size={14} className="animate-spin"/>:<KeyRound size={14}/>}Save new password</button>
      </form>
      <div className="mt-4 rounded-lg border border-[#39352a] bg-[#11100b] p-3 text-[9px] leading-5 text-[#b9ad8f]">Your private access code remains your recovery credential. Keep it confidential and safe.</div>
    </section>
  </main>;
}
