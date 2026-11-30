"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardList, LoaderCircle, RefreshCw, ShieldCheck, Target, TrendingUp, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";

type RosterRow = {
  member_id:string; affiliate_code:string; full_name:string; email:string; phone:string; location:string|null;
  affiliate_model:"reseller"|"commission"|"both"; level:string; member_status:string; programme_start_date:string;
  approved_sales_count:number; pending_sales_count:number; approved_sales_amount:number; approved_units:number;
  latest_approved_sale_date:string|null; target_sales_amount:number|null; target_units:number|null;
  sales_target_progress:number|null; units_target_progress:number|null;
};
type Followup = {member_id:string;contact_status:string;followup_note:string|null;contacted_at:string|null;next_followup_at:string|null};
type Scorecard = {id:string;period_month:string;verified_group_sales_amount:number;affiliates_with_verified_sales:number;target_achievers:number;inactive_affiliates_contacted:number;reactivated_affiliates:number;new_recruits:number;recruits_reaching_first_target:number;manager_notes:string|null;created_at:string};
type Participation = {id:string;member_id:string;activity_type:string;activity_date:string;participation_status:string;manager_note:string|null;evidence_reference:string|null;created_at:string};
type ComplianceAction = {id:string;member_id:string;action_type:string;action_note:string;created_at:string};
type PointsRow = {rank_position:number;member_id:string;affiliate_code:string;display_name:string;member_status:string;activity_count:number;referral_count:number;approved_sales_count:number;points_total:number};
type BenchmarkPeriod={start_date:string;end_date:string;created_at:string};
type PointsView="monthly"|"quarterly"|"all_time";
const currentDate=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const monthStart=()=>currentDate().slice(0,7)+"-01";
const periodDateLabel=(value:string)=>new Date(value+"T12:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"});
const money=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(n);
const label=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const statuses=["not_contacted","contacted","interested","onboarding","not_interested","closed"];

