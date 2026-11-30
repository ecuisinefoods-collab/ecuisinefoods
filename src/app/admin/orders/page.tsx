"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, RefreshCw, ShieldAlert, Download, Pencil, Search, CheckCircle2 } from "lucide-react";

type Order = {
  id:string; order_number:number; customer_name:string; phone:string; email:string|null;
  fulfillment_method:string; pickup_location_id:string|null; pickup_city:string|null; pickup_location_name:string|null;
  delivery_state:string|null; delivery_city:string|null; delivery_area:string|null; street_address:string|null; house_number_landmark:string|null; delivery_latitude:number|null; delivery_longitude:number|null;
  order_notes:string|null; status:string; subtotal:number; delivery_fee:number; total:number; created_at:string;
  payment_status:string; payment_method:string; payment_reference:string|null; stock_committed:boolean;
};
type Item = { id:string; order_id:string; product_name:string; pack_size:string; quantity:number; line_total:number };
const statuses=["New","Confirmed","Processing","Ready for pickup","Out for delivery","Completed","Cancelled"];
const money=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(n)||0);

export default function AdminOrdersPage(){
 const [orders,setOrders]=useState<Order[]>([]);
 const [items,setItems]=useState<Item[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [allowed,setAllowed]=useState(false);
 const [role,setRole]=useState("");
 const [saving,setSaving]=useState("");
 const [search,setSearch]=useState("");
 const [statusFilter,setStatusFilter]=useState("all");

 const load=useCallback(async()=>{
  if(!supabase){setError("Database connection is not configured.");setLoading(false);return;}
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){setError("Please sign in through the admin dashboard first.");setLoading(false);return;}
  const {data:profile,error:profileError}=await supabase.from("admin_profiles").select("role,is_active").eq("user_id",session.user.id).maybeSingle();
  if(profileError||!profile?.is_active||!["owner","store_manager","order_officer","finance_officer","analyst"].includes(profile.role)){setError("Your account does not have permission to view customer orders.");setLoading(false);return;}
  setAllowed(true);setRole(profile.role);
  const {data,error:orderError}=await supabase.from("orders").select("*").order("created_at",{ascending:false}).limit(250);
  if(orderError){setError(orderError.message);setLoading(false);return;}
  const rows=(data||[]) as Order[];setOrders(rows);
  if(rows.length){const {data:itemRows,error:itemError}=await supabase.from("order_items").select("id,order_id,product_name,pack_size,quantity,line_total").in("order_id",rows.map(o=>o.id));if(itemError)setError(itemError.message);else setItems((itemRows||[]) as Item[]);}else setItems([]);
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);

 async function updateStatus(order:Order,status:string){
  if(!supabase)return;setSaving(order.id);setError("");
  const {error:updateError}=await supabase.from("orders").update({status,updated_at:new Date().toISOString()}).eq("id",order.id);
  if(updateError)setError(updateError.message);else await load();
  setSaving("");
 }
 async function markPaymentReceived(order:Order){
  if(!supabase||role!=="owner")return;
  if(!window.confirm("Only continue if the money has actually reached the business account. Mark order #"+order.order_number+" as PAID?"))return;
  const reference=window.prompt("Payment reference or receipt note (optional)",order.payment_reference||"");
  if(reference===null)return;
  setSaving(order.id);setError("");
  const {error:e}=await supabase.from("orders").update({payment_status:"paid",payment_method:"bank_transfer",payment_reference:reference.trim()||null,updated_at:new Date().toISOString()}).eq("id",order.id);
  if(e)setError(e.message);else await load();
  setSaving("");
 }
 function downloadOrders(){
  const cols=["order_number","customer_name","phone","email","fulfillment_method","pickup_city","pickup_location_name","delivery_state","delivery_city","delivery_area","street_address","house_number_landmark","order_notes","status","payment_status","payment_method","payment_reference","subtotal","delivery_fee","total","created_at"];
  const safe=(v:unknown)=>{let x=String(v??"");if(/^[=+@-]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"';};
  const body=[cols.join(","),...filtered.map(o=>cols.map(k=>safe((o as unknown as Record<string,unknown>)[k])).join(","))].join("\r\n");
  const url=URL.createObjectURL(new Blob(["\uFEFF"+body],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="ecuisinefoods-orders-"+new Date().toISOString().slice(0,10)+".csv";a.click();URL.revokeObjectURL(url);
 }
 async function editOrder(order:Order){
  if(!supabase||!["owner","store_manager","order_officer"].includes(role))return;
  const customer_name=window.prompt("Customer name",order.customer_name);if(customer_name===null)return;
  const phone=window.prompt("Phone number",order.phone);if(phone===null)return;
  const email=window.prompt("Email (leave blank if none)",order.email||"");if(email===null)return;
  const order_notes=window.prompt("Order notes",order.order_notes||"");if(order_notes===null)return;
  setSaving(order.id);const {error:e}=await supabase.from("orders").update({customer_name:customer_name.trim(),phone:phone.trim(),email:email.trim()||null,order_notes:order_notes.trim()||null,updated_at:new Date().toISOString()}).eq("id",order.id);
  if(e)setError(e.message);else await load();setSaving("");
 }
 const filtered=useMemo(()=>orders.filter(o=>{
  const term=search.trim().toLowerCase();
  const matches=!term||String(o.order_number).includes(term)||o.customer_name.toLowerCase().includes(term)||o.phone.toLowerCase().includes(term)||(o.email||"").toLowerCase().includes(term);
  return matches&&(statusFilter==="all"||o.status===statusFilter);
 }),[orders,search,statusFilter]);
 const pending=orders.filter(o=>o.status==="New").length;
 return <main className="admin-glass-shell min-h-screen px-3 py-5 text-[#25392b] sm:px-8 sm:py-8"><div className="mx-auto max-w-6xl">
  <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-[#42694b]"><ArrowLeft size={16}/> Admin dashboard</Link>
  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 sm:mt-6 sm:items-end"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#8a9787]">Order management</p><h1 className="mt-1 text-2xl font-semibold text-[#1e3b29] sm:text-3xl">Customer orders</h1><p className="mt-1 text-xs leading-relaxed text-[#7b887a] sm:mt-2 sm:text-sm">Saved customer requests, fulfilment progress, payment state and stock commitment.</p></div><div className="flex w-full gap-2 sm:w-auto"><button onClick={downloadOrders} className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e3e9e0] bg-white/80 px-2.5 py-2.5 text-[11px] font-bold sm:flex-none sm:gap-2 sm:px-4 sm:py-3 sm:text-xs"><Download size={14}/> Export filtered</button><button onClick={()=>{setLoading(true);setError("");void load();}} className="inline-flex items-center gap-2 rounded-xl border border-[#e3e9e0] bg-white/80 px-4 py-3 text-xs font-bold"><RefreshCw size={14}/> Refresh</button></div></div>
  <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-3"><article className="min-w-0 rounded-xl border border-white/70 bg-white/70 px-2.5 py-2.5 shadow-sm backdrop-blur-xl sm:rounded-2xl sm:p-4 sm:shadow"><p className="min-h-[25px] text-[9px] font-medium leading-tight text-[#7b887a] sm:min-h-0 sm:text-xs">All loaded orders</p><p className="mt-1 text-xl font-bold leading-none text-[#263b2d] sm:text-2xl">{orders.length}</p></article><article className="min-w-0 rounded-xl border border-amber-100 bg-amber-50/75 px-2.5 py-2.5 shadow-sm backdrop-blur-xl sm:rounded-2xl sm:p-4 sm:shadow"><p className="min-h-[25px] text-[9px] font-medium leading-tight text-amber-800 sm:min-h-0 sm:text-xs">Awaiting confirmation</p><p className="mt-1 text-xl font-bold leading-none text-amber-700 sm:text-2xl">{pending}</p></article><article className="min-w-0 rounded-xl border border-emerald-100 bg-emerald-50/75 px-2.5 py-2.5 shadow-sm backdrop-blur-xl sm:rounded-2xl sm:p-4 sm:shadow"><p className="min-h-[25px] text-[9px] font-medium leading-tight text-emerald-800 sm:min-h-0 sm:text-xs">Completed orders</p><p className="mt-1 text-xl font-bold leading-none text-green-700 sm:text-2xl">{orders.filter(o=>o.status==="Completed").length}</p></article></div>
  <div className="mt-4 flex flex-col gap-2.5 sm:mt-5 sm:flex-row sm:gap-3"><label className="relative flex-1"><Search size={15} className="absolute left-3 top-3.5 text-[#8a9689]"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search order number, customer, phone or email" className="w-full rounded-xl border border-white/70 bg-white/75 py-2.5 pl-9 pr-3 text-xs shadow-sm backdrop-blur-xl sm:py-3 sm:text-sm"/></label><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className="w-full rounded-xl border border-white/70 bg-white/75 px-3 py-2.5 text-xs shadow-sm backdrop-blur-xl sm:w-auto sm:px-4 sm:py-3 sm:text-sm"><option value="all">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></div>
  {error&&<p role="alert" className="mt-5 flex items-center gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700"><ShieldAlert size={17}/>{error}</p>}
  {notice&&<p role="status" className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-800">{notice}</p>}
  {loading?<p className="mt-8 text-sm text-[#68806b]">Loading orders…</p>:!allowed?null:orders.length===0?<div className="mt-8 rounded-2xl border border-white/70 bg-white/65 p-10 text-center shadow-xl backdrop-blur-xl"><h2 className="font-bold">No customer orders yet</h2><p className="mt-2 text-sm text-[#879286]">Saved customer requests will appear here as soon as customers submit checkout.</p></div>:filtered.length===0?<div className="mt-8 rounded-2xl border border-white/70 bg-white/65 p-8 text-center text-sm text-[#879286] shadow-xl backdrop-blur-xl">No orders match these filters.</div>:
   <>
   <div className="admin-orders-table-wrap mt-4 overflow-x-auto rounded-xl border border-[#dce1e5] bg-white shadow-sm sm:hidden">
    <table className="w-full table-fixed border-collapse text-left">
     <thead className="bg-[#f3f5f6] text-[9px] uppercase tracking-wide text-[#68727b]"><tr><th className="w-[27%] px-2 py-2.5">Order</th><th className="w-[29%] px-2 py-2.5">Date / total</th><th className="w-[29%] px-2 py-2.5">Status</th><th className="w-[15%] px-1 py-2.5 text-center">Edit</th></tr></thead>
     <tbody className="divide-y divide-[#edf0f2]">{filtered.map(order=><tr key={order.id} className="align-top text-[10px]">
      <td className="break-words px-2 py-3"><span className="block font-bold text-[#252a2f]">#{order.order_number}</span><span className="mt-1 block font-semibold leading-snug text-[#30373d]">{order.customer_name}</span><span className="mt-1 block break-all text-[9px] text-[#879098]">{order.phone}</span></td>
      <td className="px-2 py-3"><span className="block whitespace-nowrap text-[9px] text-[#68727b]">{new Date(order.created_at).toLocaleDateString("en-NG",{day:"2-digit",month:"short"})}</span><span className="mt-1 block break-words font-bold leading-snug text-[#202428]">{money(order.total)}</span></td>
      <td className="px-2 py-3">{["owner","store_manager","order_officer"].includes(role)?<select aria-label={"Update status for order "+order.order_number} disabled={saving===order.id} value={order.status} onChange={e=>void updateStatus(order,e.target.value)} className="w-full min-w-0 rounded-lg border border-[#dce1e5] bg-[#f8faf8] px-1.5 py-2 text-[9px] font-semibold text-[#34443a]">{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select>:<span className="inline-flex max-w-full break-words rounded-full bg-[#f0f2f4] px-2 py-1.5 text-[9px] font-semibold text-[#4c555d]">{order.status}</span>}</td>
      <td className="px-1 py-3 text-center">{["owner","store_manager","order_officer"].includes(role)?<button aria-label={"Edit order "+order.order_number} disabled={saving===order.id} onClick={()=>void editOrder(order)} className="inline-flex items-center justify-center rounded-lg border border-[#dce1e5] bg-white p-2 text-[#343b42]"><Pencil size={12}/></button>:<span className="text-[10px] text-[#8b949b]">—</span>}</td>
     </tr>)}</tbody>
    </table>
   </div>
   <div className="admin-orders-table-wrap mt-6 hidden sm:block overflow-x-auto rounded-2xl border border-[#dce1e5] bg-white shadow-sm">
    <table className="w-full min-w-[760px] border-collapse text-left">
     <thead className="bg-[#f3f5f6] text-[10px] uppercase tracking-wider text-[#68727b]"><tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
     <tbody className="divide-y divide-[#edf0f2]">{filtered.map(order=><tr key={order.id} className="text-xs hover:bg-[#fafbfc]">
      <td className="whitespace-nowrap px-4 py-3 font-bold text-[#252a2f]">#{order.order_number}</td>
      <td className="px-4 py-3"><span className="block max-w-[180px] truncate font-semibold text-[#30373d]">{order.customer_name}</span><span className="mt-1 block text-[10px] text-[#879098]">{order.phone}</span></td>
      <td className="whitespace-nowrap px-4 py-3 text-[#68727b]">{new Date(order.created_at).toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric"})}</td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-[#202428]">{money(order.total)}</td>
      <td className="px-4 py-3">{["owner","store_manager","order_officer"].includes(role)?<select disabled={saving===order.id} value={order.status} onChange={e=>void updateStatus(order,e.target.value)} className="max-w-[160px] rounded-lg border border-[#dce1e5] bg-white px-2 py-2 text-[10px] font-semibold">{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select>:<span className="whitespace-nowrap rounded-full bg-[#f0f2f4] px-2.5 py-1.5 text-[10px] font-semibold text-[#4c555d]">{order.status}</span>}</td>
      <td className="px-4 py-3 text-right">{["owner","store_manager","order_officer"].includes(role)?<button disabled={saving===order.id} onClick={()=>void editOrder(order)} className="inline-flex items-center gap-1 rounded-lg border border-[#dce1e5] px-2.5 py-2 text-[10px] font-bold text-[#343b42]"><Pencil size={11}/> Edit</button>:<span className="text-[10px] text-[#8b949b]">—</span>}</td>
     </tr>)}</tbody>
    </table>
   </div>
   <p className="mt-2 text-[10px] text-[#899198]">Showing {filtered.length} orders. Select a status to update progress; use Edit to update customer contact details.</p>
   </>}
 </div></main>;
}
