"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search, ShoppingBag, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export function SiteHeader() {
 const [logoUrl,setLogoUrl]=useState<string|null>(null);
 const [search,setSearch]=useState("");
 const router=useRouter();
 useEffect(()=>{let alive=true;if(!supabase)return;supabase.from("site_settings").select("setting_key,setting_value").in("setting_key",["store_logo_url","storefront_config"]).then(({data})=>{if(!alive)return;const logo=data?.find(x=>x.setting_key==="store_logo_url")?.setting_value;if(logo)setLogoUrl(logo);const row=data?.find(x=>x.setting_key==="storefront_config");if(row?.setting_value){try{const c=JSON.parse(row.setting_value);for(const [key,val] of Object.entries({"--brand-primary":c.brand_primary,"--brand-dark":c.brand_dark,"--brand-accent":c.brand_accent,"--brand-background":c.brand_background,"--brand-surface":c.brand_surface,"--brand-text":c.brand_text})){if(typeof val==="string"&&/^#[0-9a-fA-F]{6}$/.test(val))document.documentElement.style.setProperty(key,val);}}catch{}}});return()=>{alive=false;};},[]);
 function submitSearch(event:React.FormEvent<HTMLFormElement>){event.preventDefault();const q=search.trim();router.push(q?"/shop?search="+encodeURIComponent(q):"/shop");}
 return (
  <header className="site-header sticky top-0 z-40 border-b border-[#e9e4d8] bg-white/95 backdrop-blur-xl">
   <div className="site-header-inner mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3 sm:flex sm:flex-wrap sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
    <Link href="/" className="brand-lockup flex min-w-0 items-center gap-3" aria-label="eCuisinefoods home">
     {logoUrl
      ? <img src={logoUrl} alt="eCuisinefoods — Good food, better living" className="h-10 w-auto max-w-[170px] object-contain sm:h-12 sm:max-w-[210px]"/>
      : <><span className="brand-emblem grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-[#f4c542] bg-[#087f5b] text-2xl font-black italic text-[#fff0a8] shadow-lg">e</span><span className="min-w-0"><span className="block text-[18px] font-black tracking-[-.04em] text-[#07543f]">eCuisinefoods</span><span className="block text-[8px] font-bold uppercase tracking-[.16em] text-[#b17a12]">Good food · Better living</span></span></>}
    </Link>
    <form onSubmit={submitSearch} role="search" className="site-header-search order-3 col-span-2 flex w-full min-w-0 items-center gap-2 rounded-full border border-[#dce8df] bg-[#f7fbf7] px-4 py-2.5 sm:order-2 sm:col-span-1 sm:max-w-[390px]">
     <Search size={17} className="shrink-0 text-[#087f5b]"/>
     <input value={search} onChange={e=>setSearch(e.target.value)} aria-label="Search products" placeholder="Search food, products and more..." className="min-w-0 flex-1 bg-transparent text-sm text-[#183d2b] outline-none placeholder:text-[#8b9c8e]"/>
     <button type="submit" className="rounded-full bg-[#087f5b] px-3 py-1.5 text-[10px] font-extrabold text-white hover:bg-[#07543f]">Search</button>
    </form>
    <div className="site-header-actions order-2 flex items-center gap-2 sm:order-3">
     <Link href="/account" aria-label="My account" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#dce8df] px-3 py-2.5 text-xs font-bold text-[#07543f] transition hover:bg-[#edf7ef] sm:h-auto sm:w-auto">
      <UserRound size={16}/> <span className="hidden sm:inline">My account</span>
     </Link>
     <Link href="/cart" aria-label="Shopping cart" className="inline-flex items-center gap-2 rounded-full bg-[#087f5b] px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#07543f]">
      <ShoppingBag size={16}/> <span className="hidden sm:inline">Cart</span>
     </Link>
    </div>
    <nav aria-label="Main navigation" className="site-header-desktop-nav order-4 hidden w-full items-center justify-center gap-x-5 overflow-x-auto border-t border-[#eef2ec] pt-3 text-xs font-bold text-[#435348] sm:flex sm:gap-x-7 sm:pt-2">
     <Link className="nav-link" href="/">Home</Link><Link className="nav-link" href="/shop">Shop</Link><Link className="nav-link" href="/about">Our story</Link><Link className="nav-link" href="/faq">FAQs</Link><Link className="nav-link" href="/track">Track order</Link><Link className="nav-link" href="/contact">Contact</Link>
    </nav>
   </div>
  </header>
 );
}
