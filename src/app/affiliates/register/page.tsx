import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AffiliateProgrammeApplicationForm } from "@/components/affiliate-programme-application-form";

export default function AffiliateRegistrationPage() {
  return (
    <main className="affiliate-page affiliate-registration-page min-h-screen bg-[#050505] text-white">
      <SiteHeader
        hideSearch
        hideActions
        hideNavigation
        brandContent={
          <span className="affiliate-registration-placeholder" aria-label="Logo placeholder">
            <span className="affiliate-registration-placeholder__mark">LOGO</span>
            <span className="affiliate-registration-placeholder__label">AFFILIATE REGISTRATION</span>
          </span>
        }
      />
      <section className="affiliate-registration-hero relative overflow-hidden px-5 pb-8 pt-6 text-white sm:pb-10 sm:pt-8">
        <div className="relative mx-auto max-w-5xl">
          <Link href="/affiliates" className="affiliate-registration-back inline-flex min-h-9 items-center gap-2 rounded-full border border-white/20 px-4 text-xs font-semibold text-white transition hover:border-white/50 hover:bg-white/[.06]">
            <ArrowLeft size={14}/> Back to Affiliate Program
          </Link>
          <div className="mx-auto mt-6 max-w-2xl text-center sm:mt-7">
            <h1 className="text-3xl font-black leading-tight tracking-[-.045em] text-white sm:text-5xl">Create your affiliate account</h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#b8b8b8] sm:text-base">
              Complete your details and review the programme commitments before applying.
            </p>
          </div>
        </div>
      </section>
      <section className="affiliate-registration-body mx-auto max-w-4xl px-4 pb-10 pt-2 sm:px-6 sm:pb-14">
        <AffiliateProgrammeApplicationForm />
        <p className="mt-5 text-center text-xs text-[#a3a3a3]">
          Already have an account? <Link href="/affiliate" className="font-bold text-white underline decoration-[#777] underline-offset-4 hover:text-[#d4d4d4]">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
