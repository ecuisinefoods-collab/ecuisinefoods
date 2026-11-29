"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Image as ImageIcon, LoaderCircle, Save, Type, Globe2, Layers3, Package, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { BrandLogoUploader } from "@/components/brand-logo-uploader";

type Config = {
  announcement: string;
  promise_title: string;
  promise_description: string;
  social_facebook: string;
  social_instagram: string;
  social_tiktok: string;
  social_x: string;
  social_youtube: string;
  social_whatsapp: string;
};

const defaults: Config = {
  announcement: "Good food, better living.",
  promise_title: "Good food is where better living begins.",
  promise_description: "We are building a food brand grounded in quality, nutrition, trust, innovation and natural ingredients.",
  social_facebook: "https://www.facebook.com/share/1Dwqaoq7hd/",
  social_instagram: "https://www.instagram.com/ecuisine_official",
  social_tiktok: "https://www.tiktok.com/@ecuisine_official",
  social_x: "",
  social_youtube: "",
  social_whatsapp: ""
};

const contentFields: [keyof Config, string, string][] = [
  ["announcement", "Announcement message", "A short message displayed above the Shop page."],
  ["promise_title", "Why eCuisinefoods heading", "The heading in the brand philosophy section on the homepage."],
  ["promise_description", "Brand philosophy", "The supporting paragraph beneath that heading."]
];

const socialFields: [keyof Config, string][] = [
  ["social_facebook", "Facebook"],
  ["social_instagram", "Instagram"],
  ["social_tiktok", "TikTok"],
  ["social_x", "X"],
  ["social_youtube", "YouTube"],
  ["social_whatsapp", "WhatsApp"]
];

