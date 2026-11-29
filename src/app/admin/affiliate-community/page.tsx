"use client";
import { useCallback,useEffect,useState,type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft,ExternalLink,LoaderCircle,Plus,Save,Trash2,Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
type CommunityLink={id:string;platform:string;label:string;url:string};
type Points={social_media_engagement:number;whatsapp_status:number;affiliate_group_participation:number;referral:number;sale:number};
const defaults:Points={social_media_engagement:0,whatsapp_status:0,affiliate_group_participation:0,referral:0,sale:0};
const activities:{key:keyof Points;title:string;detail:string}[]=[
{key:"social_media_engagement",title:"Social media engagement",detail:"Each verified participation entry."},
{key:"whatsapp_status",title:"WhatsApp status sharing",detail:"Each approved status-sharing activity recorded."},
{key:"affiliate_group_participation",title:"Affiliate community participation",detail:"Each verified contribution in the affiliate group."},
{key:"referral",title:"Successful customer referral",detail:"Each uniquely attributed customer with a completed, paid order; clicks and unpaid orders do not earn points."},
{key:"sale",title:"Completed product sale",detail:"Each approved, fully paid affiliate sale record; pending or rejected sales do not count."}
];
const validUrl=(value:string)=>{try{const parsed=new URL(value);return parsed.protocol==="https:"||parsed.protocol==="http:";}catch{return false;}};
export default function AffiliateCommunitySettingsPage(){
const [links,setLinks]=useState<CommunityLink[]>([]);const [points,setPoints]=useState<Points>(defaults);
const [newLink,setNewLink]=useState({platform:"WhatsApp",label:"",url:""});const [loading,setLoading]=useState(true);
const [saving,setSaving]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
const load=useCallback(async()=>{
if(!supabase){setError("Database connection is not configured.");setLoading(false);return;}
const {data:{session}}=await supabase.auth.getSession();if(!session){setError("Please sign in through the admin dashboard.");setLoading(false);return;}
const {data:admin,error:adminError}=await supabase.from("admin_profiles").select("role,is_active").eq("user_id",session.user.id).maybeSingle();
if(adminError||!admin?.is_active||admin.role!=="owner"){setError("Only the account owner can manage affiliate community links and points.");setLoading(false);return;}
const {data,error:settingsError}=await supabase.from("affiliate_program_portal_settings").select("community_links,points_config").eq("id","default").maybeSingle();
if(settingsError){setError("Affiliate settings could not be loaded. Please confirm the latest database migration is installed.");setLoading(false);return;}
setLinks(Array.isArray(data?.community_links)?data.community_links as CommunityLink[]:[]);setPoints({...defaults,...(data?.points_config||{})});setError("");setLoading(false);
},[]);
useEffect(()=>{void load();},[load]);
function addLink(event:FormEvent<HTMLFormElement>){event.preventDefault();const label=newLink.label.trim(),url=newLink.url.trim();if(!label||!validUrl(url)){setError("Enter a link name and a valid http or https URL.");return;}
setLinks(current=>[...current,{id:crypto.randomUUID(),platform:newLink.platform,label,url}]);setNewLink({platform:"WhatsApp",label:"",url:""});setError("");}
async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!supabase)return;
if(links.some(link=>!link.label.trim()||!validUrl(link.url))){setError("Every community link must have a name and a valid URL.");return;}
if(Object.values(points).some(value=>!Number.isInteger(value)||value<0||value>1000000)){setError("Point values must be whole numbers between 0 and 1,000,000.");return;}
setSaving(true);setError("");setNotice("");const {data:{session}}=await supabase.auth.getSession();if(!session){setError("Your session has expired. Please sign in again.");setSaving(false);return;}
const {error:saveError}=await supabase.from("affiliate_program_portal_settings").upsert({id:"default",community_links:links,points_config:points,updated_by:session.user.id,updated_at:new Date().toISOString()},{onConflict:"id"});
if(saveError)setError("We could not save these settings. "+saveError.message);else setNotice("Affiliate community links and points have been saved. The affiliate portal will use the updated settings.");setSaving(false);}
if(loading)return <main className="grid min-h-screen place-items-center bg-black text-sm font-semibold text-white"><LoaderCircle className="mr-2 animate-spin"/>Loading affiliate settings…</main>;
return <main className="min-h-screen bg-black px-4 py-8 text-white sm:px-8"><div className="mx-auto max-w-5xl">
<Link href="/admin/affiliate-manager" className="inline-flex items-center gap-2 text-sm font-semibold text-[#c7c7c7]"><ArrowLeft size={16}/>Affiliate manager</Link>
<header className="mt-6 border-b border-[#303030] pb-6"><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#b99a5b]">Affiliate programme controls</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Community & points settings</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#bdbdbd]">Manage the groups affiliates can join and set the monthly leaderboard points for verified participation and sales.</p></header>
{error&&<p role="alert" className="mt-5 rounded-xl border border-[#743535] bg-[#170909] p-3 text-sm text-[#ffcaca]">{error}</p>}{notice&&<p role="status" className="mt-5 rounded-xl border border-[#315b43] bg-[#07150d] p-3 text-sm text-[#d8f0dc]">{notice}</p>}
<section className="mt-6 rounded-2xl border border-[#303030] bg-[#050505] p-5 sm:p-7"><div className="flex items-center gap-3"><Users size={20}/><div><h2 className="text-lg font-black">Affiliate community links</h2><p className="mt-1 text-xs text-[#aaa]">These appear in the affiliate portal as clearly labelled social and group buttons.</p></div></div>
<div className="mt-5 space-y-2">{links.map(link=><article key={link.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#292929] bg-black p-3"><div className="min-w-0"><p className="text-sm font-bold">{link.label}</p><p className="mt-1 text-[10px] text-[#999]">{link.platform} · <span className="break-all">{link.url}</span></p></div><div className="flex items-center gap-2"><a href={link.url} target="_blank" rel="noreferrer" aria-label={"Open "+link.label} className="rounded-lg border border-[#444] p-2 text-[#ddd]"><ExternalLink size={15}/></a><button type="button" onClick={()=>setLinks(current=>current.filter(item=>item.id!==link.id))} aria-label={"Remove "+link.label} className="rounded-lg border border-[#553333] p-2 text-[#f0aaaa]"><Trash2 size={15}/></button></div></article>)}
{!links.length&&<p className="rounded-xl border border-dashed border-[#383838] p-5 text-center text-xs text-[#888]">No community links have been added yet.</p>}</div>
<form onSubmit={addLink} className="mt-5 grid gap-3 sm:grid-cols-[.8fr_1fr_1.5fr_auto]">
<label className="text-[10px] font-bold text-[#ccc]">Platform<select value={newLink.platform} onChange={e=>setNewLink(v=>({...v,platform:e.target.value}))} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 text-sm text-white"><option>WhatsApp</option><option>Facebook</option><option>Instagram</option><option>Telegram</option><option>TikTok</option><option>Other</option></select></label>
<label className="text-[10px] font-bold text-[#ccc]">Button label<input required value={newLink.label} onChange={e=>setNewLink(v=>({...v,label:e.target.value}))} placeholder="Main WhatsApp community" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 text-sm text-white placeholder:text-[#777]"/></label>
<label className="text-[10px] font-bold text-[#ccc]">Group or profile URL<input required type="url" value={newLink.url} onChange={e=>setNewLink(v=>({...v,url:e.target.value}))} placeholder="https://" className="mt-1.5 min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 text-sm text-white placeholder:text-[#777]"/></label>
<button className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white bg-white px-4 text-xs font-black text-black"><Plus size={15}/>Add link</button></form></section>
<section className="mt-5 rounded-2xl border border-[#303030] bg-[#050505] p-5 sm:p-7"><h2 className="text-lg font-black">Monthly leaderboard points</h2><p className="mt-1 text-xs leading-5 text-[#aaa]">Only activities recorded as completed, unique referred customers and approved fully paid sales count. Points are awarded per qualifying activity or sale record, not per product unit.</p>
<form onSubmit={save} className="mt-5"><div className="divide-y divide-[#292929]">{activities.map(item=><label key={item.key} className="grid gap-2 py-4 sm:grid-cols-[1fr_180px] sm:items-center"><span><b className="block text-sm">{item.title}</b><span className="mt-1 block text-[10px] leading-5 text-[#999]">{item.detail}</span></span><span className="relative"><input type="number" min="0" max="1000000" step="1" value={points[item.key]} onChange={e=>setPoints(v=>({...v,[item.key]:Number(e.target.value)}))} className="min-h-11 w-full rounded-lg border border-[#444] bg-black px-3 pr-16 text-sm font-bold text-white"/><span className="absolute right-3 top-3 text-[10px] text-[#888]">points</span></span></label>)}</div>
<div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#303030] pt-5"><p className="max-w-xl text-[10px] leading-5 text-[#999]">Changing a point value changes the current month’s displayed score using the recorded eligible activity for that month.</p><button disabled={saving} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-black text-black disabled:opacity-50">{saving?<LoaderCircle size={15} className="animate-spin"/>:<Save size={15}/>}Save settings</button></div></form></section>
</div></main>;
}