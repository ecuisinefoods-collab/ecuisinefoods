import { ShopCartArtwork } from "@/components/shop-cart-artwork";
import { AssistantWidget } from "@/components/assistant-widget";
import { SiteHeader } from "@/components/site-header";
import { AnnouncementBar } from "@/components/announcement-bar";
import { ProductCatalog } from "@/components/product-catalog";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, ArrowRight, BadgePercent, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import styles from "./shop-cart-hero.module.css";
import { shopCartImageSrc } from "./cart-image";

type Variant = { id:string; pack_size:string; price:number; sale_price:number|null; sale_starts_at:string|null; sale_ends_at:string|null; stock_quantity:number };
type Product = { id:string; name:string; slug:string; category:string; short_description?:string|null; description:string|null; ingredients?:string|null; highlights?:string[]|null; image_url:string|null; is_featured?:boolean; created_at?:string; product_variants?:Variant[] };
export const dynamic="force-dynamic";

const comingSoonCategories = [
  { name:"Grains & staples", description:"Everyday food essentials" },
  { name:"Spices & seasonings", description:"A little more flavour" },
  { name:"Beverages", description:"Something to sip" },
  { name:"Snacks", description:"Little bites for any time" }
];

function categoryDescription(category:string) {
  const value=category.toLowerCase();
  if (/grain|staple|rice|maize|yam|flour/.test(value)) return "Everyday essentials for your kitchen.";
  if (/spice|seasoning|pepper|herb/.test(value)) return "A little more flavour for meals made with care.";
  if (/beverage|drink|juice|tea|coffee/.test(value)) return "Refreshing favourites and feel-good sips.";
  if (/snack|nut|biscuit|treat/.test(value)) return "Thoughtful little bites for any time of day.";
  if (/cereal|porridge|pap|tom brown/.test(value)) return "Wholesome choices to brighten your mornings.";
  return "Explore thoughtful food choices in this collection.";
}

