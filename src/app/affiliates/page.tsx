import Link from "next/link";
import { ArrowRight, Users, Handshake } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AffiliateHeadlineTypewriter } from "@/components/affiliate-headline-typewriter";

export default function AffiliatesPage() {
  return (
    <main className="affiliate-page min-h-screen bg-[#111b16] text-[#fffaf0]">
      <SiteHeader hideSearch hideActions hideNavigation brandContent={<span aria-label="Our Affiliate Program" className="affiliate-hero__eyebrow inline-flex items-center gap-2 rounded-full border border-[#e5c978]/25 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-[.2em] text-[#f0d98c]"><Users size={14}/><span className="affiliate-hero__eyebrow-label">Our Affiliate Program</span></span>} />
      <section className="affiliate-hero relative isolate overflow-hidden bg-[#111b16] px-5 py-20 text-white sm:py-28">
        <div className="pointer-events-none absolute -right-24 -top-28 h-96 w-96 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-36 left-[12%] h-80 w-80 rounded-full border border-[#e3c66f]/20" />
        <div className="affiliate-hero__inner relative mx-auto flex max-w-4xl flex-col items-center text-center">
          <h1 className="affiliate-hero__title mt-7 min-h-[2.1em] max-w-3xl text-4xl font-black leading-[1.04] tracking-[-.05em] sm:text-6xl"><AffiliateHeadlineTypewriter /></h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#c4c6c1] sm:text-base">Join the eCuisine Foods affiliate community. Share our food products, build genuine customer relationships, and grow through product reselling and customer referrals.</p>
          <div className="affiliate-unified-card mt-9 flex w-full max-w-2xl flex-col items-center rounded-[2rem] border border-white/10 bg-white/[.07] p-7 text-center shadow-2xl shadow-black/15 backdrop-blur sm:p-9">
            <div className="affiliate-handshake-emblem relative grid h-[76px] w-[76px] place-items-center rounded-full border border-[#e7c96e]/45 bg-[radial-gradient(circle_at_35%_25%,rgba(255,255,255,.16),rgba(231,201,110,.08)_55%,rgba(231,201,110,.02))] text-[#f3d889] shadow-[0_10px_30px_rgba(0,0,0,.18)]"><span className="absolute inset-[6px] rounded-full border border-[#e7c96e]/20"/><Handshake size={32} strokeWidth={1.65}/></div>
            <h2 className="mt-2 text-xl font-black tracking-tight text-white sm:text-2xl">Everything you need to grow as an affiliate.</h2>
            <p className="mt-3 max-w-xl text-xs leading-7 text-[#c5d4c7] sm:text-sm">Once your account is approved, you can participate in both product reselling and customer referrals. Your membership gives you access to both opportunities, with guidance and programme terms provided by the team.</p>
          </div>
          <div className="affiliate-hero__actions mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/affiliates/register" className="affiliate-create-account-btn inline-flex items-center gap-3 rounded-full px-7 py-4 text-xs font-extrabold transition">Create your affiliate account <ArrowRight size={15}/></Link>
            <Link href="/affiliate" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-4 text-xs font-bold text-white transition hover:bg-white/10">Sign in</Link>
          </div>
        </div>
      </section>

    </main>
  );
}
