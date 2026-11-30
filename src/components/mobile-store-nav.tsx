"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type IconProps = { active: boolean };

function HomeIcon({ active }: IconProps) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
    <path d="M3.7 10.6 12 3.8l8.3 6.8v9.1a1.3 1.3 0 0 1-1.3 1.3h-14a1.3 1.3 0 0 1-1.3-1.3z" fill="currentColor" fillOpacity={active ? .16 : .08} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
    <path d="M9.1 21v-6.4a1 1 0 0 1 1-1h3.8a1 1 0 0 1 1 1V21" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/>
    <path d="m3.7 10.6 8.3-6.8 8.3 6.8" stroke="#C6A34A" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function ShopIcon({ active }: IconProps) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
    <path d="M4 9.5h16v10.2a1.3 1.3 0 0 1-1.3 1.3H5.3A1.3 1.3 0 0 1 4 19.7z" fill="currentColor" fillOpacity={active ? .16 : .08} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
    <path d="M3 9.5 5.1 4h13.8L21 9.5" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
    <path d="M3 9.5c.1 1.5 1.1 2.4 2.5 2.4S7.8 11 8 9.5c.2 1.5 1.2 2.4 2.6 2.4s2.4-.9 2.6-2.4c.2 1.5 1.2 2.4 2.6 2.4s2.4-.9 2.6-2.4c.2 1.5 1.1 2.4 2.6 2.4" stroke="#C6A34A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M9 21v-5.2h6V21" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/>
  </svg>;
}

function CartIcon({ active }: IconProps) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
    <path d="M3.2 4.5h2.2l2.1 11.1a1.7 1.7 0 0 0 1.7 1.4h8.4a1.7 1.7 0 0 0 1.7-1.3l1.3-7.2H6.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M8 9h12.1l-.9 5.1a1.3 1.3 0 0 1-1.3 1.1h-8z" fill="currentColor" fillOpacity={active ? .16 : .08}/>
    <circle cx="9.5" cy="20" r="1.25" fill="#C6A34A"/>
    <circle cx="17.1" cy="20" r="1.25" fill="#C6A34A"/>
  </svg>;
}

function TruckIcon({ active }: IconProps) {
  return <svg viewBox="0 0 28 24" width="25" height="22" fill="none" aria-hidden="true">
    <path d="M2.5 5.2c0-.9.7-1.7 1.7-1.7h12.2c.9 0 1.6.8 1.6 1.7v11.2H2.5z" fill="currentColor" fillOpacity={active ? .2 : .12} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M18 8h4.1c.6 0 1.1.3 1.4.8l2 3.3v4.3H18z" fill="#C6A34A" fillOpacity=".28" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M19.2 8.2v4.1h5.4" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
    <path d="M2.5 16.4h23" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    <circle cx="7.2" cy="17.7" r="2.3" fill="#F7F3E8" stroke="currentColor" strokeWidth="1.6"/>
    <circle cx="21.1" cy="17.7" r="2.3" fill="#F7F3E8" stroke="currentColor" strokeWidth="1.6"/>
    <circle cx="7.2" cy="17.7" r=".7" fill="#C6A34A"/>
    <circle cx="21.1" cy="17.7" r=".7" fill="#C6A34A"/>
  </svg>;
}

function AccountIcon({ active }: IconProps) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
    <circle cx="12" cy="8" r="3.5" fill="currentColor" fillOpacity={active ? .17 : .08} stroke="currentColor" strokeWidth="1.7"/>
    <path d="M4.3 20c.5-3.6 3.5-5.8 7.7-5.8s7.2 2.2 7.7 5.8" fill="currentColor" fillOpacity={active ? .13 : .06} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/>
    <path d="M17.1 4.9a3.4 3.4 0 0 1 2.2 3.2" stroke="#C6A34A" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>;
}

const items = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/shop", label: "Shop", icon: ShopIcon },
  { href: "/cart", label: "Cart", icon: CartIcon },
  { href: "/track", label: "Track", icon: TruckIcon },
  { href: "/account", label: "Account", icon: AccountIcon },
];

export function MobileStoreNav() {
  const pathname = usePathname();
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAffiliatePage = pathname === "/affiliate" || pathname.startsWith("/affiliate/") || pathname === "/affiliates" || pathname.startsWith("/affiliates/");
  const [cartCount,setCartCount]=useState(0);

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

  if (isAdminPage || isAffiliatePage) return null;

  return (
    <nav aria-label="Mobile shopping navigation" className="mobile-store-nav fixed inset-x-0 bottom-0 z-[60] grid grid-cols-5 px-2 pt-2 sm:hidden">
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`mobile-store-nav__item ${active ? "is-active" : ""}`}
          >
            <span className="mobile-store-nav__icon" aria-hidden="true"><Icon active={active} />{item.href==="/cart"&&cartCount>0&&<span className="ec-mobile-cart-count">{cartCount>99?"99+":cartCount}</span>}</span>
            <span className="mobile-store-nav__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
