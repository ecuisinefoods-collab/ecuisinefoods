import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AffiliateProgrammeApplicationForm } from "@/components/affiliate-programme-application-form";

export default function AffiliateRegistrationPage() {
  return (
    <main className="affiliate-page affiliate-registration-page min-h-screen bg-[#050505] text-white">
      <SiteHeader hideSearch hideActions hideNavigation brandContent={
        <span className="flex flex-col items-center justify-center leading-none" aria-label="eCuisine Foods Affiliate Programme">
          <span className="text-[19px] font-black tracking-[-.035em] text-[#17452e] sm:text-[22px]">eCuisine Foods</span>
          <span className="mt-1 text-[8px] font-bold uppercase tracking-[.19em] text-[#947638] sm:text-[9px]">Affiliate Programme</span>
        </span>
      }/>
      <section className="affiliate-registration-hero relative overflow-hidden px-4 pb-5 pt-4 text-white sm:px-5 sm:pb-8 sm:pt-6">
        <div className="relative mx-auto max-w-5xl">
          <Link href="/affiliates" className="affiliate-registration-back inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/20 px-3 text-[11px] font-semibold text-[#d5d5d5] transition hover:border-white/50 hover:bg-white/[.06] hover:text-white">
            <ArrowLeft size={13}/> Back to Affiliate Program
          </Link>
          <div className="mx-auto mt-4 max-w-2xl text-center sm:mt-6">
            <h1 className="text-[27px] font-black leading-[1.08] tracking-[-.045em] text-white sm:text-5xl">Create your affiliate account</h1>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-[#aaa] sm:mt-3 sm:text-sm sm:leading-6">Review the responsibilities, then complete your details.</p>
          </div>
        </div>
      </section>
      <section className="affiliate-registration-body mx-auto max-w-4xl px-3 pb-8 pt-1 sm:px-6 sm:pb-12">
        <AffiliateProgrammeApplicationForm />
        <p className="mt-4 text-center text-xs text-[#999]">Already have an account? <Link href="/affiliate" className="font-bold text-white underline decoration-[#777] underline-offset-4 hover:text-[#d4d4d4]">Sign in</Link></p>
      </section>
    </main>
  );
}