export default async function ShopPage({searchParams}:{searchParams:Promise<{category?:string|string[];search?:string|string[]}>}) {
  const params=await searchParams;
  const initialCategory=Array.isArray(params.category)?params.category[0]||"All products":params.category||"All products";
  const initialSearch=Array.isArray(params.search)?params.search[0]||"":params.search||"";
  let products:Product[]=[];
  let announcement = "Good food, better living.";
  let cartImageUrls = [shopCartImageSrc];
  if(supabase) {
    const [productsResult, settingsResult] = await Promise.all([
      supabase.from("products")
        .select("id,name,slug,category,short_description,description,ingredients,highlights,image_url,is_featured,created_at,product_variants(id,pack_size,price,sale_price,sale_starts_at,sale_ends_at,stock_quantity)")
        .eq("is_active",true).order("name"),
      supabase.from("site_settings").select("setting_key,setting_value").eq("setting_key","storefront_config").maybeSingle()
    ]);
    products=(productsResult.data||[]) as Product[];
    const rawConfig = settingsResult.data?.setting_value;
    if (typeof rawConfig === "string") {
      try {
        const savedConfig = JSON.parse(rawConfig);
        if (typeof savedConfig.announcement === "string" && savedConfig.announcement.trim()) announcement = savedConfig.announcement.trim();
        const savedImages = Array.isArray(savedConfig.shop_cart_image_urls)
          ? savedConfig.shop_cart_image_urls.filter((url: unknown): url is string => typeof url === "string" && /^https?:\/\//i.test(url.trim())).map((url: string) => url.trim())
          : [];
        if (savedImages.length) cartImageUrls = savedImages;
        else if (typeof savedConfig.shop_cart_image_url === "string" && /^https?:\/\//i.test(savedConfig.shop_cart_image_url)) cartImageUrls = [savedConfig.shop_cart_image_url.trim()];
      } catch { /* Keep the safe fallback storefront settings. */ }
    }
  }
  const categories=Array.from(new Set(products.map(product=>product.category).filter(Boolean)));
  const catalog=products as unknown as Parameters<typeof ProductCatalog>[0]["products"];

  return <><main className="ec-shop-page min-h-screen overflow-hidden bg-[#fffdf7] text-[#203329]">
    <AnnouncementBar announcement={announcement}/>
    <SiteHeader/>

    <section className="ec-shop-hero relative overflow-hidden">
      <div className="ec-shop-hero-orb ec-shop-hero-orb-one"/>
      <div className="ec-shop-hero-orb ec-shop-hero-orb-two"/>
      <div className="relative mx-auto max-w-7xl px-5 py-10 sm:py-14 md:py-16">
        <div className={styles.heroGrid}>
          <div className={styles.heroCopy}>
            <Link href="/" className="ec-shop-back-link inline-flex items-center gap-2 rounded-full border border-[#dce8d8] bg-white/85 px-4 py-2.5 text-[11px] font-extrabold text-[#315b43] shadow-sm transition hover:-translate-y-0.5 hover:border-[#b9d0b2] hover:bg-white"><ArrowLeft size={14}/> Back to home</Link>
            
            <h1 className="mt-5 text-[2.8rem] font-black leading-[1.02] tracking-[-.06em] text-[#07543f] sm:text-6xl lg:text-[4.5rem]">Find your everyday <span className="block text-[#e2a900]">favourites.</span></h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-[#68766b] sm:text-base">Good food, thoughtful choices and little everyday joys. Explore the eCuisine collection and fill your basket with something lovely.</p>
            <div className="mt-7 flex flex-wrap gap-3 max-md:justify-center">
              <Link href="#products" className="inline-flex items-center gap-2 rounded-xl bg-[#087f5b] px-6 py-3.5 text-xs font-extrabold text-white shadow-lg transition hover:-translate-y-1 hover:bg-[#07543f]">Browse products <ArrowRight size={15}/></Link>
              <Link href="/contact" className="ec-secondary-cta inline-flex items-center gap-2 rounded-xl border border-[#cddacb] bg-white/75 px-5 py-3.5 text-xs font-bold text-[#315b43] transition">Need help? Contact us</Link>
            </div>
          </div>
          <div className={styles.cartScene} aria-label="A colourful three-dimensional shopping cart filled with groceries">
            <span className={`${styles.sparkle} ${styles.sparkleOne}`} aria-hidden="true">✦</span>
            <span className={`${styles.sparkle} ${styles.sparkleTwo}`} aria-hidden="true">✧</span>
            <span className={`${styles.sparkle} ${styles.sparkleThree}`} aria-hidden="true">✦</span>
            <span className={styles.cartGround} aria-hidden="true"/>
            <ShopCartArtwork
              images={cartImageUrls}
              className={styles.cartArtwork}
              sizes="(max-width: 767px) 42vw, 370px"
              priority
            />
            <div className={styles.cartNote}><span className={styles.cartNoteDot}/><span>GOOD FOOD, BETTER LIVING</span></div>

            
          </div>
        </div>
      </div>
    </section>

    <section id="products" className="ec-shop-catalogue-section scroll-mt-28 py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-5">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div><p className="ec-shop-section-kicker">Shop the collection</p><h2 className="mt-2 text-3xl font-black tracking-tight text-[#183d2b] sm:text-4xl">Products available now</h2><p className="mt-2 text-sm text-[#758276]">Current prices and pack availability are taken from our live catalogue.</p></div>
          <div className="flex flex-wrap gap-2 text-[10px] font-bold text-[#6d7e70]"><span className="rounded-full border border-[#dce8d8] bg-white px-3 py-2"><BadgePercent size={12} className="mr-1 inline"/> Live offers where available</span><span className="rounded-full border border-[#dce8d8] bg-white px-3 py-2">Prices in Nigerian naira</span></div>
        </div>
        <ProductCatalog products={catalog} initialCategory={initialCategory} initialSearch={initialSearch}/>
        {!products.length&&<p className="mt-5 text-center text-xs text-[#849184]">Our active product range will appear here as products are made available.</p>}
      </div>
    </section>

    <section className="ec-category-section ec-shop-category-section py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-5">
        <div className="ec-section-intro flex items-end justify-between gap-4">
          <div><p className="ec-kicker">A little goodness, every day</p><h2 className="mt-2 text-3xl font-black tracking-tight text-[#183d2b] sm:text-4xl">Shop by category</h2><p className="mt-2 text-sm text-[#748277]">Browse our available food collections.</p></div>
          <Link href="/shop#products" className="hidden items-center gap-2 text-xs font-extrabold text-[#087f5b] sm:inline-flex">All products <ArrowRight size={14}/></Link>
        </div>
        <div className="ec-category-word-grid mt-8">
          {categories.map((category,index)=>(
            <Link key={category} href={"/shop?category="+encodeURIComponent(category)+"#products"} className={`ec-category-word ec-category-word--${index%5} group`}>
              <span className="ec-category-word__index">COLLECTION / {String(index+1).padStart(2,"0")}</span>
              <span className="ec-category-word__name">{category}</span>
              <span className="ec-category-word__description">{categoryDescription(category)}</span>
              <span className="ec-category-word__action">Explore collection <ArrowRight size={14}/></span>
            </Link>
          ))}
          {comingSoonCategories
            .filter(item=>!categories.some(category=>category.toLowerCase().includes(item.name.split(" ")[0].toLowerCase())))
            .slice(0,Math.max(0,5-categories.length))
            .map((item,index)=>(
              <div key={item.name} className={`ec-category-word ec-category-word--${(categories.length+index)%5} ec-category-word--coming`}>
                <span className="ec-category-word__index">COMING SOON</span>
                <span className="ec-category-word__name">{item.name}</span>
                <span className="ec-category-word__description">{item.description}</span>
              </div>
            ))}
        </div>
      </div>
    </section>

  </main><AssistantWidget /></>;
}
