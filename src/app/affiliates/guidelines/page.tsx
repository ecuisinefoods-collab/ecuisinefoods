"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const ACK_KEY = "ecuisine_affiliate_guidelines_ack_2026-11-v6";

const sections = [
  ["1. Understand the products and approved information", "Make an effort to learn the product information officially provided to affiliates, including the correct product name, available pack sizes, ingredients, preparation guidance, prices and availability whenever these details are supplied or updated. Use only current, approved information. Do not guess, exaggerate, alter or invent product details, ingredients, nutritional values, health benefits, prices, discounts, stock levels or delivery promises. Never present the product as a treatment or cure for a medical condition. Direct medical, allergy, dietary or other specialist questions to the appropriate eCuisine Foods contact rather than making assumptions."],
  ["2. Engage appropriately with eCuisine Foods’ social media content", "Take part in approved social media engagement activities by making genuine, relevant contributions to eCuisine Foods’ posts and campaigns. Where requested, like, comment on, share or respond to official content in a natural and respectful way. Do not post repetitive spam, misleading comments, fabricated testimonials, fake reviews or engagement that could damage the brand’s credibility. Never pretend to be a customer giving an experience you have not personally had."],
  ["3. Participate in approved WhatsApp sharing activities", "Share the approved WhatsApp status content, product information, captions, images and campaign materials provided or authorised by the programme. Keep the information accurate and do not change claims, prices, offers or other key details without approval. Participate constructively in the affiliate WhatsApp group, pay attention to relevant updates and follow the group’s rules. Do not use the group to spam members, harass others or circulate unverified information."],
  ["4. Communicate professionally with potential and existing customers", "Be courteous, patient, honest and helpful in every customer interaction. Explain the product using approved information, answer questions you can answer accurately and avoid pressuring people to buy. Check current prices, pack-size options, availability, order procedures and delivery information through official programme channels before communicating them as facts. Do not promise a discount, delivery date, refund, product result or special arrangement unless it has been confirmed and authorised."],
  ["5. Represent the brand honestly and consistently", "Use only approved brand assets, product images, promotional materials and campaign messages. Do not redesign the logo, create unauthorised offers, publish misleading advertisements, make unsupported claims or suggest that you have authority beyond your affiliate role. Be transparent and do not misrepresent your relationship with eCuisine Foods. Treat customers, fellow affiliates, staff and other businesses respectfully. Do not engage in abusive, discriminatory, deceptive or harmful conduct while representing the programme."],
  ["6. Handle referrals, orders and customer information responsibly", "Follow the official instructions for recording or passing on customer referrals and orders. Provide accurate information and do not claim another affiliate’s referral or interfere with another person’s customer relationship. Respect customer privacy: obtain permission before sharing a customer’s personal details with the programme, keep those details private and use them only for the relevant enquiry or order. Never publish customer phone numbers, addresses, order details or private messages without permission. Keep your account password secure and never ask customers to disclose passwords, PINs or confidential banking credentials."],
  ["7. Be an active and constructive member of the affiliate community", "Participate respectfully in the affiliate WhatsApp group and other approved programme activities. Read programme announcements, respond to relevant instructions and raise questions through the appropriate channel. Encourage a cooperative environment. Do not spread rumours, disclose private group conversations or confidential business information, or disrupt the community with arguments, harassment or unrelated promotions."],
  ["8. Follow programme instructions and approved campaigns", "Pay attention to guidance, campaign briefs, posting instructions and updates issued by the programme team. Take part in activities assigned to you where you have agreed to do so, and ask for clarification whenever an instruction or product detail is unclear. Do not launch your own promotion, announce a campaign or make commitments on behalf of eCuisine Foods without approval."],
  ["9. Take responsibility and raise concerns promptly", "If you share incorrect information or make a mistake, correct it promptly and inform the programme team when the issue could affect a customer or the brand. Escalate complaints, product concerns, suspected misuse of brand materials and questions you are not authorised or qualified to resolve. Do not conceal problems or give customers unapproved answers simply to close a conversation."],
  ["10. Understand your ongoing commitment", "These guidelines apply throughout your participation in the Affiliate Program, not only during registration. You are expected to keep learning, engage appropriately with approved activities, follow updated instructions and maintain the standards described here. The programme team may issue corrections or additional guidance as the programme develops. Failure to follow the responsibilities or programme guidelines may lead to corrective action, suspension or removal from the programme."]
];

