"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, Store, ShoppingCart, Truck, UserRound, type LucideIcon } from "lucide-react";

type StoreNavItem = { href: string; label: string; icon: LucideIcon };

const items: StoreNavItem[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/shop", label: "Shop", icon: Store },
  { href: "/cart", label: "Cart", icon: ShoppingCart },
  { href: "/track", label: "Track", icon: Truck },
  { href: "/account", label: "Account", icon: UserRound },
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
            <span className="mobile-store-nav__icon" aria-hidden="true"><Icon size={21} strokeWidth={active ? 2.05 : 1.8} className="mobile-store-nav__glyph" />{item.href==="/cart"&&cartCount>0&&<span className="ec-mobile-cart-count">{cartCount>99?"99+":cartCount}</span>}</span>
            <span className="mobile-store-nav__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
