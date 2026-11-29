import Link from "next/link";
import { ArrowLeft, ShieldCheck, UserRoundPlus, Users } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AffiliateProgrammeApplicationForm } from "@/components/affiliate-programme-application-form";

export default function AffiliateRegistrationPage() {
  return (
    <main className="affiliate-page affiliate-registration-page min-h-screen bg-[#f6f8f3] text-[#203b2b]">
      <SiteHeader
        hideSearch
        hideActions
        hideNavigation
        brandContent={<span aria-label="Our Affiliate Program" className="affiliate-hero__eyebrow inline-flex items-center gap-2 rounded-full border border-[#e5c978]/25 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-[.2em] text-[#f0d98c]"><Users size={14}/><span className="affiliate-hero__eyebrow-label">Our Affiliate Program</span></span>}
      />
      <section className="affiliate-registration-hero relative isolate overflow-hidden bg-[#111b16] px-5 pb-12 pt-8 text-white sm:pb-16 sm:pt-12">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-36 left-[10%] h-72 w-72 rounded-full border border-[#e3c66f]/20" />
        <div className="relative mx-auto max-w-4xl">
          <Link href="/affiliates" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 bg-white/[.07] px-4 text-xs font-bold text-[#f7f3e8] shadow-sm transition hover:border-[#d8bd7c]/70 hover:bg-white/10">
            <ArrowLeft size={15}/> Back to Affiliate Program
          </Link>
          <div className="mx-auto mt-8 max-w-2xl text-center sm:mt-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#d8bd7c]/45 bg-white/[.07] px-4 py-2 text-[10px] font-black uppercase tracking-[.18em] text-[#e8d39e]">
              <UserRoundPlus size={14}/> Affiliate registration
            </span>
            <h1 className="mt-5 text-3xl font-black leading-[1.08] tracking-[-.045em] text-[#fffaf0] sm:text-5xl">Create your affiliate account</h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#d1d9d1] sm:text-base">
              Take the first step towards becoming part of the eCuisine Foods affiliate programme. Complete your details and review the responsibilities before submitting your application.
            </p>
            <div className="mx-auto mt-5 inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-4 py-2 text-[11px] font-semibold text-[#e6e9df]">
              <ShieldCheck size={15} className="shrink-0 text-[#dfc589]"/>
              <span>Your information and commitment are submitted securely.</span>
            </div>
          </div>
        </div>
      </section>
      <section className="affiliate-registration-body mx-auto max-w-3xl px-4 pb-12 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto mb-6 max-w-2xl text-center">
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#98783e]">Application form</p>
          <h2 className="mt-2 text-xl font-black tracking-tight text-[#173c2b] sm:text-2xl">Your details and programme commitment</h2>
          <p className="mt-2 text-xs leading-6 text-[#718174] sm:text-sm">Please complete each required field and confirm that you understand the affiliate responsibilities.</p>
        </div>
        <AffiliateProgrammeApplicationForm />
        <p className="mt-6 text-center text-xs text-[#829084]">
          Already have an account? <Link href="/affiliate" className="font-extrabold text-[#246447] underline decoration-[#b9cdb9] underline-offset-4">Sign in here</Link>.
        </p>
      </section>
    </main>
  );
}