export default function AffiliateGuidelinesPage() {
  const [checked, setChecked] = useState(false);

  function continueToRegistration() {
    if (!checked) return;
    sessionStorage.setItem(ACK_KEY, "accepted");
    const referralCode = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
    const safeReferralCode = referralCode && /^[A-Z0-9-]{4,24}$/.test(referralCode) ? referralCode : null;
    window.location.assign(safeReferralCode ? "/affiliates/register?ref=" + encodeURIComponent(safeReferralCode) : "/affiliates/register");
  }

  return (
    <main className="min-h-screen bg-[#050505] px-3 py-5 text-white sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-3xl">
        <Link href="/affiliates" className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#444] px-3.5 text-[10px] font-semibold text-[#ccc] hover:bg-white/[.06]">
          <ArrowLeft size={13}/> Back to Affiliate Program
        </Link>
        <header className="mt-5 border-b border-[#333] pb-4 sm:mt-7 sm:pb-5">
          <p className="text-[9px] font-bold uppercase tracking-[.17em] text-[#b7a27a] sm:text-[10px]">eCuisine Foods Affiliate Program</p>
          <h1 className="mt-1.5 text-2xl font-black tracking-[-.035em] sm:text-3xl">Affiliate Guidelines</h1>
          <p className="mt-2 max-w-2xl text-[10px] leading-[1.65] text-[#bdbdbd] sm:text-xs sm:leading-6">Please read these responsibilities before submitting your affiliate application. They explain how affiliates are expected to represent the brand, support customers and participate in the programme.</p>
        </header>

        <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-5">
          <p className="text-[10px] leading-[1.7] text-[#d0d0d0] sm:text-xs sm:leading-6">Being an eCuisine Foods affiliate is more than sharing a product or referring a customer. It means representing the brand responsibly, supporting genuine customer relationships and taking part in the programme with consistency and professionalism. You may participate through product reselling, customer referrals, or both.</p>
          {sections.map(([heading, body]) => (
            <section key={heading} className="border-b border-[#292929] pb-3.5 sm:pb-4">
              <h2 className="text-[10px] font-extrabold leading-5 text-white sm:text-xs">{heading}</h2>
              <p className="mt-1 text-[10px] leading-[1.65] text-[#c5c5c5] sm:text-xs sm:leading-[1.75]">{body}</p>
            </section>
          ))}
        </div>

        <section className="mt-5 rounded-xl border border-[#444] bg-[#101010] p-3.5 sm:mt-7 sm:p-5">
          <h2 className="text-xs font-extrabold text-white sm:text-sm">Acknowledgement</h2>
          <label className="mt-3 flex cursor-pointer items-start gap-2.5">
            <input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-white"/>
            <span className="text-[10px] font-medium leading-[1.65] text-[#e0e0e0] sm:text-xs sm:leading-6">I have read and understood the eCuisine Foods Affiliate Guidelines. I agree to fulfil these responsibilities and follow the programme’s instructions and updates.</span>
          </label>
          <button type="button" disabled={!checked} onClick={continueToRegistration} className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-[#555] bg-[#f2f0e9] px-5 py-2.5 text-[11px] font-extrabold text-[#111] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:text-xs">
            Continue to application <ArrowRight size={14}/>
          </button>
          <p className="mt-2 text-[9px] leading-4 text-[#888]">Your acknowledgement will be recorded with your application when you register.</p>
        </section>
      </div>
    </main>
  );
}
