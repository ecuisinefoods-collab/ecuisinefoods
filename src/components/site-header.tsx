"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Search, ShoppingBag, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const searchPrompts = [
 "Search products...",
 "Try “Multigrain Tom Brown”",
 "Find your everyday favourites",
 "See what's available", 
 "What would you like today?",
];

export function SiteHeader({ hideSearch = false, hideActions = false, hideNavigation = false, brandContent, brandAside }: { hideSearch?: boolean; hideActions?: boolean; hideNavigation?: boolean; brandContent?: ReactNode; brandAside?: ReactNode }) {
 const [logoUrl,setLogoUrl]=useState<string|null>(null);
 const [cartCount,setCartCount]=useState(0);
 const [search,setSearch]=useState("");
 const [searchFocused,setSearchFocused]=useState(false);
 const [animatedPrompt,setAnimatedPrompt]=useState("");
 const router=useRouter();

 useEffect(()=>{
  const syncCartCount=()=>{
   try{
    const saved=JSON.parse(localStorage.getItem("ecuisinefoods-cart-v1")||"[]");
    setCartCount(Array.isArray(saved)?saved.reduce((sum,item)=>sum+Math.max(0,Number(item?.qty)||0),0):0);
   }catch{setCartCount(0);}
  };
  syncCartCount();
  window.addEventListener("storage",syncCartCount);
  window.addEventListener("ecuisine-cart-updated",syncCartCount);
  window.addEventListener("pageshow",syncCartCount);
  return()=>{
   window.removeEventListener("storage",syncCartCount);
   window.removeEventListener("ecuisine-cart-updated",syncCartCount);
   window.removeEventListener("pageshow",syncCartCount);
  };
 },[]);

 useEffect(()=>{
  let alive=true;
  if(!supabase)return;
  supabase.from("site_settings").select("setting_key,setting_value").in("setting_key",["store_logo_url","storefront_config"]).then(({data})=>{
   if(!alive)return;
   const logo=data?.find(x=>x.setting_key==="store_logo_url")?.setting_value;
   if(logo)setLogoUrl(logo);
   const row=data?.find(x=>x.setting_key==="storefront_config");
   if(row?.setting_value){
    try{
     const c=JSON.parse(row.setting_value);
     for(const [key,val] of Object.entries({
      "--brand-primary":c.brand_primary,
      "--brand-dark":c.brand_dark,
      "--brand-accent":c.brand_accent,
      "--brand-background":c.brand_background,
      "--brand-surface":c.brand_surface,
      "--brand-text":c.brand_text
     })){
      if(typeof val==="string"&&/^#[0-9a-fA-F]{6}$/.test(val))document.documentElement.style.setProperty(key,val);
     }
    }catch{}
   }
  });
  return()=>{alive=false;};
 },[]);

 useEffect(()=>{
  if(searchFocused||search.trim()){
   setAnimatedPrompt("");
   return;
  }

  const reduceMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduceMotion){
   setAnimatedPrompt(searchPrompts[0]);
   return;
  }

  let prompt=0;
  let character=0;
  let deleting=false;
  let timer:number|undefined;

  const animate=()=>{
   const current=searchPrompts[prompt];
   if(!deleting){
    character=Math.min(character+1,current.length);
    setAnimatedPrompt(current.slice(0,character));
    if(character===current.length){
     deleting=true;
     timer=window.setTimeout(animate,1500);
    }else{
     timer=window.setTimeout(animate,48);
    }
   }else{
    character=Math.max(0,character-1);
    setAnimatedPrompt(current.slice(0,character));
    if(character===0){
     deleting=false;
     prompt=(prompt+1)%searchPrompts.length;
     timer=window.setTimeout(animate,320);
    }else{
     timer=window.setTimeout(animate,24);
    }
   }
  };

  setAnimatedPrompt("");
  timer=window.setTimeout(animate,350);
  return()=>{if(timer!==undefined)window.clearTimeout(timer);};
 },[searchFocused,search]);

 function submitSearch(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  const q=search.trim();
  router.push(q?"/shop?search="+encodeURIComponent(q):"/shop");
 }

 return (
  <header className="site-header sticky top-0 z-40 border-b border-[#e9e4d8] bg-white/95 backdrop-blur-xl">
   <div className={`site-header-main-row mx-auto flex w-full max-w-7xl min-w-0 items-center gap-2 px-3 py-2 sm:gap-4 sm:px-5 sm:py-3 ${brandContent ? "justify-center" : ""}`}>
    {brandContent
     ? <div className="site-header-brand-content flex w-full min-w-0 shrink-0 items-center justify-center">{brandContent}</div>
     : <Link href="/" className="brand-lockup flex shrink-0 items-center gap-2" aria-label="eCuisine Foods home">
      {logoUrl
       ? <img src={logoUrl} alt="eCuisine Foods — Good food, better living" className="h-9 w-auto max-w-[150px] object-contain sm:h-10 sm:max-w-[170px]"/>
       : <><span className="brand-emblem grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#c6a34a] bg-[#087f5b] text-xl font-black italic text-[#fff0a8] shadow-sm">e</span><span className="min-w-0"><span className="block text-[15px] font-black tracking-[-.04em] text-[#07543f] sm:text-[17px]">eCuisine Foods</span><span className="block text-[7px] font-bold uppercase tracking-[.12em] text-[#8b6b27]">Good food · Better living</span></span></>}
     </Link>}

    {brandAside && <div className="site-header-brand-aside flex min-w-0 items-center justify-end">{brandAside}</div>}

    {!hideSearch && (
    <form onSubmit={submitSearch} role="search" className="site-header-search mx-auto flex min-w-0 w-full max-w-[360px] flex-1 items-center gap-2 rounded-full border border-[#d8dfd2] bg-[#f7f3e8] px-2 py-1.5 sm:px-3">
     <Search size={16} className="shrink-0 text-[#07543f]" aria-hidden="true"/>
     <div className="relative min-w-0 flex-1">
      <input
       value={search}
       onChange={e=>setSearch(e.target.value)}
       onFocus={()=>setSearchFocused(true)}
       onBlur={()=>setSearchFocused(false)}
       aria-label="Search products"
       placeholder=""
       className="site-header-search-input relative z-[1] min-w-0 w-full bg-transparent px-1 text-[11px] font-medium tracking-[0.01em] text-[#07543f] outline-none placeholder:font-medium placeholder:tracking-[0.015em] placeholder:text-[#7b897c] sm:text-xs"
      />
      {!searchFocused&&!search.trim()&&(
       <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1 z-[2] flex max-w-[calc(100%-8px)] items-center overflow-hidden whitespace-nowrap text-[11px] font-medium tracking-[0.01em] text-[#7b897c] sm:text-xs">
        <span className="truncate">{animatedPrompt}</span><span className="site-header-search-typing-caret ml-[2px] inline-block h-[14px] w-[1.5px] shrink-0 rounded-full bg-[#087f5b]"/>
       </span>
      )}
     </div>
     <button type="submit" aria-label="Search" title="Search" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#087f5b] text-white transition hover:bg-[#07543f]">
      <Search size={15}/>
     </button>
    </form>
    )}

    {!hideActions && <div className="site-header-actions flex shrink-0 items-center gap-1.5 sm:gap-2">
     <Link href="/account" aria-label="Create account or sign in" title="Create account or sign in" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#d6dfd3] bg-white text-[#07543f] transition hover:border-[#c6a34a] hover:bg-[#f7f3e8]">
      <UserRound size={17}/>
     </Link>
     <Link href="/cart" aria-label={cartCount? "Shopping cart, "+cartCount+" "+(cartCount===1?"item":"items") : "Shopping cart"} title="Shopping cart" className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#087f5b] text-white shadow-sm transition hover:bg-[#07543f]">
      <ShoppingBag size={17}/>
      {cartCount>0&&<span aria-hidden="true" className="ec-header-cart-count">{cartCount>99?"99+":cartCount}</span>}
     </Link>
    </div>}
   </div>

   {!hideNavigation && (
   <nav aria-label="Main navigation" className="site-header-desktop-nav mx-auto hidden w-full max-w-7xl items-center justify-center gap-x-7 overflow-x-auto border-t border-[#e9e3d2] px-5 pb-2 pt-2 text-xs font-bold text-[#435348] sm:flex">
    <Link className="nav-link" href="/">Home</Link><Link className="nav-link" href="/shop">Shop</Link><Link className="nav-link" href="/about">Our story</Link><Link className="nav-link" href="/faq">FAQs</Link><Link className="nav-link" href="/track">Track order</Link><Link className="nav-link" href="/contact">Contact</Link>
   </nav>
   )}
  </header>
 );
}
