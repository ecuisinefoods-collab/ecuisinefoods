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
  is_duplicate: boolean;
  duplicate_of: string | null;
  duplicate_detected_at: string | null;
  application_reference: string | null;
  application_access_issued_at: string | null;
};
type Membership = {
  application_id: string | null;
  user_id: string;
  affiliate_code: string;
  status: "active" | "onboarding" | "inactive" | "suspended" | "exited";
};
type DuplicateAttempt = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  location: string | null;
  duplicate_of: string;
  created_at: string;
};
const reviewStatuses: ApplicationStatus[] = ["submitted","under_review","approved","rejected","withdrawn"];
const label = (value:string) => value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export default function AffiliateRegistrationsPage() {
  const [items,setItems]=useState<Application[]>([]);
  const [members,setMembers]=useState<Membership[]>([]);
  const [duplicateAttempts,setDuplicateAttempts]=useState<DuplicateAttempt[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [role,setRole]=useState("");
  const [search,setSearch]=useState("");
  const [view,setView]=useState<"pending"|"all"|"approved"|"closed"|"duplicates">("pending");
  const [issuedCredentials,setIssuedCredentials]=useState<Record<string,{reference:string;accessCode:string}>>({});

  const load=useCallback(async()=>{
    if(!supabase){setError("Database connection is not configured.");setLoading(false);return;}
    const {data:{session}}=await supabase.auth.getSession();
    if(!session){setError("Please sign in through the admin dashboard.");setLoading(false);return;}
    const {data:profile,error:profileError}=await supabase.from("admin_profiles").select("role,is_active").eq("user_id",session.user.id).maybeSingle();
    if(profileError||!profile?.is_active||profile.role!=="owner"){setError("Only the account owner can review affiliate programme registrations.");setLoading(false);return;}
    setRole(profile.role);
    const [applications,memberships,duplicateAttemptRows]=await Promise.all([
      supabase.from("affiliate_program_applications").select("id,user_id,full_name,email,phone,location,requested_model,experience_note,status,created_at,reviewed_at,review_note,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at,contact_verified_at,contact_verification_method,is_duplicate,duplicate_of,duplicate_detected_at,application_reference,application_access_issued_at").order("created_at",{ascending:false}).limit(250),
      supabase.from("affiliate_program_members").select("application_id,user_id,affiliate_code,status"),
      supabase.from("affiliate_program_duplicate_application_attempts").select("id,full_name,email,phone,location,duplicate_of,created_at").order("created_at",{ascending:false}).limit(250)
    ]);
    if(applications.error||memberships.error||duplicateAttemptRows.error){setError(applications.error?.message||memberships.error?.message||duplicateAttemptRows.error?.message||"Affiliate applications could not be loaded.");setLoading(false);return;}
    setItems((applications.data||[]) as Application[]);
    setMembers((memberships.data||[]) as Membership[]);
    setDuplicateAttempts((duplicateAttemptRows.data||[]) as DuplicateAttempt[]);
    setError("");
    setLoading(false);
  },[]);

  useEffect(()=>{void load();},[load]);

  const visibleItems=items.filter(item=>{
    const term=search.trim().toLowerCase();
    const matchesSearch=!term||[item.full_name,item.email,item.phone,item.location||"",item.id].join(" ").toLowerCase().includes(term);
    const matchesView=view==="all"?true:view==="pending"?!item.is_duplicate&&["submitted","under_review"].includes(item.status):view==="approved"?!item.is_duplicate&&item.status==="approved":view==="closed"?!item.is_duplicate&&["rejected","withdrawn"].includes(item.status):item.is_duplicate;
    return matchesSearch&&matchesView;
  }).sort((a,b)=>{
    const priority=(item:Application)=>!item.is_duplicate&&["submitted","under_review"].includes(item.status)?0:1;
    return priority(a)-priority(b)||new Date(b.created_at).getTime()-new Date(a.created_at).getTime();
  });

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

  async function approveApplication(item:Application){
    if(!supabase||item.is_duplicate||!item.responsibilities_accepted||item.status==="approved")return;
    setSaving(item.id);setError("");setNotice("");
    const {data:{session},error:sessionError}=await supabase.auth.getSession();
    if(sessionError||!session){
      setError("Your administrator session has expired. Please sign in again and retry.");
      setSaving("");
      return;
    }
    try {
      const response=await fetch("/api/admin/affiliates/verify",{
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          Authorization:"Bearer "+session.access_token
        },
        body:JSON.stringify({applicationId:item.id})
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.success){
        setError(result.error||"The application could not be approved. Please refresh and try again.");
        setSaving("");
        return;
      }
      const reviewedAt=result.reviewedAt||new Date().toISOString();
      setItems(current=>current.map(row=>row.id===item.id?{...row,status:"approved",reviewed_at:reviewedAt}:row));
      setNotice(item.full_name+"'s application has been approved. The applicant can use their application reference and private access code on the status dashboard. After approval, password setup is available there; no email or activation link is required.");
      await load();
    } catch {
      setError("We could not connect to the approval service. Please refresh the page and try again.");
    } finally {
      setSaving("");
    }
  }

  async function issueAccessDetails(item:Application){
    if(!supabase||item.is_duplicate)return;
    const rotate=!!item.application_access_issued_at;
    if(rotate&&!window.confirm("Regenerate this applicant's private access code? The previous code will stop working immediately. Share the new details with the applicant securely."))return;
    setSaving("access:"+item.id);setError("");setNotice("");
    const {data:{session},error:sessionError}=await supabase.auth.getSession();
    if(sessionError||!session){setError("Your administrator session has expired. Please sign in again.");setSaving("");return;}
    try{
      const response=await fetch("/api/admin/affiliates/access",{
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
        body:JSON.stringify({applicationId:item.id,rotate})
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.success){setError(result.error||"Applicant access details could not be generated.");setSaving("");return;}
      setIssuedCredentials(current=>({...current,[item.id]:{reference:result.reference,accessCode:result.accessCode}}));
      setItems(current=>current.map(row=>row.id===item.id?{...row,application_reference:result.reference,application_access_issued_at:result.issuedAt}:row));
      setNotice("New private access details have been generated for "+item.full_name+". Copy them now and share them privately. The code will not be shown again after this page is refreshed.");
    }catch{
      setError("We could not connect to the applicant access service. Please try again.");
    }finally{setSaving("");}
  }

  async function copyAccessDetails(itemId:string){
    const credentials=issuedCredentials[itemId];
    if(!credentials)return;
    await navigator.clipboard?.writeText("eCuisinefoods Affiliate Application\\nReference: "+credentials.reference+"\\nPrivate access code: "+credentials.accessCode);
    setNotice("Applicant access details copied. Share them privately with the applicant.");
  }

  if(loading)return <main className="admin-glass-shell min-h-screen p-10 text-sm font-semibold text-[#42694b]">Loading programme applications…</main>;

  return <main className="admin-glass-shell min-h-screen px-4 py-8 text-[#25392b] sm:px-8">
    <div className="mx-auto max-w-6xl">
      <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-[#42694b]"><ArrowLeft size={16}/> Admin dashboard</Link>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9b7835]">eCuisinefoods Affiliate Programme</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-[#1e352b] sm:text-4xl">Applications</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#758276]">Review applications and approve them directly. Applicants set their password from their own dashboard after approval.</p>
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
        <b>Dashboard-only applicant access:</b> Applicants receive an application reference and private access code after submitting. They use those details on the dedicated status page to view updates and, after approval, create or reset their password. No verification email or sign-in link is sent.
      </div>
      {error?<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>:null}
      {notice?<p role="status" className="mt-5 rounded-xl border border-[#dce9dc] bg-white px-4 py-3 text-sm font-semibold text-[#315b43]">{notice}</p>:null}
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {(["submitted","under_review","approved"] as const).map(status=><article key={status} className="rounded-2xl border border-white/80 bg-white/85 p-4 shadow-lg shadow-[#183d2b]/[.04]"><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#819085]">{label(status)}</p><p className="mt-2 text-3xl font-black tabular-nums text-[#1d3d2c]">{items.filter(item=>!item.is_duplicate&&item.status===status).length}</p></article>)}
        <article className="rounded-2xl border border-amber-100 bg-amber-50/80 p-4 shadow-lg shadow-[#183d2b]/[.04]"><p className="text-[10px] font-black uppercase tracking-[.16em] text-amber-800">Duplicate flags</p><p className="mt-2 text-3xl font-black tabular-nums text-amber-900">{items.filter(item=>item.is_duplicate).length+duplicateAttempts.length}</p></article>
      </div>
      <section className="mt-6 rounded-2xl border border-[#e2e9df] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-sm font-black text-[#203b2b]">Find an application</h2><p className="mt-1 text-xs text-[#7b897d]">Pending applications appear first. Search by applicant name, email, phone, location or application ID.</p></div>
          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            {([{id:"pending",label:"Pending"},{id:"all",label:"All applications"},{id:"approved",label:"Approved"},{id:"closed",label:"Closed"},{id:"duplicates",label:"Duplicates"}] as const).map(option=><button key={option.id} type="button" onClick={()=>setView(option.id)} className={"rounded-xl px-3 py-2.5 transition "+(view===option.id?"bg-[#174c35] text-white shadow-sm":"border border-[#dfe7dc] bg-[#f8faf7] text-[#526b58] hover:bg-[#edf4e9]")}>{option.label}{option.id==="pending"?" ("+items.filter(item=>!item.is_duplicate&&["submitted","under_review"].includes(item.status)).length+")":""}</button>)}
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search name, email, phone or application ID…" aria-label="Search affiliate applications" className="min-w-0 flex-1 rounded-xl border border-[#dce5dc] bg-[#fbfcfa] px-4 py-3 text-sm text-[#203b2b] outline-none transition placeholder:text-[#a0aaa0] focus:border-[#5c8b67] focus:ring-2 focus:ring-[#5c8b67]/15"/>
          <button type="button" onClick={()=>{setSearch("");setView("pending");}} className="rounded-xl border border-[#dce5dc] px-4 py-3 text-xs font-bold text-[#526b58] hover:bg-[#f5f8f2]">Reset filters</button>
        </div>
        <p className="mt-3 text-[11px] font-semibold text-[#7b897d]">Showing {visibleItems.length} of {items.length} applications</p>
      </section>
      {!error&&items.length===0&&duplicateAttempts.length===0?<div className="mt-7 rounded-3xl border border-white/80 bg-white/85 px-6 py-14 text-center shadow-xl"><Users size={30} className="mx-auto text-[#93a394]"/><h2 className="mt-4 text-lg font-bold text-[#294232]">No affiliate applications yet</h2><p className="mt-2 text-sm text-[#879487]">New registrations will appear here.</p></div>:null}
      {!error&&items.length>0?<div className="mt-7 space-y-4">{visibleItems.map(item=>{
        const member=item.is_duplicate?undefined:membershipFor(item);
        const active=member?.status==="active";
        const needsSetup=!item.is_duplicate&&item.status==="approved"&&!member;
        const canApprove=!item.is_duplicate&&!["approved","rejected","withdrawn"].includes(item.status)&&!member;
        return <article key={item.id} className="rounded-[1.6rem] border border-white/80 bg-white/90 p-5 shadow-xl shadow-[#173d29]/[.055] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#edf3e9] px-3 py-1 text-[9px] font-black uppercase tracking-[.14em] text-[#315b43]">{item.requested_model==="both"?"Both opportunities":item.requested_model==="reseller"?"Reseller":"Commission-based"}</span>
                <span className="rounded-full bg-[#f4f6f1] px-3 py-1 text-[9px] font-black uppercase tracking-[.12em] text-[#657765]">{label(item.status)}</span>
                {item.is_duplicate?<span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[9px] font-black uppercase tracking-[.12em] text-amber-800">Duplicate email</span>:null}
              </div>
              <h2 className="mt-3 text-lg font-black text-[#203b2b]">{item.full_name}</h2>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#718174]"><a className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0b6849]" href={"mailto:"+item.email}><Mail size={13}/>{item.email}</a><a href={"tel:"+item.phone.replace(/[^+0-9]/g,"")} className="font-semibold">{item.phone}</a>{item.location?<span>{item.location}</span>:null}</div>
            </div>
            <div className="flex min-w-[180px] flex-col items-start gap-2 sm:items-end"><span className="text-[10px] font-semibold text-[#8a9787]">Applied {new Date(item.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</span>
              {item.is_duplicate?<span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[10px] font-extrabold text-amber-800">Flagged — not eligible for approval</span>:item.status!=="approved"?<div className="flex flex-wrap items-center gap-2">
                <select aria-label={"Update status for "+item.full_name} value={item.status} disabled={saving===item.id} onChange={e=>{const next=e.target.value as ApplicationStatus;if(next==="approved")void approveApplication(item);else void updateStatus(item,next);}} className="rounded-xl border border-[#dce5dc] bg-white px-3 py-2.5 text-xs font-bold text-[#34513e]">{reviewStatuses.filter(status=>status!=="approved"||canApprove).map(status=><option key={status} value={status}>{status==="approved"?"Approve application":label(status)}</option>)}</select>
                {canApprove?<button type="button" disabled={saving===item.id||!item.responsibilities_accepted} onClick={()=>void approveApplication(item)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b6849] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#084f39] disabled:cursor-not-allowed disabled:opacity-50">{saving===item.id?<LoaderCircle size={13} className="animate-spin"/>:<ShieldCheck size={13}/>}Approve</button>:null}
              </div>:null}
            </div>
          </div>
          {!item.is_duplicate && ["submitted","under_review"].includes(item.status) && !member ? (
            <div className="mt-5 flex flex-col gap-3 rounded-2xl border-2 border-[#b9d8c2] bg-[#f0f8f1] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-black text-[#174c35]">Ready for your decision?</p>
                <p className="mt-1 text-xs leading-5 text-[#526b58]">Approve this affiliate application to allow the applicant to set their password and continue onboarding.</p>
                {!item.responsibilities_accepted ? <p className="mt-1 text-xs font-bold text-amber-800">Approval is unavailable until the applicant accepts the Affiliate Responsibilities & Commitment.</p> : null}
              </div>
              <button type="button" disabled={saving===item.id||!item.responsibilities_accepted} onClick={()=>void approveApplication(item)} title={!item.responsibilities_accepted ? "The applicant must accept the responsibilities before approval." : "Approve this affiliate application"} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0b6849] px-6 py-3 text-sm font-black text-white shadow-md transition hover:bg-[#084f39] disabled:cursor-not-allowed disabled:opacity-45">
                {saving===item.id?<LoaderCircle size={16} className="animate-spin"/>:<ShieldCheck size={16}/>}Approve affiliate
              </button>
            </div>
          ) : null}
          {item.is_duplicate?<div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900"><b>Duplicate submission flagged.</b> This email address matches another application. Keep this record for audit purposes and review the original application instead. This duplicate cannot be approved as a separate affiliate application.</div>:null}

          <div className="mt-4 rounded-xl border border-[#e7ece5] bg-[#f8faf7] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#405648]">Applicant status access</p>
                <p className="mt-1 text-[10px] leading-5 text-[#718174]">{item.application_reference ? "Reference: "+item.application_reference : "No application reference has been issued yet."} {item.application_access_issued_at ? "· Access details issued" : "· Access details not yet issued"}</p>
                <p className="mt-1 text-[9px] leading-4 text-[#8a9787]">Only the applicant sees their private code after initial submission. The owner can issue or regenerate one here for older applications.</p>
              </div>
              {!item.is_duplicate ? <button type="button" disabled={saving==="access:"+item.id} onClick={()=>void issueAccessDetails(item)} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#cbd9cc] bg-white px-4 py-2.5 text-[10px] font-extrabold text-[#315b43] disabled:opacity-50">{saving==="access:"+item.id?<LoaderCircle size={13} className="animate-spin"/>:<ShieldCheck size={13}/>} {item.application_access_issued_at?"Regenerate access details":"Issue access details"}</button>:null}
            </div>
            {issuedCredentials[item.id] ? <div className="mt-3 rounded-lg border border-[#cbd9cc] bg-white p-3">
              <p className="text-[9px] font-black uppercase tracking-wide text-[#315b43]">Shown once — copy before leaving this page</p>
              <p className="mt-2 text-xs text-[#415846]">Reference: <strong className="font-mono">{issuedCredentials[item.id].reference}</strong></p>
              <p className="mt-1 break-all text-xs text-[#415846]">Private code: <strong className="font-mono">{issuedCredentials[item.id].accessCode}</strong></p>
              <button type="button" onClick={()=>void copyAccessDetails(item.id)} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#174c35] px-3 py-2 text-[10px] font-black text-white"><Mail size={12}/> Copy details to share privately</button>
            </div>:null}
          </div>
          {item.experience_note?<p className="mt-4 rounded-xl border border-[#e7ece5] bg-[#f8faf7] p-4 text-sm leading-6 text-[#52695a]">{item.experience_note}</p>:null}
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#e7ece5] bg-[#f8faf7] px-4 py-3 text-xs"><span className="font-bold text-[#405648]">Responsibilities commitment:</span><span className={item.responsibilities_accepted?"font-bold text-[#286342]":"font-bold text-[#9b7835]"}>{item.responsibilities_accepted?"Accepted":"Not recorded"}</span>{item.responsibilities_version?<span className="text-[#879487]">Version {item.responsibilities_version}</span>:null}{item.responsibilities_accepted_at?<span className="text-[#879487]">· {new Date(item.responsibilities_accepted_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</span>:null}</div>
          {active?<div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce9dc] bg-[#edf4e9] px-4 py-3"><div><p className="text-xs font-extrabold text-[#315b43]">Affiliate dashboard active</p><p className="mt-1 text-[10px] text-[#6c806e]">Affiliate code: {member?.affiliate_code}</p></div><CheckCircle2 size={20} className="text-[#33754c]"/></div>:member?<div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">A membership already exists for this account, but its status is {label(member.status)}. Reactivation is managed separately.</div>:canApprove?<div className="mt-4 rounded-xl border border-[#e7ece5] bg-[#f8faf7] px-4 py-3 text-xs leading-5 text-[#52695a]">Use the <b>Approve</b> button or select <b>Approve application</b> from the status menu above. The applicant will then see the password setup form on their affiliate dashboard.</div>:needsSetup?<div role="status" className="mt-4 rounded-xl border border-[#dce9dc] bg-[#edf4e9] px-4 py-3"><p className="text-xs font-extrabold text-[#315b43]">Approved — awaiting applicant password setup</p><p className="mt-1 text-xs leading-5 text-[#607564]">The applicant can use their application reference and private access code on the status dashboard to create a password. No email or sign-in link is required.</p></div>:null}
          {!item.responsibilities_accepted?<p className="mt-3 text-xs text-[#9b7835]">Approval is disabled until the applicant accepts the current Affiliate Responsibilities & Commitment.</p>:null}
        </article>;
      })}</div>:null}
      {!error&&items.length>0&&visibleItems.length===0?<div className="mt-7 rounded-2xl border border-dashed border-[#d7e2d4] bg-white/80 px-6 py-12 text-center"><h2 className="text-base font-bold text-[#294232]">{view==="pending"&&!search.trim()?"No eligible applications awaiting approval":"No matching applications"}</h2><p className="mt-2 text-sm text-[#879487]">{view==="pending"&&!search.trim()?"There are currently no non-duplicate applications awaiting review. Duplicate submissions are kept separate and cannot be approved as new affiliate accounts. Check All applications for the full history.":"Try another search term or change the application filter."}</p></div>:null}
      <p className="mt-7 flex items-center gap-2 text-[10px] leading-5 text-[#93a092]"><ShieldCheck size={13}/> Application approval and rejection are owner-only. Bank details are not collected or displayed here.</p>
      {!error&&duplicateAttempts.length>0?<section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-amber-800">Repeat submissions</p><h2 className="mt-1 text-xl font-black text-[#203b2b]">Duplicate attempts flagged</h2><p className="mt-1 text-xs leading-5 text-[#758276]">These applicants tried to submit an email address already linked to an application. The repeat attempts are logged here for owner review.</p></div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-900">{duplicateAttempts.length} logged</span>
        </div>
        <div className="mt-4 space-y-3">{duplicateAttempts.map(attempt=>{
          const original=items.find(item=>item.id===attempt.duplicate_of);
          return <article key={attempt.id} className="rounded-2xl border border-amber-100 bg-white/90 p-4 shadow-lg shadow-[#173d29]/[.04] sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[9px] font-black uppercase tracking-[.12em] text-amber-800">Repeat email attempt</span><h3 className="mt-3 text-base font-black text-[#203b2b]">{attempt.full_name}</h3><div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#718174]"><a className="font-semibold hover:text-[#0b6849]" href={"mailto:"+attempt.email}>{attempt.email}</a><a href={"tel:"+attempt.phone.replace(/[^+0-9]/g,"")} className="font-semibold">{attempt.phone}</a>{attempt.location?<span>{attempt.location}</span>:null}</div></div>
              <span className="text-[10px] font-semibold text-[#8a9787]">Attempted {new Date(attempt.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</span>
            </div>
            <p className="mt-3 rounded-xl border border-[#e7ece5] bg-[#f8faf7] px-4 py-3 text-xs leading-5 text-[#52695a]">Matches an application already on file{original?.full_name?" for "+original.full_name:""}. This repeat attempt has not been accepted as a separate application.</p>
          </article>;
        })}</div>
      </section>:null}
      <p className="mt-2 text-[10px] text-[#93a092]">Repeated-email applications remain visible with a duplicate flag for audit. New repeat attempts are logged separately for owner review. The application linked to an existing affiliate membership is protected from being marked as a duplicate.</p>
      <span className="sr-only">Signed in role: {role}</span>
    </div>
  </main>;
}
