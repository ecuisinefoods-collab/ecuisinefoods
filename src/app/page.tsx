import Link from "next/link";
import { ArrowRight, ChevronRight, Facebook, Instagram, MessageCircle, Music2, ShoppingBasket, Star, Youtube } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ProductCatalog } from "@/components/product-catalog";
import { SiteHeader } from "@/components/site-header";
import { HomeHeroVideoPlaylist } from "@/components/home-hero-video-playlist";

type Variant = {
  id: string; pack_size: string; price: number; sale_price: number | null;
  sale_starts_at: string | null; sale_ends_at: string | null; stock_quantity: number;
};
type Product = {
  id: string; name: string; slug: string; category: string;
  short_description?: string | null; description: string | null;
  ingredients?: string | null; highlights?: string[] | null;
  image_url: string | null; is_featured: boolean; created_at?: string;
  product_variants?: Variant[];
};
type StoreConfig = {
  announcement: string; hero_eyebrow: string; hero_title: string; hero_highlight: string;
  hero_description: string; hero_video_url: string; hero_video_urls?: string[]; hero_video_fallback_url: string;
  hero_primary_cta: string; hero_secondary_cta: string; promise_title: string;
  promise_description: string; quote: string; quote_attribution: string;
  social_facebook: string; social_instagram: string; social_tiktok: string;
  social_x: string; social_youtube: string; social_whatsapp: string;
};
export const dynamic = "force-dynamic";

const defaults: StoreConfig = {
  announcement: "Welcome to eCuisine · Good food, better living",
  hero_eyebrow: "Enjoy the eCuisine feel.",
  hero_title: "Good Food.",
  hero_highlight: "Better Living.",
  hero_description: "Discover thoughtful food choices, shop your favourites and enjoy convenient home delivery and collection options at checkout.",
  hero_video_url: "",
  hero_video_urls: [],
  hero_video_fallback_url: "",
  hero_primary_cta: "Shop the collection",
  hero_secondary_cta: "Discover our story",
  promise_title: "Good food is where better living begins.",
  promise_description: "We are building a food brand grounded in quality, nutrition, trust, innovation and natural ingredients.",
  quote: "We believe every family deserves thoughtful food choices and a brand they can trust.",
  quote_attribution: "The eCuisine vision",
  social_facebook: "https://www.facebook.com/share/1Dwqaoq7hd/",
  social_instagram: "https://www.instagram.com/ecuisine_official",
  social_tiktok: "https://www.tiktok.com/@ecuisine_official",
  social_x: "", social_youtube: "", social_whatsapp: ""
};

const catalog = (items: Product[]) =>
  items as unknown as Parameters<typeof ProductCatalog>[0]["products"];

const comingSoonCategories = [
  { name: "Grains & staples", description: "Everyday food essentials" },
  { name: "Spices & seasonings", description: "A little more flavour" },
  { name: "Beverages", description: "Something to sip" },
  { name: "Snacks", description: "Little bites for any time" }
];

function categoryDescription(category: string) {
  const value = category.toLowerCase();
  if (/grain|staple|rice|maize|yam|flour/.test(value)) return "Everyday essentials for your kitchen.";
  if (/spice|seasoning|pepper|herb/.test(value)) return "A little more flavour for meals made with care.";
  if (/beverage|drink|juice|tea|coffee/.test(value)) return "Refreshing favourites and feel-good sips.";
  if (/snack|nut|biscuit|treat/.test(value)) return "Thoughtful little bites for any time of day.";
  if (/cereal|porridge|pap|tom brown/.test(value)) return "Wholesome choices to brighten your mornings.";
  return "Explore thoughtful food choices in this collection.";
}

