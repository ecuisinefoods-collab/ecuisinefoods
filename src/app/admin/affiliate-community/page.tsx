"use client";
import { useCallback,useEffect,useState,type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft,Check,Edit2,ExternalLink,LoaderCircle,Plus,Save,Trash2,Users,X } from "lucide-react";
import { supabase } from "@/lib/supabase";
type CommunityLink={id:string;platform:string;label:string;url:string};
type BenchmarkPeriod={start_date:string;end_date:string;created_at:string};
type Points={social_media_engagement:number;whatsapp_status:number;affiliate_group_participation:number;referral:number;sale:number};
const defaults:Points={social_media_engagement:1,whatsapp_status:1,affiliate_group_participation:1,referral:1,sale:3};
const activities:{title:string;detail:string;valueKey:keyof Points}[]=[
{title:"Verified engagement",detail:"One point for each completed social media engagement, approved WhatsApp status share or constructive affiliate-group participation.",valueKey:"social_media_engagement"},
{title:"Successful affiliate recruitment",detail:"One point when an affiliate referred by a member is approved and their affiliate membership is activated.",valueKey:"referral"},
{title:"Approved product sales",detail:"Base points per kilogram sold after management approval and payment verification. The current rate is 3 points per kg; 500g earns 1.5 points.",valueKey:"sale"}
];
const validUrl=(value:string)=>{try{const parsed=new URL(value);return parsed.protocol==="https:"||parsed.protocol==="http:";}catch{return false;}};
export default function AffiliateCommunitySettingsPage(){
const [links,setLinks]=useState<CommunityLink[]>([]);const [points,setPoints]=useState<Points>(defaults);
const [maintenanceMode,setMaintenanceMode]=useState(false);
const [maintenanceMessage,setMaintenanceMessage]=useState("The affiliate portal is temporarily under maintenance. Please check back soon.");
const [newLink,setNewLink]=useState({platform:"WhatsApp",label:"",url:""});const [editingId,setEditingId]=useState<string|null>(null);const [loading,setLoading]=useState(true);
const [saving,setSaving]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
const [benchmarkPeriod,setBenchmarkPeriod]=useState<BenchmarkPeriod|null>(null);
const [showBenchmarkResetConfirmation,setShowBenchmarkResetConfirmation]=useState(false);
const [benchmarkResetReason,setBenchmarkResetReason]=useState("");
const [benchmarkSaving,setBenchmarkSaving]=useState(false);
const load=useCallback(async()=>{
if(!supabase){setError("Database connection is not configured.");setLoading(false);return;}
const {data:{session}}=await supabase.auth.getSession();if(!session){setError("Please sign in through the admin dashboard.");setLoading(false);return;}
const {data:admin,error:adminError}=await supabase.from("admin_profiles").select("role,is_active").eq("user_id",session.user.id).maybeSingle();
if(adminError||!admin?.is_active||admin.role!=="owner"){setError("Only the account owner can manage affiliate community links and points.");setLoading(false);return;}
const [settingsResult,benchmarkResult]=await Promise.all([
supabase.from("affiliate_program_portal_settings").select("community_links,points_config,maintenance_mode,maintenance_message").eq("id","default").maybeSingle(),
supabase.rpc("get_affiliate_program_current_benchmark")
]);
if(settingsResult.error||benchmarkResult.error){setError("Affiliate settings could not be loaded. Please confirm the latest database migration is installed.");setLoading(false);return;}
const data=settingsResult.data;
const benchmarkRow=Array.isArray(benchmarkResult.data)?benchmarkResult.data[0]:benchmarkResult.data;
setBenchmarkPeriod(benchmarkRow?benchmarkRow as BenchmarkPeriod:null);
setLinks(Array.isArray(data?.community_links)?data.community_links as CommunityLink[]:[]);setPoints({...defaults,...(data?.points_config||{})});
setMaintenanceMode(data?.maintenance_mode===true);
setMaintenanceMessage(typeof data?.maintenance_message==="string"&&data.maintenance_message.trim()?data.maintenance_message:"The affiliate portal is temporarily under maintenance. Please check back soon.");
setError("");setLoading(false);
},[]);
useEffect(()=>{void load();},[load]);
function addLink(event:FormEvent<HTMLFormElement>){event.preventDefault();const label=newLink.label.trim(),url=newLink.url.trim();if(!label||!validUrl(url)){setError("Enter a link name and a valid http or https URL.");return;}
if(editingId){setLinks(current=>current.map(item=>item.id===editingId?{...item,platform:newLink.platform,label,url}:item));}
else{setLinks(current=>[...current,{id:crypto.randomUUID(),platform:newLink.platform,label,url}]);}
setNewLink({platform:"WhatsApp",label:"",url:""});setEditingId(null);setError("");}
function editLink(link:CommunityLink){setEditingId(link.id);setNewLink({platform:link.platform,label:link.label,url:link.url});setError("");setNotice("");}
function cancelEdit(){setEditingId(null);setNewLink({platform:"WhatsApp",label:"",url:""});}
async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!supabase)return;
if(links.some(link=>!link.label.trim()||!validUrl(link.url))){setError("Every community link must have a name and a valid URL.");return;}
if(Object.values(points).some(value=>!Number.isInteger(value)||value<0||value>1000000)){setError("Point values must be whole numbers between 0 and 1,000,000.");return;}
setSaving(true);setError("");setNotice("");const {data:{session}}=await supabase.auth.getSession();if(!session){setError("Your session has expired. Please sign in again.");setSaving(false);return;}
const {error:saveError}=await supabase.from("affiliate_program_portal_settings").upsert({id:"default",community_links:links,points_config:points,maintenance_mode:maintenanceMode,maintenance_message:maintenanceMessage.trim()||"The affiliate portal is temporarily under maintenance. Please check back soon.",updated_by:session.user.id,updated_at:new Date().toISOString()},{onConflict:"id"});
if(saveError)setError("We could not save these settings. "+saveError.message);else setNotice("Affiliate community links, maintenance settings and points have been saved. The member portal will reflect the update immediately.");setSaving(false);}
async function startNewBenchmark(){
if(!supabase)return;
const reason=benchmarkResetReason.trim();
if(!reason){setError("Add a reason before starting a new benchmark.");return;}
setBenchmarkSaving(true);setError("");setNotice("");
const {data,error:resetError}=await supabase.rpc("affiliate_program_owner_reset_benchmark",{p_reason:reason});
if(resetError){setError("The new benchmark could not be started. "+resetError.message);}
else{
const row=Array.isArray(data)?data[0]:data;
setBenchmarkPeriod(row?row as BenchmarkPeriod:null);
setShowBenchmarkResetConfirmation(false);
setBenchmarkResetReason("");
setNotice("A new three-month benchmark has started. The previous period and all-time records have been retained.");
}
setBenchmarkSaving(false);
}
async function saveMaintenance(){
if(!supabase)return;
setSaving(true);setError("");setNotice("");
const {data:{session}}=await supabase.auth.getSession();
if(!session){setError("Your session has expired. Please sign in again.");setSaving(false);return;}
const {error:saveError}=await supabase.from("affiliate_program_portal_settings").update({
maintenance_mode:maintenanceMode,
maintenance_message:maintenanceMessage.trim()||"The affiliate portal is temporarily under maintenance. Please check back soon.",
updated_by:session.user.id,
updated_at:new Date().toISOString()
}).eq("id","default");
if(saveError)setError("Maintenance settings could not be saved. "+saveError.message);
else setNotice(maintenanceMode?"Maintenance mode is ON. Active affiliate members will see the notice when they open their dashboard.":"Maintenance mode is OFF. The affiliate member dashboard is available again.");
setSaving(false);
}
if(loading)return <main className="grid min-h-screen place-items-center bg-black text-sm font-semibold text-white"><LoaderCircle className="mr-2 animate-spin"/>Loading affiliate settings…</main>;
return <main className="min-h-screen bg-black px-4 py-8 text-white sm:px-8"><div className="mx-auto max-w-5xl">
<Link href="/admin/affiliate-manager" className="inline-flex items-center gap-2 text-sm font-semibold text-[#c7c7c7]"><ArrowLeft size={16}/>Affiliate manager</Link>
<header className="mt-6 border-b border-[#303030] pb-6"><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#b99a5b]">Affiliate programme controls</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Community & portal settings</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#bdbdbd]">Manage the groups affiliates can join and set the monthly leaderboard points for verified participation and sales.</p></header>
<section className="mt-6 rounded-2xl border border-[#4a402f] bg-[#0b0a08] p-5 sm:p-7">
<div className="flex flex-wrap items-start justify-between gap-4">
<div className="max-w-2xl">
<p className="text-[10px] font-black uppercase tracking-[.18em] text-[#c7aa68]">Reporting cycle</p>
<h2 className="mt-2 text-lg font-black">Three-month benchmark</h2>
<p className="mt-2 text-xs leading-6 text-[#bcbcbc]">This period sets the starting point for quarterly standings. A reset archives the current period and opens a fresh three-month window. It does not delete affiliate accounts, verified activity, sale records, payouts or all-time records.</p>
</div>
<div className="min-w-[190px] rounded-xl border border-[#3b3327] bg-black px-4 py-3">
<p className="text-[9px] font-bold uppercase tracking-wide text-[#a88d5b]">Current period</p>
<p className="mt-2 text-sm font-black text-white">{benchmarkPeriod?new Date(benchmarkPeriod.start_date+"T12:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"}):"Not available"}</p>
<p className="text-xs text-[#aaa]">to {benchmarkPeriod?new Date(benchmarkPeriod.end_date+"T12:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"}):"—"}</p>
</div>
</div>
{!showBenchmarkResetConfirmation?(
<button type="button" onClick={()=>{setShowBenchmarkResetConfirmation(true);setError("");setNotice("");}} disabled={benchmarkSaving} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg border border-[#b99a5b] bg-[#d7c08a] px-5 py-3 text-xs font-black text-[#17130a] hover:bg-[#e6d4a5] disabled:opacity-50">Start a new 3-month benchmark</button>
):(
<div className="mt-5 rounded-xl border border-[#655337] bg-[#11100c] p-4">
<p className="text-sm font-black text-white">Confirm new benchmark</p>
<p className="mt-1 text-xs leading-5 text-[#aaa]">The current period will be archived. New quarterly standings start from today; historic records remain available in All-time.</p>
<label className="mt-3 block text-[10px] font-bold text-[#ccc]">Reason for reset
<input value={benchmarkResetReason} onChange={e=>setBenchmarkResetReason(e.target.value)} maxLength={300} placeholder="For example: start of a new reporting cycle" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#454545] bg-black px-3 py-2.5 text-sm text-white placeholder:text-[#777]"/></label>
<div className="mt-3 flex flex-wrap gap-2">
<button type="button" disabled={benchmarkSaving||!benchmarkResetReason.trim()} onClick={()=>void startNewBenchmark()} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#d7c08a] px-4 py-2.5 text-xs font-black text-[#17130a] disabled:opacity-50">{benchmarkSaving?"Starting…":"Confirm and start new period"}</button>
<button type="button" disabled={benchmarkSaving} onClick={()=>{setShowBenchmarkResetConfirmation(false);setBenchmarkResetReason("");}} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#444] px-4 py-2.5 text-xs font-bold text-[#ddd]">Cancel</button>
</div>
</div>
)}
</section>
{error&&<p role="alert" className="mt-5 rounded-xl border border-[#743535] bg-[#170909] p-3 text-sm text-[#ffcaca]">{error}</p>}{notice&&<p role="status" className="mt-5 rounded-xl border border-[#315b43] bg-[#07150d] p-3 text-sm text-[#d8f0dc]">{notice}</p>}
<section className="mt-6 rounded-2xl border border-[#303030] bg-[#050505] p-5 sm:p-7"><div className="flex items-center gap-3"><Users size={20}/><div><h2 className="text-lg font-black">Affiliate community links</h2><p className="mt-1 text-xs text-[#aaa]">These appear in the affiliate portal as clearly labelled social and group buttons.</p></div></div>
<div className="mt-5 space-y-2">{links.map(link=><article key={link.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#292929] bg-black p-3"><div className="min-w-0"><p className="text-sm font-bold">{link.label}</p><p className="mt-1 text-[10px] text-[#999]">{link.platform} · <span className="break-all">{link.url}</span></p></div><div className="flex items-center gap-2"><a href={link.url} target="_blank" rel="noreferrer" aria-label={"Open "+link.label} className="rounded-lg border border-[#444] p-2 text-[#ddd]"><ExternalLink size={15}/></a><button type="button" onClick={()=>editLink(link)} aria-label={"Edit "+link.label} className="inline-flex items-center gap-1.5 rounded-lg border border-[#444] px-3 py-2 text-[10px] font-bold text-white hover:bg-[#1b1b1b]"><Edit2 size={13}/>Edit</button><button type="button" onClick={()=>{setLinks(current=>current.filter(item=>item.id!==link.id));if(editingId===link.id)cancelEdit();}} aria-label={"Remove "+link.label} className="rounded-lg border border-[#553333] p-2 text-[#f0aaaa]"><Trash2 size={15}/></button></div></article>)}
{!links.length&&<p className="rounded-xl border border-dashed border-[#383838] p-5 text-center text-xs text-[#888]">No community links have been added yet.</p>}</div>
<form onSubmit={addLink} className="mt-5 grid gap-3 sm:grid-cols-[.8fr_1fr_1.5fr_auto]">
<label className="text-[10px] font-bold text-[#ccc]">Platform<select value={newLink.platform} onChange={e=>setNewLink(v=>({...v,platform:e.target.value}))} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 text-sm text-white"><option>WhatsApp</option><option>Facebook</option><option>Instagram</option><option>Telegram</option><option>TikTok</option><option>Other</option></select></label>
<label className="text-[10px] font-bold text-[#ccc]">Button label<input required value={newLink.label} onChange={e=>setNewLink(v=>({...v,label:e.target.value}))} placeholder="Main WhatsApp community" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 text-sm text-white placeholder:text-[#777]"/></label>
<label className="text-[10px] font-bold text-[#ccc]">Group or profile URL<input required type="url" value={newLink.url} onChange={e=>setNewLink(v=>({...v,url:e.target.value}))} placeholder="https://" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 text-sm text-white placeholder:text-[#777]"/></label>
<div className="mt-auto flex gap-2"><button className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-white bg-white px-4 text-xs font-black text-black">{editingId?<><Check size={15}/>Save changes</>:<><Plus size={15}/>Add link</>}</button>{editingId&&<button type="button" onClick={cancelEdit} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-[#444] px-3 text-xs font-bold text-[#ddd]"><X size={14}/>Cancel</button>}</div></form></section>
<section className="mt-5 rounded-2xl border border-[#303030] bg-[#050505] p-5 sm:p-7">
<div className="flex flex-wrap items-start justify-between gap-4">
<div className="max-w-2xl"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#c7aa68]">Member portal availability</p><h2 className="mt-2 text-lg font-black">Maintenance mode</h2>
<p className="mt-2 text-xs leading-6 text-[#aaa]">Temporarily replace the active affiliate dashboard with a maintenance notice while you work on the website or programme. Admin access remains available.</p></div>
<label className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-[#444] bg-black px-4 py-3 text-xs font-bold">
<input type="checkbox" checked={maintenanceMode} onChange={event=>setMaintenanceMode(event.target.checked)} className="h-4 w-4 accent-[#c8ad70]"/>
<span>{maintenanceMode?"Maintenance is ON":"Maintenance is OFF"}</span>
</label>
</div>
<label className="mt-4 block text-[10px] font-bold text-[#ccc]">Message shown to affiliate members
<textarea rows={3} maxLength={500} value={maintenanceMessage} onChange={event=>setMaintenanceMessage(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#444] bg-black px-3 py-3 text-sm text-white placeholder:text-[#777]" placeholder="The affiliate portal is temporarily under maintenance. Please check back soon."/></label>
<p className="mt-2 text-[10px] leading-5 text-[#999]">Switching this on affects the affiliate member portal only. It does not disable the storefront or the admin dashboard. Remember to switch it off when your updates are complete.</p>
<div className="mt-4 flex justify-end"><button type="button" onClick={()=>void saveMaintenance()} disabled={saving} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-white bg-white px-5 py-2.5 text-xs font-black text-black disabled:opacity-50">{saving?<LoaderCircle size={14} className="animate-spin"/>:<Save size={14}/>}Save maintenance setting</button></div>
</section>

<section className="mt-5 rounded-2xl border border-[#303030] bg-[#050505] p-5 sm:p-7">
<h2 className="text-lg font-black">Monthly leaderboard scoring</h2>
<p className="mt-1 text-xs leading-5 text-[#aaa]">The monthly competition follows the programme’s fixed scoring rules.</p>
<form onSubmit={save} className="mt-5">
<div className="divide-y divide-[#292929]">
{activities.map(item=><div key={item.title} className="grid gap-2 py-4 sm:grid-cols-[1fr_120px] sm:items-center">
<span><b className="block text-sm">{item.title}</b><span className="mt-1 block text-[10px] leading-5 text-[#999]">{item.detail}</span></span>
<span className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#3d3d3d] bg-black px-3 text-sm font-black text-[#e4c77e]">{points[item.valueKey]} point{points[item.valueKey]===1?"":"s"}</span>
</div>)}
</div>
<div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#303030] pt-5">
<p className="max-w-xl text-[10px] leading-5 text-[#999]">Rankings remain provisional until 11:59:59 PM West Africa Time on the final calendar day of each month. Only then can the monthly winner be confirmed. Any reward is announced separately by programme management.</p>
<button disabled={saving} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-black text-black disabled:opacity-50">{saving?<LoaderCircle size={15} className="animate-spin"/>:<Save size={15}/>}Save portal settings</button>
</div>
</form>
</section>
</div></main>;
}