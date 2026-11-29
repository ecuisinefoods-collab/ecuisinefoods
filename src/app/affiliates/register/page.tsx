import Link from "next/link";
import { ArrowLeft, ShieldCheck, UserRoundPlus } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AffiliateProgrammeApplicationForm } from "@/components/affiliate-programme-application-form";

export default function AffiliateRegistrationPage() {
  return (
    <main className="affiliate-page affiliate-registration-page min-h-screen bg-[#f6f8f3] pb-16 text-[#203b2b]">
      <SiteHeader hideSearch hideActions />
      <section className="affiliate-registration-hero px-5 pb-9 pt-10 sm:pb-12 sm:pt-14">
        <div className="mx-auto max-w-4xl">
          <Link href="/affiliates" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#dce7d9] bg-white/85 px-4 text-xs font-bold text-[#41634c] shadow-sm transition hover:-translate-x-0.5 hover:border-[#b8cdb5]">
            <ArrowLeft size={15}/> Back to Affiliate Program
          </Link>
          <div className="mx-auto mt-9 max-w-2xl text-center sm:mt-11">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8d9] bg-white px-4 py-2 text-[10px] font-black uppercase tracking-[.18em] text-[#55745b]">
              <UserRoundPlus size={14}/> Affiliate registration
            </span>
            <h1 className="mt-5 text-3xl font-black leading-tight tracking-[-.045em] text-[#173c2b] sm:text-5xl">Create your affiliate account</h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#718174] sm:text-base">
              Complete the form below to apply for membership and access both affiliate opportunities once approved.
            </p>
            <div className="mx-auto mt-6 flex max-w-md items-center justify-center gap-2 text-[11px] font-semibold text-[#65806a]">
              <ShieldCheck size={15} className="shrink-0 text-[#39704d]"/>
              <span>Your details and commitment are submitted securely.</span>
            </div>
          </div>
        </div>
      </section>
      <section className="affiliate-registration-body mx-auto max-w-3xl px-4 pb-10 sm:px-6">
        <AffiliateProgrammeApplicationForm />
        <p className="mt-6 text-center text-xs text-[#829084]">
          Already have an account? <Link href="/affiliate" className="font-extrabold text-[#246447] underline decoration-[#b9cdb9] underline-offset-4">Sign in here</Link>.
        </p>
      </section>
    </main>
  );
}
