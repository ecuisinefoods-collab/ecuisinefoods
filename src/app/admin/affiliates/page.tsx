"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, LoaderCircle, Mail, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";

type ApplicationStatus = "submitted" | "under_review" | "approved" | "rejected" | "withdrawn";
type Application = {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  location: string | null;
  requested_model: "reseller" | "commission" | "both";
  experience_note: string | null;
  status: ApplicationStatus;
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
  responsibilities_accepted: boolean;
  responsibilities_version: string | null;
  responsibilities_accepted_at: string | null;
};
type Membership = {
  application_id: string | null;
  user_id: string;
  affiliate_code: string;
  status: "active" | "onboarding" | "inactive" | "suspended" | "exited";
};
type ApprovalResult = {
  member_id: string;
  affiliate_code: string;
  membership_status: string;
  already_active: boolean;
};

const reviewStatuses: Exclude<ApplicationStatus, "approved">[] = ["submitted","under_review","rejected","withdrawn"];
const label = (value:string) => value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export default function AffiliateRegistrationsPage() {
  const [items,setItems]=useState<Application[]>([]);
  const [members,setMembers]=useState<Membership[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [role,setRole]=useState("");
  const [methods,setMethods]=useState<Record<string,"phone"|"whatsapp">>({});
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [activationLinks,setActivationLinks]=useState<Record<string,string>>({});

  const load=useCallback(async()=>{
    if(!supabase){setError("Database connection is not configured.");setLoading(false);return;}
    const {data:{session}}=await supabase.auth.getSession();
    if(!session){setError("Please sign in through the admin dashboard.");setLoading(false);return;}
    const {data:profile,error:profileError}=await supabase.from("admin_profiles").select("role,is_active").eq("user_id",session.user.id).maybeSingle();
    if(profileError||!profile?.is_active||profile.role!=="owner"){setError("Only the account owner can review affiliate programme registrations.");setLoading(false);return;}
    setRole(profile.role);
    const [applications,memberships]=await Promise.all([
      supabase.from("affiliate_program_applications").select("id,user_id,full_name,email,phone,location,requested_model,experience_note,status,created_at,reviewed_at,review_note,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at,contact_verified_at,contact_verification_method").order("created_at",{ascending:false}).limit(250),
      supabase.from("affiliate_program_members").select("application_id,user_id,affiliate_code,status")
    ]);
    if(applications.error||memberships.error){setError(applications.error?.message||memberships.error?.message||"Affiliate applications could not be loaded.");setLoading(false);return;}
    const latestByEmail=new Map<string,Application>();
    for(const row of (applications.data||[]) as Application[]){
      const key=row.email.trim().toLowerCase();
      if(!latestByEmail.has(key))latestByEmail.set(key,row);
    }
    setItems(Array.from(latestByEmail.values()));
    setMembers((memberships.data||[]) as Membership[]);
    setError("");
    setLoading(false);
  },[]);

  useEffect(()=>{void load();},[load]);

  function membershipFor(item:Application){
    return members.find(member=>member.application_id===item.id)
      || (item.user_id?members.find(member=>member.user_id===item.user_id):undefined);
  }

  async function updateStatus(item:Application,status:Exclude<ApplicationStatus,"approved">){
    if(!supabase||status===item.status)return;
    setSaving(item.id);setError("");setNotice("");
    const {data:{session}}=await supabase.auth.getSession();
    const {error:updateError}=await supabase.from("affiliate_program_applications").update({
      status,
      reviewed_by:session?.user.id||null,
      reviewed_at:new Date().toISOString(),
      updated_at:new Date().toISOString()
    }).eq("id",item.id);
    if(updateError)setError(updateError.message);
    else{
      setItems(current=>current.map(row=>row.id===item.id?{...row,status,reviewed_at:new Date().toISOString()}:row));
      setNotice(item.full_name+"'s application status was updated to "+label(status)+".");
    }
    setSaving("");
  }

  async function verifyAndIssueLink(item:Application){
    if(!supabase)return;
    setSaving(item.id);setError("");setNotice("");
    const {data:{session}}=await supabase.auth.getSession();
    if(!session){setError("Your administrator session has expired. Please sign in again.");setSaving("");return;}
    try{
      const response=await fetch("/api/admin/affiliates/verify",{
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
        body:JSON.stringify({applicationId:item.id,method:methods[item.id]||"whatsapp",note:notes[item.id]||""})
      });
      const result=await response.json();
      if(!response.ok){setError(result.error||"Contact verification could not be completed.");setSaving("");return;}
      setActivationLinks(current=>({...current,[item.id]:result.activationUrl}));
      setNotice("Contact verification recorded for "+item.full_name+". The activation link is ready to share manually. It expires in 48 hours.");
      await load();
    }catch{
      setError("We could not connect to the verification service. Please try again.");
    }
    setSaving("");
  }

  if(loading)return <main className="admin-glass-shell min-h-screen p-10 text-sm font-semibold text-[#42694b]">Loading programme applications…</main>;

  return <main className="admin-glass-shell min-h-screen px-4 py-8 text-[#25392b] sm:px-8">
    <div className="mx-auto max-w-6xl">
      <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-[#42694b]"><ArrowLeft size={16}/> Admin dashboard</Link>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9b7835]">eCuisinefoods Affiliate Programme</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-[#1e352b] sm:text-4xl">Applications</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#758276]">Review applications, verify each applicant by phone or WhatsApp, then issue a one-time activation link for them to set their password.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/affiliate-manager" className="inline-flex items-center gap-2 rounded-xl border border-[#d9e0db] bg-white px-4 py-3 text-xs font-bold text-[#344c3c]">Manager dashboard</Link>
          <Link href="/admin/affiliate-performance" className="inline-flex items-center gap-2 rounded-xl border border-[#d9e0db] bg-white px-4 py-3 text-xs font-bold text-[#344c3c]">Targets & rewards</Link>
          <Link href="/admin/affiliate-stock" className="inline-flex items-center gap-2 rounded-xl border border-[#d9e0db] bg-white px-4 py-3 text-xs font-bold text-[#344c3c]">Stock transfers</Link>
          <Link href="/admin/affiliate-sales" className="inline-flex items-center gap-2 rounded-xl border border-[#d9e0db] bg-white px-4 py-3 text-xs font-bold text-[#344c3c]">Sales verification</Link>
          <button type="button" onClick={()=>{setLoading(true);void load();}} className="inline-flex items-center gap-2 rounded-xl border border-[#d9e0db] bg-white px-4 py-3 text-xs font-bold text-[#344c3c]"><RefreshCw size={14}/> Refresh</button>
        </div>
      </div>
      <div className="mt-5 rounded-2xl border border-[#dce8d9] bg-[#edf4e9] p-4 text-xs leading-6 text-[#4f6a55]">
        <b>Manual onboarding:</b> Applicants submit their details and accept the programme responsibilities without creating an account. Contact each applicant using the supplied phone or WhatsApp number. Once you have independently verified the applicant, select the verification method and issue the activation link. The link is single-use and expires after 48 hours. No affiliate confirmation email is sent.
      </div>
      {error?<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>:null}
      {notice?<p role="status" className="mt-5 rounded-xl border border-[#dce9dc] bg-white px-4 py-3 text-sm font-semibold text-[#315b43]">{notice}</p>:null}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {(["submitted","under_review","approved"] as const).map(status=><article key={status} className="rounded-2xl border border-white/80 bg-white/85 p-4 shadow-lg shadow-[#183d2b]/[.04]"><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#819085]">{label(status)}</p><p className="mt-2 text-3xl font-black tabular-nums text-[#1d3d2c]">{items.filter(item=>item.status===status).length}</p></article>)}
      </div>
      {!error&&items.length===0?<div className="mt-7 rounded-3xl border border-white/80 bg-white/85 px-6 py-14 text-center shadow-xl"><Users size={30} className="mx-auto text-[#93a394]"/><h2 className="mt-4 text-lg font-bold text-[#294232]">No affiliate applications yet</h2><p className="mt-2 text-sm text-[#879487]">New registrations will appear here.</p></div>:null}
      {!error&&items.length>0?<div className="mt-7 space-y-4">{items.map(item=>{
        const member=membershipFor(item);
        const active=member?.status==="active";
        const needsSetup=item.status==="approved"&&!member;
        const canApprove=item.status!=="approved"&&!member;
        return <article key={item.id} className="rounded-[1.6rem] border border-white/80 bg-white/90 p-5 shadow-xl shadow-[#173d29]/[.055] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#edf3e9] px-3 py-1 text-[9px] font-black uppercase tracking-[.14em] text-[#315b43]">{item.requested_model==="both"?"Both opportunities":item.requested_model==="reseller"?"Reseller":"Commission-based"}</span>
                <span className="rounded-full bg-[#f4f6f1] px-3 py-1 text-[9px] font-black uppercase tracking-[.12em] text-[#657765]">{label(item.status)}</span>
              </div>
              <h2 className="mt-3 text-lg font-black text-[#203b2b]">{item.full_name}</h2>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#718174]"><a className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0b6849]" href={"mailto:"+item.email}><Mail size={13}/>{item.email}</a><a href={"tel:"+item.phone.replace(/[^+0-9]/g,"")} className="font-semibold">{item.phone}</a>{item.location?<span>{item.location}</span>:null}</div>
            </div>
            <div className="flex min-w-[180px] flex-col items-start gap-2 sm:items-end"><span className="text-[10px] font-semibold text-[#8a9787]">Applied {new Date(item.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</span>
              {item.status!=="approved"?<select aria-label={"Update status for "+item.full_name} value={item.status} disabled={saving===item.id} onChange={e=>void updateStatus(item,e.target.value as Exclude<ApplicationStatus,"approved">)} className="rounded-xl border border-[#dce5dc] bg-white px-3 py-2.5 text-xs font-bold text-[#34513e]">{reviewStatuses.map(status=><option key={status} value={status}>{label(status)}</option>)}</select>:null}
            </div>
          </div>
          {item.experience_note?<p className="mt-4 rounded-xl border border-[#e7ece5] bg-[#f8faf7] p-4 text-sm leading-6 text-[#52695a]">{item.experience_note}</p>:null}
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#e7ece5] bg-[#f8faf7] px-4 py-3 text-xs"><span className="font-bold text-[#405648]">Responsibilities commitment:</span><span className={item.responsibilities_accepted?"font-bold text-[#286342]":"font-bold text-[#9b7835]"}>{item.responsibilities_accepted?"Accepted":"Not recorded"}</span>{item.responsibilities_version?<span className="text-[#879487]">Version {item.responsibilities_version}</span>:null}{item.responsibilities_accepted_at?<span className="text-[#879487]">· {new Date(item.responsibilities_accepted_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</span>:null}</div>
          {active?<div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce9dc] bg-[#edf4e9] px-4 py-3"><div><p className="text-xs font-extrabold text-[#315b43]">Affiliate dashboard active</p><p className="mt-1 text-[10px] text-[#6c806e]">Affiliate code: {member?.affiliate_code}</p></div><CheckCircle2 size={20} className="text-[#33754c]"/></div>:member?<div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">A membership already exists for this account, but its status is {label(member.status)}. Reactivation is managed separately.</div>:canApprove||needsSetup?<div className="mt-5 space-y-3 border-t border-[#e7ece5] pt-4">
            <p className="text-xs leading-5 text-[#718174]">First contact the applicant using the phone or WhatsApp number they supplied. Record that verification before issuing their secure activation link.</p>
            <div className="grid gap-2 sm:grid-cols-[190px_1fr]">
              <select aria-label={"Contact verification method for "+item.full_name} value={methods[item.id]||"whatsapp"} onChange={e=>setMethods(current=>({...current,[item.id]:e.target.value as "phone"|"whatsapp"}))} className="rounded-xl border border-[#dce5dc] bg-white px-3 py-2.5 text-xs font-bold text-[#34513e]"><option value="whatsapp">Verified via WhatsApp</option><option value="phone">Verified by phone call</option></select>
              <input aria-label={"Verification note for "+item.full_name} value={notes[item.id]||""} onChange={e=>setNotes(current=>({...current,[item.id]:e.target.value}))} maxLength={1000} placeholder="Verification note (optional)" className="rounded-xl border border-[#dce5dc] bg-white px-3 py-2.5 text-xs text-[#34513e]"/>
            </div>
            <button type="button" disabled={saving===item.id||!item.responsibilities_accepted} onClick={()=>void verifyAndIssueLink(item)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b6849] px-5 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#084f39] disabled:cursor-not-allowed disabled:opacity-50">{saving===item.id?<LoaderCircle size={14} className="animate-spin"/>:<ShieldCheck size={14}/>}Verify contact & generate activation link</button>
            {activationLinks[item.id]?<div className="rounded-xl border border-[#dce9dc] bg-[#edf4e9] p-3"><p className="text-xs font-bold text-[#315b43]">Activation link ready — valid for 48 hours</p><p className="mt-2 break-all text-[10px] leading-5 text-[#536b58]">{activationLinks[item.id]}</p><button type="button" onClick={()=>void navigator.clipboard.writeText(activationLinks[item.id])} className="mt-2 rounded-lg border border-[#b9cdb9] bg-white px-3 py-2 text-[10px] font-bold text-[#315b43]">Copy link to share manually</button></div>:null}
          </div>:null}
          {!item.responsibilities_accepted?<p className="mt-3 text-xs text-[#9b7835]">Approval is disabled until the applicant accepts the current Affiliate Responsibilities & Commitment.</p>:null}
        </article>;
      })}</div>:null}
      <p className="mt-7 flex items-center gap-2 text-[10px] leading-5 text-[#93a092]"><ShieldCheck size={13}/> Application approval and membership activation are owner-only. Bank details are not collected or displayed here.</p>
      <p className="mt-2 text-[10px] text-[#93a092]">Only the latest application for each email is shown. Earlier duplicate submissions remain preserved in the database for audit purposes.</p>
      <span className="sr-only">Signed in role: {role}</span>
    </div>
  </main>;
}