export default async function HomePage() {
  let products: Product[] = [];
  let config: StoreConfig = { ...defaults };

  if (supabase) {
    const [settingsResult, productsResult] = await Promise.all([
      supabase.from("site_settings").select("setting_key,setting_value")
        .eq("setting_key", "storefront_config"),
      supabase.from("products")
        .select("id,name,slug,category,short_description,description,ingredients,highlights,image_url,is_featured,created_at,product_variants(id,pack_size,price,sale_price,sale_starts_at,sale_ends_at,stock_quantity)")
        .eq("is_active", true).order("created_at", { ascending: false }).limit(60)
    ]);

    const raw = settingsResult.data?.find(row => row.setting_key === "storefront_config")?.setting_value;
    if (raw) {
      try { config = { ...defaults, ...JSON.parse(raw) }; } catch { config = { ...defaults }; }
    }
    products = (productsResult.data ?? []) as Product[];
  }

  // The homepage hero tagline and calls to action use the approved brand wording.
  config.hero_title = "Nourish your day,";
  config.hero_highlight = "live a little better.";
  config.hero_primary_cta = "Shop our products";
  config.hero_secondary_cta = "Our story";
  config.hero_description = "Thoughtful food choices for everyday living.";

  const featured = products.filter(product => product.is_featured).slice(0, 8);
  const latest = [...products].sort((a, b) =>
    new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
  ).slice(0, 8);
  const newArrivals = latest.filter(product => !featured.some(item => item.id === product.id));
  const liveCategories = Array.from(new Set(products.map(product => product.category).filter(Boolean)));
  const heroVideoUrls = Array.isArray(config.hero_video_urls) ? config.hero_video_urls.filter((url): url is string => typeof url === "string" && /^https?:\/\//i.test(url.trim())).map(url => url.trim()) : [];
  if (!heroVideoUrls.length && config.hero_video_url?.trim()) heroVideoUrls.push(config.hero_video_url.trim());
  const videoEnabled = heroVideoUrls.length > 0;

  return (
    <main className="ec-storefront min-h-screen overflow-hidden bg-white text-[#21382b]">
      <SiteHeader />

      <section className={`ec-home-hero relative isolate overflow-hidden ${videoEnabled ? "ec-home-hero--video" : ""}`}>
        {config.hero_video_fallback_url && (
          <div className="ec-hero-fallback absolute inset-0" style={{ backgroundImage: `url("${config.hero_video_fallback_url}")` }} />
        )}
        {videoEnabled && <HomeHeroVideoPlaylist videos={heroVideoUrls} poster={config.hero_video_fallback_url || undefined} />}
        <div className="ec-hero-overlay absolute inset-0" />
        <div className="ec-hero-orb ec-hero-orb-one absolute -left-24 top-12 h-72 w-72 rounded-full" />
        <div className="ec-hero-orb ec-hero-orb-two absolute -right-20 bottom-0 h-80 w-80 rounded-full" />
        <div className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:py-20 md:py-28">
          <div className="ec-hero-copy max-w-3xl">
            <h1 aria-label="Nourish your day, live a little better." className="ec-hero-title ec-typewriter-title mt-6 text-[3.2rem] font-black leading-[.98] tracking-[-.065em] sm:text-6xl lg:text-[5rem]">
              <span className="ec-typewriter-line block" aria-hidden="true">{Array.from(config.hero_title).map((letter, index) => <span key={index} className="ec-typewriter-letter" style={{ animationDelay: `${0.35 + index * 0.065}s` }}>{letter === " " ? "\u00a0" : letter}</span>)}</span>
              <span className="ec-hero-highlight ec-typewriter-line block" aria-hidden="true">{Array.from(config.hero_highlight).map((letter, index) => <span key={index} className="ec-typewriter-letter" style={{ animationDelay: `${1.65 + index * 0.065}s` }}>{letter === " " ? "\u00a0" : letter}</span>)}</span>
            </h1>
            <p className="ec-hero-description mt-5 max-w-xl text-sm leading-7 sm:text-base">
              {config.hero_description}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/shop" className="ec-primary-cta inline-flex items-center gap-3 rounded-xl px-6 py-3.5 text-xs font-extrabold shadow-lg transition hover:-translate-y-1">
                {config.hero_primary_cta} <ArrowRight size={16} />
              </Link>
              <Link href="/about" className="ec-secondary-cta inline-flex items-center gap-2 rounded-xl border px-5 py-3.5 text-xs font-bold transition hover:-translate-y-1">
                {config.hero_secondary_cta} <ChevronRight size={15} />
              </Link>
            </div>

          </div>
        </div>
      </section>

      <section className="ec-category-section py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-5">
          <div className="ec-section-intro flex items-end justify-between gap-4">
            <div><p className="ec-kicker">A little goodness, every day</p><h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Shop by category</h2><p className="mt-2 text-sm text-[#748277]">Browse our growing range of food products.</p></div>
            <Link href="/shop" className="hidden items-center gap-2 text-xs font-extrabold text-[#087f5b] sm:inline-flex">All products <ArrowRight size={14} /></Link>
          </div>
          <div className="ec-category-word-grid mt-8">
            {liveCategories.map((category, index) => (
              <Link
                key={category}
                href={"/shop?category=" + encodeURIComponent(category)}
                className={`ec-category-word ec-category-word--${index % 5} group`}
              >
                <span className="ec-category-word__index">COLLECTION / {String(index + 1).padStart(2, "0")}</span>
                <span className="ec-category-word__name">{category}</span>
                <span className="ec-category-word__description">{categoryDescription(category)}</span>
                <span className="ec-category-word__action">Explore collection <ArrowRight size={14} /></span>
              </Link>
            ))}
            {comingSoonCategories
              .filter(item => !liveCategories.some(category => category.toLowerCase().includes(item.name.split(" ")[0].toLowerCase())))
              .slice(0, Math.max(0, 5 - liveCategories.length))
              .map((item, index) => (
                <div key={item.name} className={`ec-category-word ec-category-word--${(liveCategories.length + index) % 5} ec-category-word--coming`}>
                  <span className="ec-category-word__index">COMING SOON</span>
                  <span className="ec-category-word__name">{item.name}</span>
                  <span className="ec-category-word__description">{item.description}</span>
                </div>
              ))}
          </div>
        </div>
      </section>


      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-5">
          <div className="ec-section-intro flex items-end justify-between gap-4">
            <div><p className="ec-kicker">Customer favourites</p><h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Best sellers & featured</h2><p className="mt-2 text-sm text-[#748277]">Discover the products currently available in our store.</p></div>
            <Link href="/shop" className="hidden items-center gap-2 text-xs font-extrabold text-[#087f5b] sm:inline-flex">Shop all <ArrowRight size={14} /></Link>
          </div>
          {featured.length ? <div className="mt-6"><ProductCatalog products={catalog(featured)} showToolbar={false} /></div> : <div className="ec-home-empty mt-6"><ShoppingBasket size={25} /><strong>Our first collection is taking shape.</strong><span>New products will appear here as they are added to the shop.</span><Link href="/shop">Visit the shop <ArrowRight size={14} /></Link></div>}
        </div>
      </section>

            {newArrivals.length > 0 && <section className="bg-[#fff] py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-5">
          <div className="ec-section-intro flex items-end justify-between gap-4">
            <div><p className="ec-kicker">Fresh from the catalogue</p><h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">New arrivals</h2><p className="mt-2 text-sm text-[#748277]">See what's new in our collection.</p></div>
            <Link href="/shop" className="hidden items-center gap-2 text-xs font-extrabold text-[#087f5b] sm:inline-flex">Explore all <ArrowRight size={14} /></Link>
          </div>
          <div className="mt-6"><ProductCatalog products={catalog(newArrivals)} showToolbar={false} /></div>
        </div>
      </section>}

      <section className="ec-why-section py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center">
          <p className="ec-kicker">Why eCuisinefoods</p>
          <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{config.promise_title}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#68786c]">{config.promise_description}</p>
          <Link href="/about" className="ec-primary-cta mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-extrabold">Our vision & story <ArrowRight size={15} /></Link>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-5">
          <div className="ec-review-promo flex flex-col gap-5 rounded-[1.7rem] border p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div><p className="ec-kicker">From our community</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">Your experience matters.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-[#748277]">Read customer feedback and share your experience after a completed purchase.</p></div>
            <Link href="/reviews" className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#07543f] px-5 py-3 text-xs font-extrabold text-white">Customer reviews <Star size={14} /></Link>
          </div>
        </div>
      </section>

      <footer className="ec-store-footer">
        <div className="ec-store-footer__main">
          <div className="ec-footer-brand">
            <Link href="/" className="ec-footer-brand__lockup" aria-label="eCuisinefoods home">
              <span className="ec-footer-script-stage" aria-hidden="true">
                <span className="ec-footer-script-line ec-footer-script-line--brand"><span className="ec-footer-script-gold">e</span><span className="ec-footer-script-purple">CUI</span><span className="ec-footer-script-cream">sinefoods</span></span>
                <span className="ec-footer-script-line ec-footer-script-line--feel"><span className="ec-footer-script-gold">The </span><span className="ec-footer-script-cream">eCuisine </span><span className="ec-footer-script-purple">Feel</span></span>
                <span className="ec-footer-script-line ec-footer-script-line--tagline"><span className="ec-footer-script-cream">Good Food. </span><span className="ec-footer-script-gold">Better Living.</span></span>
                <span className="ec-footer-script-line ec-footer-script-line--thought"><span className="ec-footer-script-purple">Thoughtful</span><span className="ec-footer-script-cream"> food choices.</span></span>
              </span>
              <span className="sr-only">eCuisinefoods — The eCuisine Feel. Good Food. Better Living. Thoughtful food choices.</span>
            </Link>
          </div>

          <nav className="ec-footer-group" aria-label="Explore eCuisinefoods">
            <h3>Explore</h3>
            <div className="ec-footer-links">
              <Link href="/shop">Shop all products</Link>
              <Link href="/about">Our story</Link>
              <Link href="/affiliates">Affiliate</Link>
              <Link href="/partnerships">Partnership opportunities</Link>
            </div>
          </nav>

          <nav className="ec-footer-group" aria-label="Customer care">
            <h3>Customer care</h3>
            <div className="ec-footer-links">
              <Link href="/track">Track an order</Link>
              <Link href="/faq">Frequently asked questions</Link>
              <Link href="/contact">Contact us</Link>
              <Link href="/reviews">Customer reviews</Link>
            </div>
          </nav>

          <div className="ec-footer-group ec-footer-connect">
            <h3>Let’s connect</h3>
            <div className="ec-footer-links">
              <a href="mailto:ecuisinefoods@gmail.com">ecuisinefoods@gmail.com</a>
              <a href="https://wa.me/2348080942328" target="_blank" rel="noreferrer">WhatsApp · +234 808 094 2328</a>
            </div>
            <div className="ec-footer-socials" aria-label="Social media">
              {[
                { url: config.social_facebook, label: "Facebook", Icon: Facebook, style: "facebook" },
                { url: config.social_instagram, label: "Instagram", Icon: Instagram, style: "instagram" },
                { url: config.social_tiktok, label: "TikTok", Icon: Music2, style: "tiktok" },
                { url: config.social_x, label: "X", Icon: null, style: "x" },
                { url: config.social_youtube, label: "YouTube", Icon: Youtube, style: "youtube" },
                { url: config.social_whatsapp?.trim() || "https://wa.me/2348080942328", label: "WhatsApp", Icon: MessageCircle, style: "whatsapp" }
              ].filter(item => item.url?.trim()).map(item => (
                <a key={item.label} href={item.url} target="_blank" rel="noreferrer" aria-label={item.label} title={item.label} className={`ec-footer-social ec-footer-social--${item.style}`}>
                  {item.Icon ? <item.Icon size={15} strokeWidth={2} /> : <span className="ec-footer-social__x">𝕏</span>}
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="ec-footer-brand-message" aria-label="eCuisinefoods brand promise">
          <p className="ec-footer-brand-message__eyebrow">OUR PHILOSOPHY</p>
          <h2>Good Food. Better Living.</h2>
          <p>Thoughtful food choices for everyday living.</p>
        </div>
        <div className="ec-store-footer__bottom">
          <div>
            <span>© {new Date().getFullYear()} eCuisinefoods. All rights reserved.</span>
            <span>Good food. Better living.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
