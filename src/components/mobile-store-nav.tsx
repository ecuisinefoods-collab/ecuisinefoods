"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Store, ShoppingBag, PackageCheck, UserRound } from "lucide-react";

const items=[
  {href:"/",label:"Home",icon:Home},
  {href:"/shop",label:"Shop",icon:Store},
  {href:"/cart",label:"Cart",icon:ShoppingBag},
  {href:"/track",label:"Track",icon:PackageCheck},
  {href:"/account",label:"Account",icon:UserRound},
];

export function MobileStoreNav(){
 const pathname=usePathname();
 return <nav aria-label="Mobile shopping navigation" className="mobile-store-nav fixed inset-x-0 bottom-0 z-[60] grid grid-cols-5 px-2 pt-2 sm:hidden">
  {items.map(item=>{
   const active=item.href==="/" ? pathname==="/" : pathname===item.href||pathname.startsWith(item.href+"/");
   const Icon=item.icon;
   return <Link
    key={item.href}
    href={item.href}
    aria-current={active?"page":undefined}
    className={`mobile-store-nav__item ${active?"is-active":""}`}
   >
    <span className="mobile-store-nav__icon" aria-hidden="true"><Icon size={19} strokeWidth={active?2.35:2}/></span>
    <span className="mobile-store-nav__label">{item.label}</span>
   </Link>;
  })}
 </nav>;
}
