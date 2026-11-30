import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AffiliateHeadlineTypewriter } from "@/components/affiliate-headline-typewriter";

export default function AffiliatesPage() {
  return (
    <main className="min-h-screen bg-[#050505] text-white">
      <header className="border-b border-[#292929] px-4 py-4 text-center">
        <p className="text-[10px] font-black uppercase tracking-[.22em] text-white sm:text-xs">Our Affiliate Program</p>
        <p className="mt-1 text-[8px] font-bold uppercase tracking-[.18em] text-[#888]">eCuisine Foods</p>
      </header>

      <section className="relative isolate flex min-h-[calc(100svh-66px)] items-center justify-center overflow-hidden bg-[#050505] px-4 py-10 text-white sm:py-16">
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full border border-white/[.07] sm:h-96 sm:w-96"/>
        <div className="pointer-events-none absolute -bottom-36 left-[12%] h-64 w-64 rounded-full border border-white/[.05] sm:h-80 sm:w-80"/>
        <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center text-center">
          <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#c2a66a]">An opportunity to grow together</p>
          <h1 className="mt-5 min-h-[2.1em] max-w-3xl text-3xl font-black leading-[1.05] tracking-[-.045em] text-white sm:text-5xl">
            <AffiliateHeadlineTypewriter/>
          </h1>
          <p className="mt-3 max-w-xl text-xs leading-6 text-[#aaa] sm:text-sm sm:leading-7">
            Share eCuisine Foods through product reselling and customer referrals.
          </p>
          <div className="mt-7 w-full max-w-xl rounded-2xl border border-[#303030] bg-[#101010] p-5 sm:mt-9 sm:p-7">
            <h2 className="text-base font-black text-white sm:text-xl">One membership. Two ways to participate.</h2>
            <p className="mt-2 text-[10px] leading-6 text-[#aaa] sm:text-xs sm:leading-7">
              Resell eCuisine Foods products, refer customers, or take part in both activities through one affiliate membership.
            </p>
          </div>
          <div className="mt-6 flex w-full max-w-xl flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link href="/affiliates/register" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#414141] bg-[#111111] px-6 py-3 text-xs font-black text-white transition hover:border-[#666] hover:bg-[#1d1d1d]">
              Create your affiliate account <ArrowRight size={14}/>
            </Link>
            <Link href="/affiliate" className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#555] px-6 py-3 text-xs font-bold text-white transition hover:bg-white/[.06]">
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
