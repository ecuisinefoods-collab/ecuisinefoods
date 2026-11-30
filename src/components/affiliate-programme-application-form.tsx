"use client";

import Link from "next/link";
import { useState, type FormEvent, type UIEvent } from "react";
import { CheckCircle2, LoaderCircle, Send, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

const RESPONSIBILITIES_VERSION = "2026-11-v6";

export function AffiliateProgrammeApplicationForm() {
  const [fullName,setFullName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [phone,setPhone]=useState("");
  const [location,setLocation]=useState("");
  const [website,setWebsite]=useState("");
  const [accepted,setAccepted]=useState(false);
  const [guidelinesOpen,setGuidelinesOpen]=useState(false);
  const [guidelinesReachedEnd,setGuidelinesReachedEnd]=useState(false);
  const [guidelineChecked,setGuidelineChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [success,setSuccess]=useState(false);
  const [error,setError]=useState("");

  function openGuidelines() {
    setGuidelinesReachedEnd(false);
    setGuidelineChecked(false);
    setGuidelinesOpen(true);
  }

  function handleGuidelineScroll(event:UIEvent<HTMLDivElement>) {
    const element=event.currentTarget;
    if (element.scrollHeight-element.scrollTop-element.clientHeight<=28) {
      setGuidelinesReachedEnd(true);
    }
  }

  function confirmGuidelines() {
    if (!guidelinesReachedEnd || !guidelineChecked) return;
    setAccepted(true);
    setGuidelinesOpen(false);
  }

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (website.trim()) { setSuccess(true); return; }
    if (!accepted) { setError("Please read and accept the Affiliate Guidelines before submitting."); return; }
    if (!supabase) { setError("Registration is temporarily unavailable. Please email ecuisinefoods@gmail.com."); return; }
    if (password.length < 8) { setError("Please choose a password with at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Your passwords do not match. Please enter the same password in both fields."); return; }
    setBusy(true);
    const {data:authData,error:authError}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{emailRedirectTo:`${window.location.origin}/affiliate`,data:{full_name:fullName.trim()}}});
    if(authError){setBusy(false);setError(authError.message.includes("already registered")?"An account may already exist for this email. Please sign in or reset your password instead.":authError.message);return;}
    if(authData.user?.identities?.length===0){setBusy(false);setError("An account already exists for this email. Please sign in or reset your password.");return;}
    const {error:submitError}=await supabase.from("affiliate_program_applications").insert({
      full_name:fullName.trim(),
      email:email.trim().toLowerCase(),
      phone:phone.trim(),
      location:location.trim() || null,
      requested_model:"both",
      responsibilities_accepted:true,
      responsibilities_version:RESPONSIBILITIES_VERSION,
      responsibilities_accepted_at:new Date().toISOString()
    });
    setBusy(false);
    if(submitError){setError("Your sign-up account may have been created, but we could not complete your affiliate registration. Please contact ecuisinefoods@gmail.com before trying again.");return;}
    setSuccess(true);
    setFullName("");setEmail("");setPassword("");setConfirmPassword("");setPhone("");setLocation("");setAccepted(false);
  }

  if(success) return <div role="status" className="affiliate-form-success rounded-2xl border border-[#333] bg-black p-5 shadow-2xl sm:p-8">
    <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#444] bg-black text-white"><CheckCircle2 size={22}/></span>
    <h2 className="mt-4 text-xl font-black text-white sm:text-2xl">Your registration has been received.</h2>
    <p className="mt-2 text-sm leading-6 text-[#b8b8b8]">Please check your email to confirm your address. Your application will remain pending until management reviews and approves it. Creating an account does not activate affiliate membership.</p>
    <Link href="/affiliate" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-5 py-3 text-xs font-extrabold text-black transition hover:bg-[#e5e5e5]">Sign in to your affiliate account</Link>
  </div>;

  return <>
  <form id="affiliate-registration-form" onSubmit={submit} className="affiliate-form-card rounded-2xl border border-[#303030] bg-black p-3.5 shadow-[0_24px_70px_rgba(0,0,0,.42)] sm:p-6">
    <section className="affiliate-responsibilities rounded-xl border border-[#303030] bg-black px-3.5 py-3.5 sm:p-5">
      <h2 className="text-[15px] font-extrabold text-white sm:text-lg">Before you register</h2>
      <p className="mt-1.5 text-[11px] leading-[1.6] text-[#c7c7c7] sm:text-xs">Affiliate membership comes with responsibilities. Please read the full guidelines before completing your application. Your acknowledgement is required to continue.</p>
      <div className="affiliate-guideline-status mt-3 flex flex-col gap-2 rounded-lg border border-[#333] bg-black p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] font-semibold text-white" aria-live="polite">{accepted?"Guidelines read and acknowledged":"Guidelines not yet acknowledged"}</p>
        <button type="button" onClick={openGuidelines} className="affiliate-guidelines-open inline-flex min-h-10 items-center justify-center rounded-full bg-[#c62828] px-5 py-2.5 text-[11px] font-extrabold text-white transition hover:bg-[#e03131]">
          {accepted?"Review affiliate guidelines":"Read affiliate guidelines"}
        </button>
      </div>
    </section>

    <div className="affiliate-registration-details-heading mt-4 rounded-lg border border-[#444] bg-black px-3.5 py-2.5">
      <h2 className="text-base font-extrabold text-white sm:text-xl">Your details</h2>
    </div>

    <div className="affiliate-registration-fields mt-3 grid gap-x-4 gap-y-2.5 sm:grid-cols-2 sm:gap-y-3">
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Full name *
        <input required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Your full name"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Email address *
        <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="you@example.com"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Phone / WhatsApp *
        <input required type="tel" maxLength={40} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="+234 ..."/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Town / State <span className="font-normal text-[#bdbdbd]">(optional)</span>
        <input maxLength={160} value={location} onChange={e=>setLocation(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="e.g. Jos, Plateau"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Create password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="At least 8 characters"/>
      </label>
      <label className="affiliate-field-label text-[11px] font-semibold text-white sm:text-xs">Confirm password *
        <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="affiliate-registration-input mt-1 w-full rounded-lg border border-[#414141] !bg-black px-3 py-2.5 text-sm font-normal !text-white outline-none placeholder:!text-[#bdbdbd] focus:border-[#888]" style={{backgroundColor:"#000",color:"#fff",colorScheme:"dark"}} placeholder="Enter password again"/>
      </label>
    </div>

    <div className="affiliate-registration-accept mt-4 flex items-start rounded-lg border border-[#383838] bg-black p-3">
      <span className="text-[11px] font-medium leading-[1.55] text-white sm:text-xs">
        {accepted?"You have acknowledged the Affiliate Guidelines. You may review them again using the button above.":"You must read and acknowledge the Affiliate Guidelines before creating your account."}
      </span>
    </div>
    <div className="affiliate-registration-notice mt-2.5">
      <p className="text-[10px] leading-[1.55] text-[#bdbdbd]"><strong className="font-bold text-white">Please note:</strong> Failure to follow these responsibilities or programme guidelines may lead to corrective action, suspension or removal from the Affiliate Program.</p>
    </div>
    <p className="mt-2 text-[9px] leading-4 text-[#a0a0a0]">Your acknowledgement, including the guideline version and date, will be saved. You can review the guidelines in your affiliate dashboard.</p>

    <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label>Leave empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
    {error?<p role="alert" className="mt-3 rounded-lg border border-red-900 bg-[#2a1111] px-3 py-2.5 text-xs text-red-200">{error}</p>:null}
    <button type="submit" disabled={busy||!accepted} className="affiliate-registration-submit mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#414141] bg-[#111111] px-5 py-2.5 text-xs font-extrabold text-white transition hover:border-[#666] hover:bg-[#1d1d1d] disabled:cursor-not-allowed disabled:border-[#292929] disabled:bg-[#171717] disabled:text-[#858585] disabled:opacity-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#89978d] sm:text-sm">
      {busy?<><LoaderCircle size={15} className="animate-spin"/> Creating account…</>:<>Create account & register <Send size={14}/></>}
    </button>
  </form>

  {guidelinesOpen?<div className="affiliate-guidelines-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3 sm:p-6" role="presentation">
    <section className="affiliate-guidelines-dialog flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#444] bg-black text-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="affiliate-guidelines-title">
      <header className="flex items-start justify-between gap-4 border-b border-[#333] bg-black px-4 py-4 sm:px-6">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#aaa]">eCuisine Foods Affiliate Program</p>
          <h2 id="affiliate-guidelines-title" className="mt-1 text-lg font-black text-white sm:text-2xl">Affiliate Guidelines</h2>
          <p className="mt-1 text-[11px] leading-5 text-[#bdbdbd] sm:text-xs">The standards and responsibilities every affiliate is expected to follow.</p>
        </div>
        <button type="button" onClick={()=>setGuidelinesOpen(false)} aria-label="Close guidelines" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#444] bg-black text-white hover:bg-[#191919]"><X size={17}/></button>
      </header>

      <div onScroll={handleGuidelineScroll} className="affiliate-guidelines-scroll min-h-0 overflow-y-auto overscroll-contain bg-black px-4 py-4 sm:px-6 sm:py-5">
        <p className="mb-4 text-xs leading-6 text-[#d1d1d1]">Being an eCuisine Foods affiliate is more than sharing a product or referring a customer. It means representing the brand responsibly, supporting genuine customer relationships and taking part in the programme with consistency and professionalism. You may participate through product reselling, customer referrals, or both.</p>

        <div className="space-y-5 text-[11px] leading-[1.75] text-[#c8c8c8] sm:text-xs">
          <section><h3 className="mb-1 font-extrabold text-white">1. Understand the products and approved information</h3><p>Make an effort to learn the product information officially provided to affiliates, including the correct product name, available pack sizes, ingredients, preparation guidance, prices and availability whenever these details are supplied or updated. Use only current, approved information. Do not guess, exaggerate, alter or invent product details, ingredients, nutritional values, health benefits, prices, discounts, stock levels or delivery promises. Never present the product as a treatment or cure for a medical condition. Direct medical, allergy, dietary or other specialist questions to the appropriate eCuisine Foods contact rather than making assumptions.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">2. Engage appropriately with eCuisine Foods’ social media content</h3><p>Take part in approved social media engagement activities by making genuine, relevant contributions to eCuisine Foods’ posts and campaigns. Where requested, like, comment on, share or respond to official content in a natural and respectful way. Do not post repetitive spam, misleading comments, fabricated testimonials, fake reviews or engagement that could damage the brand’s credibility. Never pretend to be a customer giving an experience you have not personally had.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">3. Participate in approved WhatsApp sharing activities</h3><p>Share the approved WhatsApp status content, product information, captions, images and campaign materials provided or authorised by the programme. Keep the information accurate and do not change claims, prices, offers or other key details without approval. Participate constructively in the affiliate WhatsApp group, pay attention to relevant updates and follow the group’s rules. Do not use the group to spam members, harass others or circulate unverified information.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">4. Communicate professionally with potential and existing customers</h3><p>Be courteous, patient, honest and helpful in every customer interaction. Explain the product using approved information, answer questions you can answer accurately and avoid pressuring people to buy. Check current prices, pack-size options, availability, order procedures and delivery information through official programme channels before communicating them as facts. Do not promise a discount, delivery date, refund, product result or special arrangement unless it has been confirmed and authorised.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">5. Represent the brand honestly and consistently</h3><p>Use only approved brand assets, product images, promotional materials and campaign messages. Do not redesign the logo, create unauthorised offers, publish misleading advertisements, make unsupported claims or suggest that you have authority beyond your affiliate role. Be transparent and do not misrepresent your relationship with eCuisine Foods. Treat customers, fellow affiliates, staff and other businesses respectfully. Do not engage in abusive, discriminatory, deceptive or harmful conduct while representing the programme.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">6. Handle referrals, orders and customer information responsibly</h3><p>Follow the official instructions for recording or passing on customer referrals and orders. Provide accurate information and do not claim another affiliate’s referral or interfere with another person’s customer relationship. Respect customer privacy: obtain permission before sharing a customer’s personal details with the programme, keep those details private and use them only for the relevant enquiry or order. Never publish customer phone numbers, addresses, order details or private messages without permission. Keep your account password secure and never ask customers to disclose passwords, PINs or confidential banking credentials.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">7. Be an active and constructive member of the affiliate community</h3><p>Participate respectfully in the affiliate WhatsApp group and other approved programme activities. Read programme announcements, respond to relevant instructions and raise questions through the appropriate channel. Encourage a cooperative environment. Do not spread rumours, disclose private group conversations or confidential business information, or disrupt the community with arguments, harassment or unrelated promotions.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">8. Follow programme instructions and approved campaigns</h3><p>Pay attention to guidance, campaign briefs, posting instructions and updates issued by the programme team. Take part in activities assigned to you where you have agreed to do so, and ask for clarification whenever an instruction or product detail is unclear. Do not launch your own promotion, announce a campaign or make commitments on behalf of eCuisine Foods without approval.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">9. Take responsibility and raise concerns promptly</h3><p>If you share incorrect information or make a mistake, correct it promptly and inform the programme team when the issue could affect a customer or the brand. Escalate complaints, product concerns, suspected misuse of brand materials and questions you are not authorised or qualified to resolve. Do not conceal problems or give customers unapproved answers simply to close a conversation.</p></section>

          <section><h3 className="mb-1 font-extrabold text-white">10. Understand your ongoing commitment</h3><p>These guidelines apply throughout your participation in the Affiliate Program, not only during registration. You are expected to keep learning, engage appropriately with approved activities, follow updated instructions and maintain the standards described here. The programme team may issue corrections or additional guidance as the programme develops. Failure to follow the responsibilities or programme guidelines may lead to corrective action, suspension or removal from the programme.</p></section>
        </div>

        <div className="mt-5 rounded-xl border border-[#333] bg-black p-3.5">
          <h3 className="text-xs font-extrabold text-white">Your acknowledgement</h3>
          <p className="mt-1 text-[11px] leading-5 text-[#c7c7c7]">Please read the full guidelines above. Once you have reached the end, the acknowledgement checkbox will become available.</p>
          {!guidelinesReachedEnd?<p className="mt-2 text-[10px] font-semibold text-[#aaa]">Scroll through the guidelines to the end to continue.</p>:<label className="mt-3 flex cursor-pointer items-start gap-3 border-t border-[#333] pt-3">
            <input type="checkbox" checked={guidelineChecked} onChange={e=>setGuidelineChecked(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-red-600"/>
            <span className="text-[11px] font-semibold leading-[1.6] text-white sm:text-xs">I have read and understood the eCuisine Foods Affiliate Guidelines. I agree to fulfil these responsibilities and follow the programme’s instructions and updates.</span>
          </label>}
        </div>
      </div>

      <footer className="flex flex-col-reverse gap-2 border-t border-[#333] bg-black px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <button type="button" onClick={()=>setGuidelinesOpen(false)} className="min-h-10 rounded-full border border-[#444] bg-black px-5 py-2 text-[11px] font-bold text-white hover:bg-[#171717]">Close</button>
        <button type="button" onClick={confirmGuidelines} disabled={!guidelinesReachedEnd||!guidelineChecked} className="min-h-10 rounded-full bg-[#c62828] px-5 py-2 text-[11px] font-extrabold text-white transition hover:bg-[#e03131] disabled:cursor-not-allowed disabled:opacity-40">I have read and agree</button>
      </footer>
    </section>
  </div>:null}
  </>;
}