export default function StorefrontEditorPage() {
  const [config, setConfig] = useState<Config>(defaults);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Database connection is not configured.");
      setLoading(false);
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Please sign in through the admin dashboard.");
      setLoading(false);
      return;
    }
    const { data: profile } = await supabase.from("admin_profiles")
      .select("role,is_active").eq("user_id", user.id).maybeSingle();
    if (!profile?.is_active || !["owner", "store_manager"].includes(profile.role)) {
      setError("Only the owner or an authorised store manager can edit the storefront.");
      setLoading(false);
      return;
    }
    setAuthorized(true);
    const { data: settings, error: readError } = await supabase.from("site_settings")
      .select("setting_key,setting_value").eq("setting_key", "storefront_config").maybeSingle();
    if (readError) setError(readError.message);
    else if (settings?.setting_value) {
      try {
        // Keep existing media and other stored settings intact when saving the smaller editor.
        setConfig({ ...defaults, ...JSON.parse(settings.setting_value) });
      } catch {
        setError("Saved storefront settings could not be read. Defaults are shown.");
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const change = (key: keyof Config, value: string) => {
    setConfig(current => ({ ...current, [key]: value }));
    setMessage("");
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !authorized) return;
    setSaving(true);
    setError("");
    setMessage("");
    const { error: saveError } = await supabase.from("site_settings").upsert({
      setting_key: "storefront_config",
      setting_value: JSON.stringify(config),
      updated_at: new Date().toISOString()
    }, { onConflict: "setting_key" });
    if (saveError) setError(saveError.message);
    else setMessage("Your storefront content has been saved. Refresh the website to see the updates.");
    setSaving(false);
  };

  if (loading) return <main className="admin-glass-shell grid min-h-screen place-items-center bg-[#f5f7f3] text-sm text-[#42694b]"><LoaderCircle className="mr-2 animate-spin" />Loading storefront editor…</main>;
  if (!authorized) return <main className="min-h-screen bg-[#f5f7f3] p-8"><div className="mx-auto max-w-lg rounded-2xl bg-white p-7"><h1 className="text-xl font-bold">Storefront editor access</h1><p className="mt-3 text-sm text-red-700">{error}</p><Link href="/admin" className="mt-5 inline-flex text-sm font-bold text-[#315b43]">Back to admin</Link></div></main>;

  return (
    <main className="min-h-screen bg-[#f5f7f3] px-4 py-8 text-[#26392c] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin" className="inline-flex items-center gap-2 text-xs font-bold text-[#65806a]"><ArrowLeft size={14} /> Admin overview</Link>
        <header className="mt-5">
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#8b9986]">Website management</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#1c3c29]">Storefront editor</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#7d897a]">Manage the content and media that are actually used across your current website. Product listings, pack sizes, prices and categories continue to come directly from your product catalogue.</p>
        </header>

        {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        {message && <p role="status" className="mt-5 rounded-xl bg-green-50 p-3 text-xs font-semibold text-green-800">{message}</p>}

        <section className="mt-7 rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf5e9] text-[#087f5b]"><Globe2 size={19} /></span><div><h2 className="font-bold">Storefront identity</h2><p className="mt-1 text-xs text-[#7d897a]">Keep the approved logo and visual identity consistent across the website.</p></div></div>
          <div className="mt-5"><BrandLogoUploader /></div>
          <p className="mt-3 text-[11px] leading-5 text-[#879184]">The website’s green, cream, white and gold styling is kept consistent with the approved brand direction rather than exposed as editable colour controls.</p>
        </section>

        <section className="mt-5 rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf5e9] text-[#087f5b]"><ImageIcon size={19} /></span><div><h2 className="font-bold">Website imagery and video</h2><p className="mt-1 text-xs text-[#7d897a]">Manage the artwork used in the homepage and Shop hero areas.</p></div></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link href="/admin/storefront/media" className="group flex items-center justify-between gap-3 rounded-xl border border-[#e2e9df] bg-[#fbfcfa] p-4 transition hover:border-[#b9d0b2] hover:bg-[#f5faf2]"><span><span className="block text-sm font-bold text-[#315b43]">Homepage video & fallback image</span><span className="mt-1 block text-xs text-[#879184]">Add, order and preview the looping homepage video playlist and mobile fallback image.</span></span><ArrowRight size={17} className="shrink-0 text-[#66846b] transition group-hover:translate-x-1" /></Link>
            <Link href="/admin/storefront/media" className="group flex items-center justify-between gap-3 rounded-xl border border-[#e2e9df] bg-[#fbfcfa] p-4 transition hover:border-[#b9d0b2] hover:bg-[#f5faf2]"><span><span className="block text-sm font-bold text-[#315b43]">Shop page cart artwork</span><span className="mt-1 block text-xs text-[#879184]">Add, order and preview the rotating Shop cart image gallery.</span></span><ArrowRight size={17} className="shrink-0 text-[#66846b] transition group-hover:translate-x-1" /></Link>
          </div>
        </section>

        <form onSubmit={save} className="mt-5 space-y-5">
          <section className="rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-5 flex items-center gap-2"><Type size={18} /><h2 className="font-bold">Homepage and announcement content</h2></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {contentFields.map(([key, label, hint]) => <label key={key} className={key === "promise_description" ? "sm:col-span-2 block text-xs font-bold text-[#405443]" : "block text-xs font-bold text-[#405443]"}>
                {label}<span className="mt-1 block text-[10px] font-normal text-[#899487]">{hint}</span>
                {key === "promise_description" ? <textarea rows={4} value={config[key]} onChange={event => change(key, event.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcfa] px-4 py-3 text-sm font-normal outline-none focus:border-[#4c805b]" /> : <input value={config[key]} onChange={event => change(key, event.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcfa] px-4 py-3 text-sm font-normal outline-none focus:border-[#4c805b]" />}
              </label>)}
            </div>
            <div className="mt-5 rounded-xl bg-[#f5f8f2] p-4"><div className="flex items-center gap-2 text-xs font-bold text-[#315b43]"><Sparkles size={15} /> Homepage hero wording</div><p className="mt-2 text-xs leading-5 text-[#748277]">The main headline, supporting line and calls to action are intentionally kept consistent with the approved live storefront: “Nourish your day, live a little better.” Use the media controls above to update the hero visual.</p></div>
          </section>

          <section className="rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-2 flex items-center gap-2"><Globe2 size={18} /><h2 className="font-bold">Social media links</h2></div>
            <p className="mb-5 text-xs text-[#7d897a]">These links appear in the Connect area of the website footer. Leave a field blank to hide that social icon.</p>
            <div className="grid gap-4 sm:grid-cols-2">{socialFields.map(([key, label]) => <label key={key} className="block text-xs font-bold text-[#405443]">{label}<input type="url" value={config[key]} onChange={event => change(key, event.target.value)} placeholder="https://…" className="mt-2 w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcfa] px-4 py-3 text-sm font-normal outline-none focus:border-[#4c805b]" /></label>)}</div>
          </section>

          <section className="rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-2 flex items-center gap-2"><Layers3 size={18} /><h2 className="font-bold">Storefront sections</h2></div>
            <p className="text-xs leading-5 text-[#7d897a]">These areas are connected to live website data and update automatically as your catalogue and customer activity change.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#edf0e9] p-4"><Package size={17} className="text-[#087f5b]" /><h3 className="mt-2 text-sm font-bold">Products, prices & pack sizes</h3><p className="mt-1 text-xs leading-5 text-[#879184]">Managed through Products. Active products and their variant prices appear on the homepage and Shop.</p><Link href="/admin/products" className="mt-3 inline-flex text-xs font-bold text-[#087f5b]">Manage products <ArrowRight size={13} className="ml-1" /></Link></div>
              <div className="rounded-xl border border-[#edf0e9] p-4"><Layers3 size={17} className="text-[#087f5b]" /><h3 className="mt-2 text-sm font-bold">Categories & featured products</h3><p className="mt-1 text-xs leading-5 text-[#879184]">Categories come from active products; featured products are controlled by each product’s Featured setting.</p><Link href="/admin/products" className="mt-3 inline-flex text-xs font-bold text-[#087f5b]">Manage catalogue <ArrowRight size={13} className="ml-1" /></Link></div>
            </div>
          </section>

          <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4e9e1] bg-white/95 p-3 shadow-xl backdrop-blur">
            <p className="max-w-md text-[10px] leading-5 text-[#879184]">Only the content edited above is changed. Existing homepage and Shop media settings are preserved.</p>
            <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#087f5b] px-6 py-3 text-xs font-bold text-white disabled:opacity-60"><Save size={15} />{saving ? "Saving…" : "Save storefront changes"}</button>
          </div>
        </form>
      </div>
    </main>
  );
}
