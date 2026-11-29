import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AffiliateHeadlineTypewriter } from "@/components/affiliate-headline-typewriter";

export default function AffiliatesPage() {
  return (
    <main className="affiliate-page min-h-screen bg-[#050505] text-white">
      <SiteHeader
        hideSearch
        hideActions
        hideNavigation
        brandAside={<span className="affiliate-header-program-label">OUR AFFILIATE PROGRAM</span>}
      />

      <section className="affiliate-hero relative isolate flex min-h-[calc(100svh-64px)] items-center justify-center overflow-hidden bg-[#050505] px-5 py-16 text-white sm:min-h-[calc(100svh-72px)] sm:py-24">
        <div className="pointer-events-none absolute -right-24 -top-28 h-96 w-96 rounded-full border border-white/[.07]" />
        <div className="pointer-events-none absolute -bottom-36 left-[12%] h-80 w-80 rounded-full border border-white/[.05]" />

        <div className="affiliate-hero__inner relative mx-auto flex w-full max-w-4xl flex-col items-center text-center">
          <h1 className="affiliate-hero__title mt-7 min-h-[2.1em] max-w-3xl text-4xl font-black leading-[1.04] tracking-[-.05em] text-white sm:text-6xl">
            <AffiliateHeadlineTypewriter />
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#bdbdbd] sm:text-base">
            Join the eCuisine Foods affiliate community. Share our food products, build genuine customer relationships, and grow through product reselling and customer referrals.
          </p>

          <div className="affiliate-unified-card mt-9 flex w-full max-w-2xl flex-col items-center rounded-[2rem] border border-[#303030] bg-[#111111] p-7 text-center shadow-2xl shadow-black/40 sm:p-9">
            <h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">
              Everything you need to grow as an affiliate.
            </h2>
            <p className="mt-3 max-w-xl text-xs leading-7 text-[#b8b8b8] sm:text-sm">
              Once your account is approved, you can participate in both product reselling and customer referrals. Your membership gives you access to both opportunities, with guidance and programme terms provided by the team.
            </p>
          </div>

          <div className="affiliate-hero__actions mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/affiliates/register" className="affiliate-create-account-btn inline-flex items-center gap-3 rounded-full px-7 py-4 text-xs font-extrabold transition">
              Create your affiliate account <ArrowRight size={15} />
            </Link>
            <Link href="/affiliate" className="affiliate-sign-in-btn inline-flex items-center gap-2 rounded-full border border-[#555555] bg-transparent px-6 py-4 text-xs font-bold text-white transition hover:bg-white/[.06]">
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