export default function AffiliateManagerDashboard(){
 const [rows,setRows]=useState<RosterRow[]>([]);const [followups,setFollowups]=useState<Record<string,Followup>>({});
 const [scorecards,setScorecards]=useState<Scorecard[]>([]);const [participation,setParticipation]=useState<Participation[]>([]);const [complianceActions,setComplianceActions]=useState<ComplianceAction[]>([]);const [pointsRows,setPointsRows]=useState<PointsRow[]>([]);const [pointsView,setPointsView]=useState<PointsView>("monthly");const [benchmarkPeriod,setBenchmarkPeriod]=useState<BenchmarkPeriod|null>(null);const [adminRole,setAdminRole]=useState("");const [month,setMonth]=useState(monthStart());
 const [complianceForm,setComplianceForm]=useState({member_id:"",action_type:"reminder",action_note:""});
 const [restrictionDurationDays,setRestrictionDurationDays]=useState("7");
 const [activityForm,setActivityForm]=useState({member_id:"",activity_type:"social_media_engagement",activity_date:new Date().toLocaleDateString("en-CA",{timeZone:"Africa/Lagos"}),participation_status:"completed",evidence_reference:"",manager_note:""});
 const [filter,setFilter]=useState("all");const [search,setSearch]=useState("");
 const [loading,setLoading]=useState(true);const [busy,setBusy]=useState("");const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const [report,setReport]=useState({contacted:"0",reactivated:"0",recruits:"0",firstTarget:"0",notes:""});
 const load=useCallback(async()=>{
  if(!supabase){setError("Database connection is not configured.");setLoading(false);return;}
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){setError("Please sign in through the admin dashboard.");setLoading(false);return;}
  const {data:admin,error:adminError}=await supabase.from("admin_profiles").select("role,is_active").eq("user_id",session.user.id).maybeSingle();
  if(adminError||!admin?.is_active||!["owner","affiliate_manager"].includes(admin.role)){setError("This workspace is restricted to the owner and assigned Affiliate Sales & Growth Manager.");setLoading(false);return;}
  setAdminRole(admin.role);
  const [roster,notes,cards,activityRows,actionRows,benchmarkResult]=await Promise.all([
   supabase.rpc("get_affiliate_program_manager_roster",{p_period_month:month}),
   supabase.from("affiliate_program_manager_followups").select("member_id,contact_status,followup_note,contacted_at,next_followup_at"),
   supabase.rpc("get_affiliate_program_manager_scorecards"),
   supabase.from("affiliate_program_participation_log").select("id,member_id,activity_type,activity_date,participation_status,manager_note,evidence_reference,created_at").order("created_at",{ascending:false}).limit(200),
   supabase.from("affiliate_program_compliance_actions").select("id,member_id,action_type,action_note,created_at").order("created_at",{ascending:false}).limit(200),
   supabase.rpc("get_affiliate_program_current_benchmark")
  ]);
  if(roster.error||notes.error||cards.error||activityRows.error||actionRows.error||benchmarkResult.error){setError("Manager information could not be loaded. Confirm the affiliate programme database migrations have been installed.");setLoading(false);return;}
  const benchmarkRow=Array.isArray(benchmarkResult.data)?benchmarkResult.data[0]:benchmarkResult.data;
  const activeBenchmark=benchmarkRow?benchmarkRow as BenchmarkPeriod:null;
  setBenchmarkPeriod(activeBenchmark);
  let pointsResult;
  if(pointsView==="monthly"){
   pointsResult=await supabase.rpc("get_affiliate_program_manager_points_leaderboard",{p_period_month:month});
  }else{
   const periodStart=pointsView==="quarterly"?activeBenchmark?.start_date:"1900-01-01";
   const periodEnd=pointsView==="quarterly"?(activeBenchmark&&currentDate()<activeBenchmark.end_date?currentDate():activeBenchmark?.end_date):currentDate();
   if(!periodStart||!periodEnd){setError("The three-month benchmark period could not be loaded. Refresh and try again.");setLoading(false);return;}
   pointsResult=await supabase.rpc("get_affiliate_program_manager_period_leaderboard",{p_period_start:periodStart,p_period_end:periodEnd});
  }
  if(pointsResult.error){setError("The selected affiliate standings could not be loaded. "+pointsResult.error.message);setLoading(false);return;}
  setRows((roster.data||[]) as RosterRow[]);
  setFollowups(Object.fromEntries(((notes.data||[]) as Followup[]).map(n=>[n.member_id,n])));
  setScorecards((cards.data||[]) as Scorecard[]);
  setParticipation((activityRows.data||[]) as Participation[]);
  setComplianceActions((actionRows.data||[]) as ComplianceAction[]);
  setPointsRows((pointsResult.data||[]) as PointsRow[]);
  if(!complianceForm.member_id&&((roster.data||[]) as RosterRow[]).length)setComplianceForm(v=>({...v,member_id:((roster.data||[]) as RosterRow[])[0].member_id}));
  if(!activityForm.member_id&&((roster.data||[]) as RosterRow[]).length)setActivityForm(v=>({...v,member_id:((roster.data||[]) as RosterRow[])[0].member_id}));
  setLoading(false);setError("");
 },[month,pointsView,activityForm.member_id,complianceForm.member_id]);
 useEffect(()=>{void load();},[load]);
 const filtered=useMemo(()=>rows.filter(r=>(filter==="all"||(filter==="inactive"&&r.approved_sales_count===0)||(filter==="active"&&r.approved_sales_count>0)||(filter===r.affiliate_model)||(filter===r.level))&&[r.full_name,r.affiliate_code,r.phone,r.email].join(" ").toLowerCase().includes(search.toLowerCase())),[rows,filter,search]);
 const active=rows.filter(r=>r.approved_sales_count>0).length;
 const achieved=rows.filter(r=>(r.target_sales_amount!==null&&r.target_sales_amount>0?r.sales_target_progress!==null&&r.sales_target_progress>=100:true)&&(r.target_units!==null&&r.target_units>0?r.units_target_progress!==null&&r.units_target_progress>=100:true)&&(r.target_sales_amount!==null&&r.target_sales_amount>0||r.target_units!==null&&r.target_units>0)).length;
 const groupSales=rows.reduce((n,r)=>n+Number(r.approved_sales_amount),0);
 const verifiedReferrals=pointsRows.reduce((n,r)=>n+Number(r.referral_count),0);
 const monthlyPointsTotal=pointsRows.reduce((n,r)=>n+Number(r.points_total),0);
 async function saveFollowup(row:RosterRow){
  if(!supabase)return;const f=followups[row.member_id]||{member_id:row.member_id,contact_status:"not_contacted",followup_note:null,contacted_at:null,next_followup_at:null};
  setBusy(row.member_id);setError("");setNotice("");
  const {data:{session}}=await supabase.auth.getSession();
  const payload={member_id:row.member_id,manager_user_id:session?.user.id,contact_status:f.contact_status,followup_note:f.followup_note||null,contacted_at:f.contact_status==="not_contacted"?null:(f.contacted_at||new Date().toISOString()),next_followup_at:f.next_followup_at||null,updated_at:new Date().toISOString()};
  const {error:e}=await supabase.from("affiliate_program_manager_followups").upsert(payload,{onConflict:"member_id,manager_user_id"});
  if(e)setError(e.message);else setNotice("Follow-up record saved for "+row.affiliate_code+".");
  setBusy(""); 
 }
 async function recordParticipation(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!supabase)return;
  if(!activityForm.member_id){setError("Choose an affiliate first.");return;}
  if(activityForm.participation_status==="completed"&&!activityForm.evidence_reference.trim()){setError("Add an evidence link or reference before recording a completed activity.");return;}
  setBusy("participation");setError("");setNotice("");
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){setError("Please sign in again.");setBusy("");return;}
  const {error:e1}=await supabase.from("affiliate_program_participation_log").insert({
   member_id:activityForm.member_id,activity_type:activityForm.activity_type,
   activity_date:activityForm.activity_date,participation_status:activityForm.participation_status,
   evidence_reference:activityForm.evidence_reference.trim()||null,manager_note:activityForm.manager_note.trim()||null,recorded_by:session.user.id
  });
  if(e1)setError(e1.message);else{setNotice("Participation record saved. The affiliate can see this entry in their portal.");setActivityForm(v=>({...v,evidence_reference:"",manager_note:""}));await load();}
  setBusy("");
 }
 async function recordComplianceAction(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!supabase)return;
  if(!complianceForm.member_id||complianceForm.action_note.trim().length<3){setError("Choose an affiliate and enter a clear note.");return;}
  setBusy("compliance");setError("");setNotice("");let succeeded=false;
  if(["inactivate","reactivate","temporary_restrict","permanent_ban"].includes(complianceForm.action_type)){
   if(adminRole!=="owner"){setError("Only the owner can inactivate, restrict, ban or restore an affiliate account. Inactive membership can be reactivated by the member; use temporary restriction or permanent ban when member self-reactivation must not be available.");setBusy("");return;}
   const nextStatus=complianceForm.action_type==="reactivate"?"active"
    :complianceForm.action_type==="inactivate"?"inactive"
    :complianceForm.action_type==="temporary_restrict"?"restricted":"banned";
   const restrictedUntil=nextStatus==="restricted"
    ? new Date(Date.now()+Number(restrictionDurationDays)*24*60*60*1000).toISOString()
    : null;
   const {error:e1}=await supabase.rpc("affiliate_program_owner_set_member_status",{
    p_member_id:complianceForm.member_id,
    p_status:nextStatus,
    p_reason:complianceForm.action_note.trim(),
    p_restricted_until:restrictedUntil
   });
   if(e1)setError(e1.message);
   else{
    const memberLabel=rows.find(row=>row.member_id===complianceForm.member_id)?.full_name||"The affiliate";
    setNotice(nextStatus==="restricted"
      ? memberLabel+" has been temporarily restricted. The member-facing notice is saved in their affiliate account and access will restore at the scheduled end time."
      : nextStatus==="banned"
        ? memberLabel+" has been permanently banned. The member-facing notice is saved in their affiliate account."
        : nextStatus==="active"
          ? memberLabel+"'s affiliate access has been restored and the decision recorded."
          : memberLabel+"'s affiliate membership has been set to inactive and the decision recorded.");
    succeeded=true;
   }
  } else {
   const {data:{session}}=await supabase.auth.getSession();
   if(!session){setError("Please sign in again.");setBusy("");return;}
   const {error:e1}=await supabase.from("affiliate_program_compliance_actions").insert({member_id:complianceForm.member_id,action_type:complianceForm.action_type,action_note:complianceForm.action_note.trim(),created_by:session.user.id});
   if(e1)setError(e1.message);else{setNotice("Compliance action recorded.");succeeded=true;}
  }
  if(succeeded){setComplianceForm(v=>({...v,action_note:""}));await load();}
  setBusy("");
 }
 async function submitScorecard(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!supabase)return;setBusy("scorecard");setError("");setNotice("");
  const {error:e1}=await supabase.rpc("affiliate_program_save_manager_scorecard",{p_period_month:month,p_inactive_affiliates_contacted:Number(report.contacted),p_reactivated_affiliates:Number(report.reactivated),p_new_recruits:Number(report.recruits),p_recruits_reaching_first_target:Number(report.firstTarget),p_manager_notes:report.notes.trim()||null});
  if(e1)setError(e1.message);else{setNotice("Monthly scorecard saved. Verified sales and target-achievement figures were calculated from approved records.");await load();}
  setBusy("");
 }
 if(loading)return <main className="grid min-h-screen place-items-center bg-[#f5f8f2] text-sm font-semibold text-[#315b43]"><LoaderCircle className="mr-2 animate-spin"/>Loading manager workspace…</main>;
 return <main className="min-h-screen bg-[#f5f8f2] px-4 py-8 text-[#203b2b] sm:px-8"><div className="mx-auto max-w-7xl">
  <div className="flex flex-wrap items-center gap-4"><Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-[#42694b]"><ArrowLeft size={16}/>Admin dashboard</Link>{adminRole === "owner" && <Link href="/admin/affiliate-community" className="inline-flex items-center gap-2 rounded-xl border border-[#dce5db] bg-white px-4 py-2.5 text-xs font-extrabold text-[#24452f]">Community & points settings</Link>}</div>
  <div className="mt-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9b7835]">Affiliate programme operations</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Sales & Growth Manager</h1><p className="mt-2 text-sm text-[#758276]">A practical view of verified team performance, follow-ups and monthly reporting.</p></div><div className="flex flex-wrap items-center gap-2"><input aria-label="Performance month" type="month" value={month.slice(0,7)} onChange={e=>setMonth(e.target.value+"-01")} className="rounded-xl border border-[#dce5db] bg-white px-3 py-2.5 text-xs font-bold"/><button onClick={()=>{setLoading(true);void load();}} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-xs font-bold"><RefreshCw size={14}/>Refresh</button></div></div>
  {error&&<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="mt-5 rounded-xl border border-[#dce9dc] bg-[#edf4e9] p-3 text-sm text-[#315b43]">{notice}</p>}
  <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{[{name:"Programme members",value:rows.length,icon:Users},{name:"With approved sales",value:active,icon:TrendingUp},{name:"Monthly target achievers",value:achieved,icon:Target},{name:"Activated affiliate recruits",value:verifiedReferrals,icon:Users},{name:"Verified group sales",value:money(groupSales),icon:ClipboardList}].map(x=><article key={x.name} className="rounded-2xl border border-white bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-xs font-semibold text-[#819084]">{x.name}<x.icon size={18} className="text-[#477554]"/></div><p className="mt-3 text-2xl font-black">{x.value}</p></article>)}</div>
  <section className="mt-6 rounded-2xl border bg-white p-5 sm:p-6">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h2 className="font-black">Affiliate standings</h2>
     <p className="mt-1 text-xs text-[#879487]">{pointsView==="monthly"?new Date(month+"T00:00:00").toLocaleDateString("en-NG",{month:"long",year:"numeric"}):pointsView==="quarterly"&&benchmarkPeriod?"3-month benchmark · "+periodDateLabel(benchmarkPeriod.start_date)+" – "+periodDateLabel(benchmarkPeriod.end_date<currentDate()?benchmarkPeriod.end_date:currentDate()):"All-time verified records"} · Points: verified social-media, WhatsApp-status and group activities, activated affiliate recruitment referrals, and approved paid product sales.</p>
    </div>
    <span className="rounded-full bg-[#edf3e9] px-3 py-1.5 text-[10px] font-black text-[#315b43]">{monthlyPointsTotal} points in view</span>
   </div>
   <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-[#e4e9e1] bg-[#f7f9f5] p-1">
    <button type="button" onClick={()=>setPointsView("monthly")} className={"min-h-10 rounded-lg px-2 text-[9px] font-black transition "+(pointsView==="monthly"?"bg-[#1b2920] text-white shadow-sm":"text-[#637267] hover:bg-white")}>Monthly</button>
    <button type="button" onClick={()=>setPointsView("quarterly")} className={"min-h-10 rounded-lg px-2 text-[9px] font-black transition "+(pointsView==="quarterly"?"bg-[#1b2920] text-white shadow-sm":"text-[#637267] hover:bg-white")}>Quarterly</button>
    <button type="button" onClick={()=>setPointsView("all_time")} className={"min-h-10 rounded-lg px-2 text-[9px] font-black transition "+(pointsView==="all_time"?"bg-[#1b2920] text-white shadow-sm":"text-[#637267] hover:bg-white")}>All-time</button>
   </div>
   <div className="mt-4 overflow-hidden rounded-xl border border-[#e7ece5]">
    <div className="overflow-x-auto">
     <table className="w-full table-fixed border-collapse text-left text-xs">
      <thead className="bg-[#f7f9f5]"><tr className="border-b text-[8px] uppercase tracking-wider text-[#89968a] sm:text-[9px]">
       <th className="w-[42px] px-1.5 py-3 sm:w-[64px] sm:px-3">Rank</th>
       <th className="px-1.5 py-3 sm:px-3">Affiliate</th>
       <th className="w-[54px] px-1 py-3 text-center sm:w-[90px] sm:px-3">Activity</th>
       <th className="w-[58px] px-1 py-3 text-center sm:w-[96px] sm:px-3">Sales</th>
       <th className="hidden w-[112px] px-3 py-3 text-center sm:table-cell">New affiliates</th>
       <th className="w-[70px] px-1.5 py-3 text-right sm:w-[96px] sm:px-3">Total points</th>
      </tr></thead>
      <tbody className="divide-y divide-[#edf1e9]">{pointsRows.map(row=>{
       const rankMedal=row.rank_position===1?"🥇":row.rank_position===2?"🥈":row.rank_position===3?"🥉":null;
       return <tr key={row.member_id}>
       <td className="px-1.5 py-3 text-center text-[10px] font-black text-[#315b43] sm:px-3 sm:text-xs">{rankMedal?<span role="img" aria-label={row.rank_position===1?"Gold medal, first place":row.rank_position===2?"Silver medal, second place":"Bronze medal, third place"} title={row.rank_position===1?"1st place":row.rank_position===2?"2nd place":"3rd place"} className="text-base">{rankMedal}</span>:"#"+row.rank_position}</td>
       <td className="truncate px-1.5 py-3 text-[9px] font-bold sm:px-3 sm:text-xs">{row.display_name}</td>
       <td className="px-1 py-3 text-center text-[9px] sm:px-3 sm:text-xs">{row.activity_count}</td>
       <td className="px-1 py-3 text-center text-[9px] font-semibold sm:px-3 sm:text-xs">{row.approved_sales_count}</td>
       <td className="hidden px-3 py-3 text-center sm:table-cell">{row.referral_count}</td>
       <td className="px-1.5 py-3 text-right text-[9px] font-black tabular-nums sm:px-3 sm:text-xs">{row.points_total}</td>
      </tr>;
      })}</tbody>
     </table>
    </div>
   </div>
   {!pointsRows.length&&<p className="mt-4 rounded-lg border border-dashed p-5 text-center text-xs text-[#879487]">No verified records are available for this period yet.</p>}
  </section>
  <section className="mt-6 rounded-2xl border bg-white p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-black">Affiliate team</h2><p className="mt-1 text-xs text-[#879487]">Only approved, fully paid sales count towards verified performance.</p></div><div className="flex flex-wrap gap-2"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, code or contact" className="rounded-lg border px-3 py-2 text-xs"/><select value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-lg border bg-white px-3 py-2 text-xs"><option value="all">All affiliates</option><option value="active">With approved sales</option><option value="inactive">No approved sales</option><option value="inactive_status">Inactive membership</option><option value="restricted">Temporarily restricted</option><option value="banned">Permanently banned</option><option value="reseller">Reseller model</option><option value="commission">Customer referral model</option><option value="both">Combined model</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div></div>
   <div className="mt-5 space-y-3">{filtered.map(row=>{const f=followups[row.member_id]||{member_id:row.member_id,contact_status:"not_contacted",followup_note:null,contacted_at:null,next_followup_at:null};return <article key={row.member_id} className="rounded-xl border border-[#e7ece5] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap gap-2"><span className="rounded-full bg-[#edf3e9] px-2.5 py-1 text-[9px] font-black uppercase text-[#315b43]">{label(row.affiliate_model)}</span><span className="rounded-full bg-[#f4f6f1] px-2.5 py-1 text-[9px] font-black uppercase text-[#657765]">{label(row.level)}</span><span className={"rounded-full px-2.5 py-1 text-[9px] font-black uppercase "+(row.member_status==="active"?"bg-[#edf3e9] text-[#315b43]":"bg-[#f7eeee] text-[#8a4b4b]")}>{label(row.member_status)}</span><span className="text-[10px] font-bold text-[#849184]">{row.affiliate_code}</span></div><h3 className="mt-2 font-bold">{row.full_name}</h3><p className="mt-1 text-xs text-[#718174]">{row.phone} · {row.email}{row.location?" · "+row.location:""}</p></div><div className="text-right"><p className="text-sm font-black">{money(Number(row.approved_sales_amount))}</p><p className="text-[10px] text-[#8a9787]">{row.approved_units} units · {row.approved_sales_count} approved sales</p></div></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-4"><div className="rounded-lg bg-[#f7f9f5] p-3"><p className="text-[9px] font-bold uppercase text-[#829083]">Sales target</p><p className="mt-1 text-sm font-black">{row.target_sales_amount===null?"Not assigned":money(Number(row.target_sales_amount))}</p><p className="text-[10px] text-[#839084]">{row.sales_target_progress===null?"":Math.round(row.sales_target_progress)+"% complete"}</p></div><div className="rounded-lg bg-[#f7f9f5] p-3"><p className="text-[9px] font-bold uppercase text-[#829083]">Unit target</p><p className="mt-1 text-sm font-black">{row.target_units===null?"Not assigned":row.target_units}</p><p className="text-[10px] text-[#839084]">{row.units_target_progress===null?"":Math.round(row.units_target_progress)+"% complete"}</p></div><div className="rounded-lg bg-[#f7f9f5] p-3"><p className="text-[9px] font-bold uppercase text-[#829083]">Pending submissions</p><p className="mt-1 text-sm font-black">{row.pending_sales_count}</p></div><div className="rounded-lg bg-[#f7f9f5] p-3"><p className="text-[9px] font-bold uppercase text-[#829083]">Latest verified sale</p><p className="mt-1 text-sm font-black">{row.latest_approved_sale_date?new Date(row.latest_approved_sale_date).toLocaleDateString("en-NG"):"None yet"}</p></div></div>
    <div className="mt-4 grid gap-3 md:grid-cols-[.8fr_1.2fr_1fr_auto]"><label className="text-[10px] font-bold text-[#607465]">Follow-up status<select value={f.contact_status} onChange={e=>setFollowups(v=>({...v,[row.member_id]:{...f,contact_status:e.target.value}}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs">{statuses.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label><label className="text-[10px] font-bold text-[#607465]">Follow-up note<textarea rows={2} maxLength={4000} value={f.followup_note||""} onChange={e=>setFollowups(v=>({...v,[row.member_id]:{...f,followup_note:e.target.value}}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs" placeholder="Record the conversation or next action"/></label><label className="text-[10px] font-bold text-[#607465]">Next follow-up date<input type="date" value={f.next_followup_at?.slice(0,10)||""} onChange={e=>setFollowups(v=>({...v,[row.member_id]:{...f,next_followup_at:e.target.value||null}}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs"/></label><button disabled={busy===row.member_id} onClick={()=>void saveFollowup(row)} className="self-end rounded-lg bg-[#0b6849] px-4 py-3 text-xs font-bold text-white disabled:opacity-50">{busy===row.member_id?"Saving…":"Save follow-up"}</button></div>
   </article>})}{filtered.length===0&&<p className="py-8 text-center text-sm text-[#879487]">No affiliates match this filter.</p>}</div>
  </section>
  <section className="mt-6 grid gap-5 xl:grid-cols-[.9fr_1.1fr]"><div className="rounded-2xl border bg-white p-5 sm:p-6"><h2 className="font-black">Record affiliate participation</h2><p className="mt-1 text-xs leading-5 text-[#879487]">Record observed or confirmed participation in brand activities. Use notes for context or follow-up. Do not record unverified assumptions.</p><form onSubmit={recordParticipation} className="mt-4 space-y-3"><label className="block text-[10px] font-bold text-[#607465]">Affiliate<select required value={activityForm.member_id} onChange={e=>setActivityForm(v=>({...v,member_id:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs"><option value="">Choose affiliate</option>{rows.map(r=><option key={r.member_id} value={r.member_id}>{r.full_name} · {r.affiliate_code}</option>)}</select></label><div className="grid gap-3 sm:grid-cols-2"><label className="text-[10px] font-bold text-[#607465]">Activity<select value={activityForm.activity_type} onChange={e=>setActivityForm(v=>({...v,activity_type:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs">{[["social_media_engagement","Social media engagement"],["whatsapp_status","WhatsApp status participation"],["affiliate_group_participation","Affiliate group participation"],["training","Training"],["campaign_participation","Campaign participation"],["product_knowledge","Product knowledge"],["customer_engagement","Customer engagement"],["brand_guideline_compliance","Brand representation"],["sales_reporting","Sales reporting"],["other","Other"]].map(([value,title])=><option key={value} value={value}>{title}</option>)}</select></label><label className="text-[10px] font-bold text-[#607465]">Activity date<input required type="date" value={activityForm.activity_date} onChange={e=>setActivityForm(v=>({...v,activity_date:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs"/><span className="mt-1 block text-[10px] font-normal text-[#879487]">{new Date(activityForm.activity_date+"T12:00:00").toLocaleDateString("en-NG",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</span></label></div><label className="block text-[10px] font-bold text-[#607465]">Participation outcome<select value={activityForm.participation_status} onChange={e=>setActivityForm(v=>({...v,participation_status:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs"><option value="completed">Completed</option><option value="missed">Missed</option><option value="excused">Excused</option><option value="follow_up_required">Follow-up required</option></select></label><label className="block text-[10px] font-bold text-[#607465]">Evidence link or reference {activityForm.participation_status==="completed"&&<span className="text-[#a35a4c]">Required for completed activities</span>}<input required={activityForm.participation_status==="completed"} maxLength={1000} value={activityForm.evidence_reference} onChange={e=>setActivityForm(v=>({...v,evidence_reference:e.target.value}))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs" placeholder="Post URL, screenshot reference or activity link"/></label><label className="block text-[10px] font-bold text-[#607465]">Manager note<textarea rows={3} maxLength={1500} value={activityForm.manager_note} onChange={e=>setActivityForm(v=>({...v,manager_note:e.target.value}))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs" placeholder="Add context or any follow-up needed"/></label><button disabled={busy==="participation"||rows.length===0} className="rounded-xl bg-[#0b6849] px-5 py-3 text-xs font-bold text-white disabled:opacity-50">{busy==="participation"?"Saving…":"Save participation record"}</button></form></div><div className="rounded-2xl border bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-black">Recent participation records</h2><p className="mt-1 text-xs text-[#879487]">These records are visible to the relevant affiliate in their portal.</p></div><span className="rounded-full bg-[#edf3e9] px-3 py-1 text-[10px] font-black text-[#315b43]">{participation.length} records</span></div><div className="mt-4 space-y-2">{participation.slice(0,30).map(p=>{const person=rows.find(r=>r.member_id===p.member_id);return <article key={p.id} className="rounded-xl bg-[#f7f9f5] p-3"><div className="flex flex-wrap justify-between gap-2"><div><b className="text-xs">{person?.full_name||"Affiliate"} · {person?.affiliate_code||""}</b><p className="mt-1 text-[10px] text-[#718174]">{label(p.activity_type)} · {new Date(p.activity_date+"T12:00:00").toLocaleDateString("en-NG",{weekday:"short",day:"numeric",month:"short"})}</p></div><span className="text-[10px] font-bold">{label(p.participation_status)}</span></div>{p.evidence_reference&&<p className="mt-2 break-words text-[10px] leading-5 text-[#607465]">Evidence: {(p.evidence_reference.startsWith("https://")||p.evidence_reference.startsWith("http://"))?<a href={p.evidence_reference} target="_blank" rel="noreferrer" className="font-bold underline">Open reference</a>:p.evidence_reference}</p>}{p.manager_note&&<p className="mt-2 text-[10px] leading-5 text-[#718174]">{p.manager_note}</p>}</article>})}{!participation.length&&<p className="py-8 text-center text-xs text-[#879487]">No participation records yet.</p>}</div></div></section>
 <section id="affiliate-account-controls" className="mt-6 grid gap-5 xl:grid-cols-[.9fr_1.1fr] scroll-mt-24"><div className="rounded-2xl border bg-white p-5 sm:p-6"><h2 className="font-black">Participation follow-up and account controls</h2><p className="mt-1 text-xs leading-5 text-[#879487]">Record coaching notes and warnings, or use the owner-only controls to temporarily restrict access, permanently ban an account or restore membership. Each restriction creates a notice in the member’s account history. Temporary restrictions expire automatically; permanent bans require an owner decision to lift.</p><form onSubmit={recordComplianceAction} className="mt-4 space-y-3"><label className="block text-[10px] font-bold text-[#607465]">Affiliate<select required value={complianceForm.member_id} onChange={e=>setComplianceForm(v=>({...v,member_id:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs"><option value="">Choose affiliate</option>{rows.map(r=><option key={r.member_id} value={r.member_id}>{r.full_name} · {r.affiliate_code}</option>)}</select></label><label className="block text-[10px] font-bold text-[#607465]">Action<select value={complianceForm.action_type} onChange={e=>setComplianceForm(v=>({...v,action_type:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs"><option value="reminder">Reminder</option><option value="personal_follow_up">Personal follow-up</option><option value="formal_warning">Formal warning</option>{adminRole==="owner"&&<><option value="inactivate">Set membership inactive (member can reactivate)</option><option value="temporary_restrict">Temporarily restrict access</option><option value="permanent_ban">Permanently ban account</option><option value="reactivate">Restore / reactivate access</option></>}</select></label>{complianceForm.action_type==="temporary_restrict"&&<label className="block text-[10px] font-bold text-[#607465]">Restriction duration<select value={restrictionDurationDays} onChange={e=>setRestrictionDurationDays(e.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-xs"><option value="1">1 day</option><option value="3">3 days</option><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option><option value="60">60 days</option><option value="90">90 days</option></select><span className="mt-1 block text-[9px] font-normal text-[#879487]">Access will be restored automatically when this period ends.</span></label>}
   <label className="block text-[10px] font-bold text-[#607465]">Reason / follow-up note<textarea required minLength={3} maxLength={2000} rows={4} value={complianceForm.action_note} onChange={e=>setComplianceForm(v=>({...v,action_note:e.target.value}))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs" placeholder="Record what happened, support offered and the next expectation"/></label><button disabled={busy==="compliance"||rows.length===0} className="rounded-xl bg-[#0b6849] px-5 py-3 text-xs font-bold text-white disabled:opacity-50">{busy==="compliance"?"Saving…":"Record action"}</button></form><p className="mt-3 text-[10px] leading-5 text-[#879487]">Use restrictions proportionately and document the reason clearly. Temporary restrictions can run for 1–90 days. A permanent ban has no automatic end date. The affiliate sees the decision, reason and any scheduled expiry when they next open their account. Existing inactive-member history and sales records are retained.</p></div><div className="rounded-2xl border bg-white p-5 sm:p-6"><h2 className="font-black">Compliance history</h2><div className="mt-4 space-y-2">{complianceActions.slice(0,35).map(a=>{const person=rows.find(r=>r.member_id===a.member_id);return <article key={a.id} className="rounded-xl bg-[#f7f9f5] p-3"><div className="flex flex-wrap justify-between gap-2"><div><b className="text-xs">{person?.full_name||"Affiliate"} · {person?.affiliate_code||""}</b><p className="mt-1 text-[10px] text-[#718174]">{label(a.action_type)} · {new Date(a.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div></div><p className="mt-2 text-[10px] leading-5 text-[#718174]">{a.action_note}</p></article>})}{!complianceActions.length&&<p className="py-8 text-center text-xs text-[#879487]">No compliance actions recorded yet.</p>}</div></div></section>
 <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1fr]"><section className="rounded-2xl border bg-white p-5 sm:p-6"><h2 className="font-black">Submit monthly scorecard</h2><p className="mt-1 text-xs leading-5 text-[#879487]">Verified sales, active sellers and target achievers are calculated automatically. Enter the operational activity figures and a concise report.</p><form onSubmit={submitScorecard} className="mt-4 space-y-3"><div className="grid grid-cols-2 gap-3">{[{key:"contacted",label:"Inactive affiliates contacted"},{key:"reactivated",label:"Affiliates reactivated"},{key:"recruits",label:"New recruits"},{key:"firstTarget",label:"Recruits reaching first target"}].map(x=><label key={x.key} className="text-[10px] font-bold text-[#607465]">{x.label}<input required min="0" step="1" type="number" value={report[x.key as keyof typeof report] as string} onChange={e=>setReport(v=>({...v,[x.key]:e.target.value}))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs"/></label>)}</div><label className="block text-[10px] font-bold text-[#607465]">Key obstacles, actions and next priorities<textarea rows={4} maxLength={4000} value={report.notes} onChange={e=>setReport(v=>({...v,notes:e.target.value}))} className="mt-1 w-full rounded-lg border px-3 py-2.5 text-xs"/></label><button disabled={busy==="scorecard"} className="rounded-xl bg-[#0b6849] px-5 py-3 text-xs font-bold text-white disabled:opacity-50">{busy==="scorecard"?"Saving…":"Save monthly scorecard"}</button></form></section>
   <section className="rounded-2xl border bg-white p-5 sm:p-6"><h2 className="font-black">Previous scorecards</h2><div className="mt-4 space-y-3">{scorecards.map(s=><article key={s.id} className="rounded-xl bg-[#f7f9f5] p-4"><div className="flex justify-between gap-2"><b className="text-sm">{new Date(s.period_month+"T00:00:00").toLocaleDateString("en-NG",{month:"long",year:"numeric"})}</b><span className="text-xs font-black">{money(Number(s.verified_group_sales_amount))}</span></div><p className="mt-2 text-[10px] text-[#718174]">{s.affiliates_with_verified_sales} affiliates with sales · {s.target_achievers} target achievers · {s.reactivated_affiliates} reactivated</p>{s.manager_notes&&<p className="mt-2 text-xs leading-5 text-[#607465]">{s.manager_notes}</p>}</article>)}{!scorecards.length&&<p className="py-6 text-sm text-[#879487]">No submitted scorecards yet.</p>}</div></section></div>
  <p className="mt-6 flex items-center gap-2 text-[10px] text-[#8b988c]"><ShieldCheck size={13}/> The manager cannot verify sales, record stock transfers, view payout details or approve rewards. These remain owner-controlled.</p>
 </div></main>;
}
