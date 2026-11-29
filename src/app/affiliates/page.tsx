import Link from "next/link";
import { ArrowRight, BadgeCheck, ShieldCheck, Users, Handshake, ChartNoAxesCombined, Boxes } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AffiliateProgrammeApplicationForm } from "@/components/affiliate-programme-application-form";

export default function AffiliatesPage() {
  return (
    <main className="affiliate-page min-h-screen bg-[#f6f8f3] pb-24 text-[#203b2b]">
      <SiteHeader hideSearch />
      <section className="affiliate-hero relative isolate overflow-hidden bg-[#102b20] px-5 py-20 text-white sm:py-28">
        <div className="pointer-events-none absolute -right-24 -top-28 h-96 w-96 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-36 left-[12%] h-80 w-80 rounded-full border border-[#e3c66f]/20" />
        <div className="affiliate-hero__inner relative mx-auto flex max-w-4xl flex-col items-center text-center">
          <span className="affiliate-hero__eyebrow inline-flex items-center gap-2 rounded-full border border-[#e5c978]/25 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-[.2em] text-[#f0d98c]"><Users size={14}/> Affiliate Program</span>
          <h1 className="affiliate-hero__title mt-7 max-w-3xl text-4xl font-black leading-[1.04] tracking-[-.05em] sm:text-6xl">Grow through trusted relationships. Build sales together.</h1>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-[#d4e0d5] sm:text-base">Join a structured sales community built around real customer relationships, reliable product distribution, verified sales and shared growth.</p>
          <div className="affiliate-unified-card mt-9 grid w-full max-w-2xl gap-5 rounded-[2rem] border border-white/10 bg-white/[.07] p-5 text-left shadow-2xl shadow-black/15 backdrop-blur sm:grid-cols-[auto_1fr] sm:items-center sm:gap-6 sm:p-7">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-[1.35rem] border border-[#e7c96e]/25 bg-[#e7c96e]/10 text-[#f0d98c] sm:mx-0"><Handshake size={30}/></div>
            <div className="text-center sm:text-left">
              <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#e7c96e]">One affiliate account</p>
              <h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">Two ways to grow. One shared opportunity.</h2>
              <p className="mt-2 text-xs leading-6 text-[#c5d4c7]">Once approved, you can participate in both product reselling and customer referrals. You do not need to choose one or limit your participation.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:col-span-2">
              <div className="rounded-2xl border border-white/10 bg-[#0d3022]/55 p-4 text-center">
                <Boxes size={19} className="mx-auto text-[#e7c96e]"/>
                <p className="mt-2 text-xs font-extrabold text-white">Product reselling</p>
                <p className="mt-1 text-[10px] leading-5 text-[#b9cbbd]">Serve customers through authorised stock arrangements.</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0d3022]/55 p-4 text-center">
                <ChartNoAxesCombined size={19} className="mx-auto text-[#e7c96e]"/>
                <p className="mt-2 text-xs font-extrabold text-white">Customer referrals</p>
                <p className="mt-1 text-[10px] leading-5 text-[#b9cbbd]">Share your referral link and earn on eligible sales.</p>
              </div>
            </div>
          </div>
          <div className="affiliate-hero__actions mt-8 flex flex-wrap justify-center gap-3">
            <a href="#affiliate-registration" className="inline-flex items-center gap-2 rounded-xl bg-[#e7c96e] px-6 py-4 text-xs font-black text-[#173b2b] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#f4da89]">Create your affiliate account <ArrowRight size={15}/></a>
            <Link href="/affiliate" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-4 text-xs font-bold text-white transition hover:bg-white/10">Sign in</Link>
          </div>
          <p className="mt-5 max-w-xl text-[11px] leading-5 text-[#a9bcae]">Create your account, confirm your email and await management approval before participating as an active affiliate.</p>
        </div>
      </section>
      <section className="affiliate-benefits mx-auto max-w-6xl px-5 py-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9a7832]">Built for sustainable growth</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight text-[#173c2b] sm:text-4xl">A clear system. Shared progress.</h2>
          <p className="mt-3 text-sm leading-7 text-[#718174]">The programme is designed to help affiliates understand their responsibilities, record customer sales and follow their progress with confidence.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {icon:ShieldCheck,title:"Verified sales",text:"Sales are submitted through the portal and reviewed by management. Only eligible approved sales count towards programme performance."},
            {icon:BadgeCheck,title:"Clear progression",text:"Beginner, Intermediate and Advanced levels provide a structured path for performance and development. Targets and terms are communicated after approval."},
            {icon:Users,title:"A supported community",text:"Training, announcements, team engagement and regular progress reviews help affiliates stay informed and active."}
          ].map((item,index)=><article key={item.title} className="rounded-3xl border border-[#e1e9df] bg-white p-6 shadow-[0_12px_35px_rgba(23,61,39,.045)]">
            <div className="flex items-center justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#edf4e9] text-[#356344]"><item.icon size={21}/></span><span className="text-xs font-black tracking-[.16em] text-[#b28b3d]">0{index+1}</span></div>
            <h3 className="mt-5 text-base font-extrabold text-[#244331]">{item.title}</h3>
            <p className="mt-2 text-sm leading-6 text-[#778579]">{item.text}</p>
          </article>)}
        </div>
      </section>

      <section id="affiliate-registration" className="affiliate-registration mx-auto grid max-w-6xl scroll-mt-24 gap-8 px-5 pb-14 lg:grid-cols-[.72fr_1.28fr] lg:items-start">
        <div className="lg:sticky lg:top-28">
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9a7832]">Start here</p>
          <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight text-[#173c2b]">Let’s build meaningful growth together.</h2>
          <p className="mt-4 text-sm leading-7 text-[#718174]">Create one account to access both product reselling and customer referral opportunities after management approval.</p>
          <div className="affiliate-trust-card mt-6 rounded-2xl border border-[#e2eadf] bg-[#edf4e9] p-5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#315b3e]"><ShieldCheck size={16}/> Your information stays protected</div>
            <p className="mt-2 text-xs leading-6 text-[#6e806f]">Bank details are not collected on this public form. They are requested separately only when needed through an authorised process.</p>
          </div>
          <p className="mt-5 text-xs leading-6 text-[#879487]">Questions? <a className="font-bold text-[#236448] underline underline-offset-2" href="mailto:ecuisinefoods@gmail.com?subject=Affiliate%20programme%20question">Email the eCuisinefoods team</a>.</p>
        </div>
        <AffiliateProgrammeApplicationForm />
      </section>
    </main>
  );
}
