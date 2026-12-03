"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock3, KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

type ApplicationStatus = {
  reference: string;
  fullName: string;
  emailMasked: string;
  status: "submitted" | "under_review" | "approved" | "rejected" | "withdrawn";
  submittedAt: string;
  membershipStatus: string | null;
  affiliateCode: string | null;
};

export default function AffiliateApplicationStatusPage() {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [application, setApplication] = useState<ApplicationStatus | null>(null);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("reference");
    if (value) setReference(value.toUpperCase());
  }, []);

  async function checkStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    setApplication(null);
    try {
      const response = await fetch("/api/affiliates/application-access/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, accessCode })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        setError(result.error || "We could not verify these details. Please try again.");
        return;
      }
      setApplication(result.application as ApplicationStatus);
    } catch {
      setError("We could not connect to the status service. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function createOrResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!application || !supabase) return;
    if (password.length < 10 || password.length > 128) {
      setError("Choose a password between 10 and 128 characters.");
      return;
    }
    if (password !== passwordConfirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/affiliates/application-access/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, accessCode, password })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        setError(result.error || "We could not set your password. Please try again.");
        return;
      }
      if (result.session?.access_token && result.session?.refresh_token) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: result.session.access_token,
          refresh_token: result.session.refresh_token
        });
        if (sessionError) {
          setNotice("Your password and affiliate account are ready. Please sign in using your application email and the password you created.");
          return;
        }
        router.replace("/affiliate");
        return;
      }
      setNotice(result.message || "Your password has been saved. You can now sign in using your application email and password.");
    } catch {
      setError("We could not connect to the account setup service. Your details have not been changed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const approved = application?.status === "approved";
  const active = application?.membershipStatus === "active";
  const statusLabel = application
    ? application.status === "submitted" || application.status === "under_review"
      ? "Under review"
      : application.status === "approved"
        ? active ? "Approved · Account active" : "Approved"
        : application.status === "rejected" ? "Not approved" : "Withdrawn"
    : "";

  return (
    <main className="grid min-h-screen place-items-center bg-[#050505] px-3 py-6 text-white">
      <section className="w-full max-w-lg rounded-2xl border border-[#303030] bg-[#0b0b0b] p-5 shadow-2xl sm:p-8">
        <Link href="/affiliates" className="inline-flex min-h-9 items-center gap-2 text-[10px] font-bold text-[#aaa] transition hover:text-white">
          <ArrowLeft size={13}/> Back to Affiliate Programme
        </Link>
        <header className="mt-5 text-center">
          <p className="text-[15px] font-black tracking-tight text-white sm:text-lg">eCuisine Foods</p>
          <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#c7ad70]">Affiliate Programme</p>
        </header>

        {!application ? (
          <>
            <div className="mt-7 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#6b5930] bg-[#17140d] text-[#e6d5a8]"><ShieldCheck size={20}/></div>
              <h1 className="mt-4 text-xl font-black text-white sm:text-2xl">Check your application status</h1>
              <p className="mt-2 text-[10px] leading-5 text-[#999]">Enter the application reference and private access code you received after submitting your application. No email or verification link is sent.</p>
            </div>
            <form onSubmit={checkStatus} className="mt-6 space-y-3">
              <label className="block text-[10px] font-bold text-[#ddd]">Application reference
                <input required value={reference} onChange={event => setReference(event.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" placeholder="ECF-XXXXXXXXXX" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 font-mono text-sm tracking-[.08em] text-white placeholder:text-[#666]"/>
              </label>
              <label className="block text-[10px] font-bold text-[#ddd]">Private access code
                <input required value={accessCode} onChange={event => setAccessCode(event.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 py-2.5 font-mono text-sm tracking-[.04em] text-white placeholder:text-[#666]"/>
              </label>
              {error ? <p role="alert" className="rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] leading-5 text-[#ffcaca]">{error}</p> : null}
              <button disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#c8b27c] px-4 py-3 text-xs font-black text-[#151515] transition hover:bg-[#ddca98] disabled:opacity-50">
                {busy ? <LoaderCircle className="animate-spin" size={14}/> : <Clock3 size={14}/>} Check status
              </button>
            </form>
            <div className="mt-4 rounded-lg border border-[#39352a] bg-[#11100b] p-3 text-[9px] leading-5 text-[#b9ad8f]">
              Keep your access code private. Anyone with both the reference and access code can view your application and, after approval, create or reset its password.
            </div>
          </>
        ) : (
          <>
            <div className="mt-7 rounded-xl border border-[#4a402b] bg-[#11100b] p-4 text-center">
              <p className="text-[8px] font-black uppercase tracking-[.16em] text-[#ab9a70]">Application status</p>
              <p className="mt-2 text-sm font-black text-[#e2c477]">{statusLabel}</p>
            </div>
            <h1 className="mt-5 text-xl font-black">Hello, {application.fullName.split(" ")[0]}.</h1>
            <p className="mt-2 text-[10px] leading-5 text-[#aaa]">Application reference: <strong className="font-mono text-white">{application.reference}</strong></p>
            <p className="mt-1 text-[10px] leading-5 text-[#888]">Application email: {application.emailMasked} · Submitted {new Date(application.submittedAt).toLocaleDateString("en-NG",{dateStyle:"medium"})}</p>

            {application.status === "submitted" || application.status === "under_review" ? (
              <div className="mt-4 rounded-lg border border-[#343434] bg-black p-4 text-[10px] leading-6 text-[#bbb]">
                Your application is being reviewed. Return to this page using the same application reference and private access code to check for updates. Password setup will become available here after approval.
              </div>
            ) : null}

            {approved ? (
              <form onSubmit={createOrResetPassword} className="mt-5 space-y-3 rounded-xl border border-[#6a5932] bg-[#151208] p-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.14em] text-[#d9c187]">{active ? "Reset your affiliate password" : "Create your affiliate password"}</p>
                  <p className="mt-1 text-[10px] leading-5 text-[#bcb39a]">{active ? "Your affiliate account is already active. Set a new password here if you need to recover access." : "Your application has been approved. Choose a password to activate your affiliate account. Your application email will be your sign-in email."}</p>
                </div>
                {application.affiliateCode ? <p className="rounded-lg border border-[#51472e] bg-black p-3 text-[9px] text-[#d6c79f]">Affiliate code: <strong className="font-mono text-white">{application.affiliateCode}</strong></p> : null}
                <label className="block text-[10px] font-bold text-[#eee3c8]">New password
                  <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#51472e] bg-black px-3 py-2.5 text-sm text-white"/>
                </label>
                <label className="block text-[10px] font-bold text-[#eee3c8]">Confirm new password
                  <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={passwordConfirm} onChange={event => setPasswordConfirm(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#51472e] bg-black px-3 py-2.5 text-sm text-white"/>
                </label>
                {error ? <p role="alert" className="rounded-lg border border-[#743535] bg-[#190b0b] p-3 text-[10px] leading-5 text-[#ffcaca]">{error}</p> : null}
                {notice ? <p role="status" className="rounded-lg border border-[#315a3d] bg-[#0b170e] p-3 text-[10px] leading-5 text-[#d5f0da]">{notice}</p> : null}
                <button type="submit" disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#c8b27c] px-4 py-3 text-xs font-black text-[#151515] disabled:opacity-50">
                  {busy ? <LoaderCircle size={14} className="animate-spin"/> : <KeyRound size={14}/>} {active ? "Save new password" : "Set password & activate account"}
                </button>
              </form>
            ) : null}

            {application.status === "rejected" || application.status === "withdrawn" ? (
              <div className="mt-4 rounded-lg border border-[#343434] bg-black p-4 text-[10px] leading-6 text-[#bbb]">
                This application is closed. Contact the programme team if you need clarification.
              </div>
            ) : null}

            <button type="button" onClick={() => { setApplication(null); setPassword(""); setPasswordConfirm(""); setError(""); setNotice(""); }} className="mt-4 min-h-10 w-full rounded-lg border border-[#444] px-4 py-2.5 text-[10px] font-bold text-white transition hover:bg-[#171717]">
              Check another application
            </button>
          </>
        )}

        <p className="mt-5 text-center text-[9px] leading-5 text-[#999]">Need help? <a href="mailto:ecuisinefoods@gmail.com" className="font-bold text-white underline underline-offset-2">Contact the programme team</a>.</p>
      </section>
    </main>
  );
}
