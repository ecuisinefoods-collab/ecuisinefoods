"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { getEffectivePrice, getDiscountPercent } from "@/lib/product-pricing";

type Variant = { id:string; pack_size:string; price:number; sale_price:number|null; sale_starts_at:string|null; sale_ends_at:string|null; stock_quantity:number };
type CartItem = { variant_id:string; product_id:string; name:string; pack_size:string; price:number; original_price?:number; qty:number; stock_quantity?:number; image_url?:string|null };
const KEY="ecuisinefoods-cart-v1";
const money=(value:number)=>"₦"+Number(value||0).toLocaleString("en-NG");

export function ProductPurchasePanel({productId,productName,productImage,variants}:{productId:string;productName:string;productImage:string|null;variants:Variant[]}) {
  const router=useRouter();
  const available=useMemo(()=>variants.filter(variant=>variant.stock_quantity>0),[variants]);
  const [selected,setSelected]=useState(available[0]?.id??"");
  const [qty,setQty]=useState(1);
  const [askCheckout,setAskCheckout]=useState(false);
  const [storageError,setStorageError]=useState("");
  const [cartItems,setCartItems]=useState<CartItem[]>([]);
  useEffect(()=>{
    try{setCartItems(JSON.parse(localStorage.getItem(KEY)||"[]") as CartItem[]);}catch{setCartItems([]);}
  },[]);
  const current=variants.find(variant=>variant.id===selected);
  const lineTotal=current?getEffectivePrice(current)*qty:0;
  const alreadyInCart=current?cartItems.find(item=>item.variant_id===current.id)?.qty??0:0;
  const remaining=current?Math.max(0,current.stock_quantity-alreadyInCart):0;

  function saveSelection() {
    if(!current||current.stock_quantity<1)return;
    try {
      let cart:CartItem[]=[];
      try{cart=JSON.parse(localStorage.getItem(KEY)||"[]") as CartItem[];}catch{cart=[];}
      const found=cart.find(item=>item.variant_id===current.id);
      const safeQty=Math.min(Math.max(1,Math.floor(qty)),Math.max(0,current.stock_quantity-(found?.qty??0)));
      if(safeQty<1){setStorageError("Your cart already contains all currently available units of this pack size.");return;}
      const next=found
        ?cart.map(item=>item.variant_id===current.id?{...item,qty:item.qty+safeQty,price:getEffectivePrice(current),original_price:Number(current.price),stock_quantity:current.stock_quantity,image_url:productImage}:item)
        :[...cart,{variant_id:current.id,product_id:productId,name:productName,pack_size:current.pack_size,price:getEffectivePrice(current),original_price:Number(current.price),qty:safeQty,stock_quantity:current.stock_quantity,image_url:productImage}];
      localStorage.setItem(KEY,JSON.stringify(next));
      window.dispatchEvent(new Event("ecuisine-cart-updated"));
      setCartItems(next);
      setStorageError("");
      setAskCheckout(true);
    } catch {
      setStorageError("We could not save your selection. Please enable browser storage and try again.");
    }
  }

  return <>
    <section className="ec-purchase-panel mt-6 rounded-[1.5rem] border p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#879286]">Choose your pack</p>
          <p className="mt-1 text-xs leading-5 text-[#71816f]">Each size is shown with its current price and availability.</p>
        </div>
        {available.length>0
          ?<span className="inline-flex items-center gap-1 rounded-full bg-[#eaf5e7] px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-[#47764a]"><Check size={11}/> {available.length} in stock</span>
          :<span className="rounded-full bg-[#fbece5] px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-[#a34b42]">Currently unavailable</span>}
      </div>

      {variants.length>0?(
        <div className={`mt-4 grid gap-3 ${variants.length===1?"grid-cols-1":"grid-cols-1 sm:grid-cols-2"}`}>
          {variants.map(variant=>{
            const isSelected=selected===variant.id;
            const inStock=variant.stock_quantity>0;
            const discount=getDiscountPercent(variant);
            return <button
              key={variant.id}
              type="button"
              disabled={!inStock}
              onClick={()=>{setSelected(variant.id);setQty(1);setStorageError("");}}
              aria-pressed={isSelected}
              className={`flex min-w-0 flex-col rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${isSelected?"border-[#07543f] bg-[#f0f6ee] ring-1 ring-[#07543f]/15":"border-[#e5eadf] bg-white hover:border-[#a7bea3]"}`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="text-sm font-extrabold text-[#304936]">{variant.pack_size}</span>
                <span className={`rounded-full px-2.5 py-1 text-[8px] font-black uppercase tracking-wide ${inStock?"bg-[#eaf4e7] text-[#47764a]":"bg-[#f2eee8] text-[#8b8171]"}`}>{inStock?"In stock":"Out of stock"}</span>
              </span>
              <span className="mt-2 text-xl font-black tabular-nums text-[#07543f]">{money(getEffectivePrice(variant))}</span>
              {discount>0&&<span className="mt-1 text-[10px] font-semibold text-[#9a6b39]"><span className="line-through">{money(Number(variant.price))}</span> · {discount}% off</span>}
              {isSelected&&<span className="mt-2 text-[9px] font-black uppercase tracking-[.12em] text-[#07543f]">Selected pack</span>}
            </button>;
          })}
        </div>
      ):<p className="mt-4 rounded-xl border border-dashed border-[#e3e8dd] bg-[#fafbf7] px-3 py-4 text-xs leading-5 text-[#849184]">Pack sizes and prices are not available for this product yet.</p>}

      {current&&current.stock_quantity>0?(
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#edf0e9] pt-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#71816f]">Quantity</p>
              <div className="mt-2 flex items-center gap-3">
                <button type="button" onClick={()=>setQty(value=>Math.max(1,value-1))} disabled={qty<=1} aria-label="Decrease quantity" className="grid h-9 w-9 place-items-center rounded-full border border-[#d4e2d0] bg-white text-[#315b43] disabled:opacity-35"><Minus size={14}/></button>
                <span aria-live="polite" className="min-w-5 text-center text-base font-black tabular-nums text-[#203b2a]">{qty}</span>
                <button type="button" onClick={()=>setQty(value=>Math.min(remaining,value+1))} disabled={qty>=remaining} aria-label="Increase quantity" className="grid h-9 w-9 place-items-center rounded-full border border-[#d4e2d0] bg-white text-[#315b43] disabled:opacity-35"><Plus size={14}/></button>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#71816f]">Your total</p>
              <p className="mt-1 text-xl font-black tabular-nums text-[#07543f]">{money(lineTotal)}</p>
              <p className="mt-1 text-[10px] text-[#849184]">{qty} × {money(getEffectivePrice(current))}</p>
            </div>
          </div>
          {remaining<1&&<p className="mt-3 rounded-xl bg-[#fff7e7] px-3 py-2.5 text-xs leading-5 text-[#856c36]">Your cart already contains all currently available units of this pack size.</p>}
          <button type="button" onClick={saveSelection} disabled={remaining<1} className="ec-buy-now mt-5 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl px-5 py-4 text-sm font-black uppercase tracking-[.08em] text-white transition disabled:cursor-not-allowed disabled:opacity-45">
            <ShoppingBag size={18} strokeWidth={2.5}/> Add to cart <span className="ml-auto tabular-nums">{money(lineTotal)}</span> <ArrowRight size={16}/>
          </button>
        </>
      ):<p className="mt-4 rounded-xl bg-[#fff7e7] p-4 text-sm leading-6 text-[#856c36]">There are no pack sizes available to order right now.</p>}
      {storageError&&<p role="alert" className="mt-3 rounded-xl border border-[#f0d8ce] bg-[#fff5f0] px-3 py-2.5 text-xs leading-5 text-[#9a5143]">{storageError}</p>}
    </section>

    {askCheckout&&<div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#10251a]/65 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="ec-added-title" className="w-full max-w-sm rounded-[1.6rem] bg-[#fffefa] p-6 text-center shadow-2xl"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#eaf5e7] text-[#287548]"><Check size={23}/></span><h2 id="ec-added-title" className="mt-4 text-xl font-black text-[#173e2d]">Added to your cart!</h2><p className="mt-2 text-sm leading-6 text-[#71816f]">Would you like to check out now?</p><div className="mt-5 grid grid-cols-2 gap-3"><button type="button" onClick={()=>setAskCheckout(false)} className="rounded-xl border border-[#dce5d8] px-4 py-3 text-sm font-bold text-[#45634d]">No, keep shopping</button><button type="button" onClick={()=>{setAskCheckout(false);router.push("/checkout");}} className="rounded-xl bg-[#087f5b] px-4 py-3 text-sm font-black text-white">Yes, check out</button></div></section></div>}
  </>;
}
