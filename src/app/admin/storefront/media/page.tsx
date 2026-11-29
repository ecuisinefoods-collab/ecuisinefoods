"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ChevronDown, ChevronUp, Film, ImagePlus, LoaderCircle, Plus, Save, Trash2, UploadCloud } from "lucide-react";
import { supabase } from "@/lib/supabase";

type StorefrontConfig = Record<string, unknown> & {
  hero_video_url?: string;
  hero_video_urls?: string[];
  hero_video_fallback_url?: string;
  shop_cart_image_url?: string;
  shop_cart_image_urls?: string[];
};

function isPublicUrl(value: unknown): value is string {
  return typeof value === "string" && /^https?:\/\//i.test(value.trim());
}

function moveItem(items: string[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export default function StorefrontMediaPage() {
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingFallback, setUploadingFallback] = useState(false);
  const [uploadingCartImage, setUploadingCartImage] = useState(false);
  const [config, setConfig] = useState<StorefrontConfig>({});
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [fallbackUrl, setFallbackUrl] = useState("");
  const [cartImageUrls, setCartImageUrls] = useState<string[]>([]);
  const [videoUrlInput, setVideoUrlInput] = useState("");
  const [cartImageUrlInput, setCartImageUrlInput] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) {
        setError("Database connection is not configured.");
        setLoading(false);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError("Please sign in through the admin dashboard first.");
        setLoading(false);
        return;
      }
      const { data: profile } = await supabase
        .from("admin_profiles").select("role,is_active").eq("user_id", user.id).maybeSingle();
      if (!profile?.is_active || !["owner", "marketing_manager"].includes(profile.role)) {
        setError("Only the owner or an authorised marketing manager can upload homepage media.");
        setLoading(false);
        return;
      }
      const { data, error: readError } = await supabase
        .from("site_settings").select("setting_value").eq("setting_key", "storefront_config").maybeSingle();
      if (!alive) return;
      if (readError) setError(readError.message);

      let saved: StorefrontConfig = {};
      try {
        if (data?.setting_value) saved = JSON.parse(data.setting_value) as StorefrontConfig;
      } catch {
        setError("The saved storefront settings could not be read.");
      }

      const savedVideos = Array.isArray(saved.hero_video_urls) ? saved.hero_video_urls.filter(isPublicUrl) : [];
      const legacyVideos = isPublicUrl(saved.hero_video_url) ? [saved.hero_video_url.trim()] : [];
      const savedCartImages = Array.isArray(saved.shop_cart_image_urls) ? saved.shop_cart_image_urls.filter(isPublicUrl) : [];
      const legacyCartImages = isPublicUrl(saved.shop_cart_image_url) ? [saved.shop_cart_image_url.trim()] : [];

      setConfig(saved);
      setVideoUrls(savedVideos.length ? savedVideos.map(url => url.trim()) : legacyVideos);
      setFallbackUrl(isPublicUrl(saved.hero_video_fallback_url) ? saved.hero_video_fallback_url.trim() : "");
      setCartImageUrls(savedCartImages.length ? savedCartImages.map(url => url.trim()) : legacyCartImages);
      setAuthorized(true);
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, []);

  async function generateMobilePoster(file: File): Promise<Blob | null> {
    const objectUrl = URL.createObjectURL(file);
    try {
      const video = document.createElement("video");
      video.preload = "auto";
      video.muted = true;
      video.playsInline = true;
      video.src = objectUrl;
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error("The uploaded MP4 could not be previewed for its mobile fallback."));
      });
      const targetTime = Math.min(1, Math.max(0, (video.duration || 1) * 0.15));
      if (targetTime > 0) {
        await new Promise<void>((resolve, reject) => {
          video.onseeked = () => resolve();
          video.onerror = () => reject(new Error("Could not capture a frame for the mobile fallback."));
          video.currentTime = targetTime;
        });
      }
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) return null;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      return await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async function uploadVideos(files: FileList | null) {
    if (!supabase || !files?.length) return;
    setError("");
    setMessage("");
    setUploadingVideo(true);
    const added: string[] = [];
    let firstUploadedFile: File | null = null;

    for (const file of Array.from(files)) {
      if (file.type !== "video/mp4" || file.size > 100 * 1024 * 1024) {
        setError("One or more files were skipped. Each video must be an MP4 no larger than 100 MB.");
        continue;
      }
      const path = `homepage/hero-playlist-${crypto.randomUUID()}.mp4`;
      const { data, error: uploadError } = await supabase.storage.from("promotion-media")
        .upload(path, file, { upsert: false, contentType: file.type, cacheControl: "3600" });
      if (uploadError) {
        setError(uploadError.message);
        continue;
      }
      added.push(supabase.storage.from("promotion-media").getPublicUrl(data.path).data.publicUrl);
      if (!firstUploadedFile) firstUploadedFile = file;
    }

    if (added.length) {
      setVideoUrls(current => [...current, ...added]);
      if (!fallbackUrl && firstUploadedFile) {
        try {
          const poster = await generateMobilePoster(firstUploadedFile);
          if (poster) {
            const posterPath = `homepage/mobile-fallback-${crypto.randomUUID()}.jpg`;
            const { data: posterData, error: posterError } = await supabase.storage.from("promotion-media")
              .upload(posterPath, poster, { upsert: false, contentType: "image/jpeg", cacheControl: "3600" });
            if (!posterError) {
              setFallbackUrl(supabase.storage.from("promotion-media").getPublicUrl(posterData.path).data.publicUrl);
            }
          }
        } catch {
          // A fallback can still be uploaded separately if poster extraction is unavailable.
        }
      }
      setMessage(added.length === 1
        ? "Hero video added to the playlist. Save to publish the updated loop."
        : added.length + " hero videos added to the playlist. Save to publish the updated loop.");
    }
    setUploadingVideo(false);
  }

  async function uploadFallback(file: File | undefined) {
    if (!supabase || !file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG, PNG or WebP fallback image no larger than 5 MB.");
      return;
    }
    setError("");
    setMessage("");
    setUploadingFallback(true);
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `homepage/mobile-fallback-${crypto.randomUUID()}.${extension}`;
    const { data, error: uploadError } = await supabase.storage.from("promotion-media")
      .upload(path, file, { upsert: false, contentType: file.type, cacheControl: "3600" });
    if (uploadError) setError(uploadError.message);
    else {
      setFallbackUrl(supabase.storage.from("promotion-media").getPublicUrl(data.path).data.publicUrl);
      setMessage("Mobile fallback image uploaded. Save to publish it.");
    }
    setUploadingFallback(false);
  }

  async function uploadCartArtwork(files: FileList | null) {
    if (!supabase || !files?.length) return;
    setError("");
    setMessage("");
    setUploadingCartImage(true);
    const added: string[] = [];
    for (const file of Array.from(files)) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        setError("One or more images were skipped. Each must be JPG, PNG or WebP up to 5 MB.");
        continue;
      }
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `shop/cart-gallery-${crypto.randomUUID()}.${extension}`;
      const { data, error: uploadError } = await supabase.storage.from("promotion-media")
        .upload(path, file, { upsert: false, contentType: file.type, cacheControl: "3600" });
      if (uploadError) setError(uploadError.message);
      else added.push(supabase.storage.from("promotion-media").getPublicUrl(data.path).data.publicUrl);
    }
    if (added.length) {
      setCartImageUrls(current => [...current, ...added]);
      setMessage(added.length + " cart image" + (added.length === 1 ? "" : "s") + " added to the rotating gallery. Save to publish.");
    }
    setUploadingCartImage(false);
  }

  function addVideoUrl() {
    const value = videoUrlInput.trim();
    if (!isPublicUrl(value)) { setError("Enter a valid public video URL."); return; }
    setVideoUrls(current => current.includes(value) ? current : [...current, value]);
    setVideoUrlInput("");
    setError("");
    setMessage("Video URL added to the playlist. Save to publish.");
  }

  function addCartImageUrl() {
    const value = cartImageUrlInput.trim();
    if (!isPublicUrl(value)) { setError("Enter a valid public image URL."); return; }
    setCartImageUrls(current => current.includes(value) ? current : [...current, value]);
    setCartImageUrlInput("");
    setError("");
    setMessage("Image URL added to the cart gallery. Save to publish.");
  }

  async function save() {
    if (!supabase || !authorized) return;
    setSaving(true);
    setError("");
    setMessage("");
    const next: StorefrontConfig = {
      ...config,
      hero_video_urls: videoUrls,
      hero_video_url: videoUrls[0] || "",
      hero_video_fallback_url: fallbackUrl.trim(),
      shop_cart_image_urls: cartImageUrls,
      shop_cart_image_url: cartImageUrls[0] || "",
    };
    const { error: saveError } = await supabase.from("site_settings").upsert({
      setting_key: "storefront_config",
      setting_value: JSON.stringify(next),
      updated_at: new Date().toISOString()
    }, { onConflict: "setting_key" });
    if (saveError) setError(saveError.message);
    else {
      setConfig(next);
      setMessage("Storefront media saved. Your homepage videos will play in sequence, and Shop cart images will rotate.");
    }
    setSaving(false);
  }

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#f4f7f1] text-sm text-[#42694b]"><LoaderCircle className="mr-2 animate-spin" />Loading storefront media settings…</main>;
  if (!authorized) return <main className="min-h-screen bg-[#f4f7f1] p-6"><div className="mx-auto max-w-lg rounded-2xl bg-white p-7"><h1 className="text-xl font-bold">Homepage media access</h1><p className="mt-3 text-sm text-red-700">{error}</p><Link href="/admin" className="mt-5 inline-flex text-sm font-bold text-[#315b43]">Back to admin</Link></div></main>;

  return (
    <main className="min-h-screen bg-[#f4f7f1] px-4 py-8 text-[#26392c] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/admin/storefront" className="inline-flex items-center gap-2 text-xs font-bold text-[#65806a]"><ArrowLeft size={14} /> Storefront editor</Link>
        <header className="mt-5">
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#8b9986]">Homepage & Shop media</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#1c3c29]">Video & image playlists</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#7d897a]">Add multiple MP4 videos for the homepage hero and multiple images for the Shop cart artwork. Items play in the order shown. You can upload files or add public URLs.</p>
        </header>

        {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-5 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">{message}</p>}

        <section className="mt-7 rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#e9f3e6] text-[#087f5b]"><Film size={21} /></span><div><h2 className="font-bold">Homepage hero video playlist</h2><p className="mt-1 text-xs text-[#7d897a]">MP4 · up to 100 MB per file · muted autoplay · sequence loops</p></div></div>
          <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#cbdcc8] bg-[#f8fbf6] px-5 py-8 text-center transition hover:bg-[#f0f7ec]">
            {uploadingVideo ? <LoaderCircle className="animate-spin text-[#087f5b]" size={25} /> : <UploadCloud className="text-[#087f5b]" size={27} />}
            <span className="mt-3 text-sm font-bold text-[#315b43]">{uploadingVideo ? "Uploading videos…" : "Choose one or more MP4 videos"}</span>
            <span className="mt-1 text-[11px] text-[#8a9689]">Each upload is added to the end of your playlist. Existing videos are kept.</span>
            <input type="file" accept="video/mp4,.mp4" multiple disabled={uploadingVideo} onChange={(event: ChangeEvent<HTMLInputElement>) => { void uploadVideos(event.target.files); event.target.value = ""; }} className="sr-only" />
          </label>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input type="url" value={videoUrlInput} onChange={event => setVideoUrlInput(event.target.value)} placeholder="Or paste a public MP4 URL" className="min-w-0 flex-1 rounded-xl border border-[#dfe6dc] bg-white px-4 py-3 text-sm outline-none focus:border-[#4c805b]" />
            <button type="button" onClick={addVideoUrl} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#edf5e9] px-4 py-3 text-xs font-bold text-[#315b43]"><Plus size={15}/> Add URL</button>
          </div>
          <div className="mt-5 space-y-3">
            {videoUrls.length ? videoUrls.map((url, index) => (
              <div key={url} className="rounded-xl border border-[#e4e9e1] bg-[#fbfcfa] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-[#315b43]">Video {index + 1}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" aria-label="Move video up" disabled={index === 0} onClick={() => setVideoUrls(items => moveItem(items,index,-1))} className="rounded-lg border p-2 text-[#55745b] disabled:opacity-30"><ChevronUp size={14}/></button>
                    <button type="button" aria-label="Move video down" disabled={index === videoUrls.length - 1} onClick={() => setVideoUrls(items => moveItem(items,index,1))} className="rounded-lg border p-2 text-[#55745b] disabled:opacity-30"><ChevronDown size={14}/></button>
                    <button type="button" onClick={() => setVideoUrls(items => items.filter((_,i) => i !== index))} className="rounded-lg border border-red-200 p-2 text-red-600"><Trash2 size={14}/></button>
                  </div>
                </div>
                <video src={url} muted controls playsInline preload="metadata" className="mt-3 max-h-48 w-full rounded-lg bg-[#102f22] object-contain"/>
              </div>
            )) : <p className="rounded-xl bg-[#f8faf6] p-4 text-xs text-[#879184]">No homepage videos are selected. Upload or add a URL to enable the hero video.</p>}
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#fff4d3] text-[#9a7014]"><ImagePlus size={21} /></span><div><h2 className="font-bold">Mobile fallback image</h2><p className="mt-1 text-xs text-[#7d897a]">JPG, PNG or WebP · up to 5 MB</p></div></div>
          <p className="mt-3 text-xs leading-5 text-[#879184]">A still frame is generated from the first uploaded MP4 when possible. You can replace it with a better mobile image here.</p>
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#e8dba9] bg-[#fffdf5] px-5 py-7 text-center transition hover:bg-[#fff8df]">
            {uploadingFallback ? <LoaderCircle className="animate-spin text-[#987019]" size={25} /> : <ImagePlus className="text-[#987019]" size={27} />}
            <span className="mt-3 text-sm font-bold text-[#725719]">{uploadingFallback ? "Uploading image…" : "Choose a mobile fallback image"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingFallback} onChange={(event: ChangeEvent<HTMLInputElement>) => { void uploadFallback(event.target.files?.[0]); event.target.value = ""; }} className="sr-only"/>
          </label>
          {fallbackUrl && <div className="mt-4 rounded-xl border border-[#e4e9e1] bg-[#f8faf6] p-3"><img src={fallbackUrl} alt="Homepage mobile fallback preview" className="mx-auto max-h-52 w-full object-contain"/><button type="button" onClick={() => setFallbackUrl("")} className="mt-3 text-xs font-bold text-red-600">Remove fallback image</button></div>}
          <label className="mt-4 block text-xs font-bold text-[#405443]">Fallback image URL<input type="url" value={fallbackUrl} onChange={event => setFallbackUrl(event.target.value)} placeholder="Paste a public image URL" className="mt-2 w-full rounded-xl border border-[#dfe6dc] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-[#4c805b]"/></label>
        </section>

        <section className="mt-5 rounded-2xl border border-[#e4e9e1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#edf5e7] text-[#087f5b]"><ImagePlus size={21} /></span><div><h2 className="font-bold">Shop cart image gallery</h2><p className="mt-1 text-xs text-[#7d897a]">JPG, PNG or WebP · up to 5 MB per image · rotates on Shop page</p></div></div>
          <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#cbdcc8] bg-[#f8fbf6] px-5 py-7 text-center transition hover:bg-[#f0f7ec]">
            {uploadingCartImage ? <LoaderCircle className="animate-spin text-[#087f5b]" size={25} /> : <UploadCloud className="text-[#087f5b]" size={27} />}
            <span className="mt-3 text-sm font-bold text-[#315b43]">{uploadingCartImage ? "Uploading images…" : "Choose multiple cart images"}</span>
            <span className="mt-1 text-[11px] text-[#8a9689]">New images are added to the end of the gallery. Existing images are kept.</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingCartImage} onChange={(event: ChangeEvent<HTMLInputElement>) => { void uploadCartArtwork(event.target.files); event.target.value = ""; }} className="sr-only" />
          </label>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input type="url" value={cartImageUrlInput} onChange={event => setCartImageUrlInput(event.target.value)} placeholder="Or paste a public image URL" className="min-w-0 flex-1 rounded-xl border border-[#dfe6dc] bg-white px-4 py-3 text-sm outline-none focus:border-[#4c805b]" />
            <button type="button" onClick={addCartImageUrl} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#edf5e9] px-4 py-3 text-xs font-bold text-[#315b43]"><Plus size={15}/> Add URL</button>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {cartImageUrls.length ? cartImageUrls.map((url,index) => (
              <div key={url} className="rounded-xl border border-[#e4e9e1] bg-[#f8faf6] p-3">
                <img src={url} alt={"Shop cart artwork " + (index + 1)} className="mx-auto h-32 w-full object-contain"/>
                <div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs font-bold text-[#315b43]">Image {index + 1}</span><div className="flex items-center gap-1"><button type="button" disabled={index===0} aria-label="Move image up" onClick={()=>setCartImageUrls(items=>moveItem(items,index,-1))} className="rounded-lg border p-2 text-[#55745b] disabled:opacity-30"><ChevronUp size={14}/></button><button type="button" disabled={index===cartImageUrls.length-1} aria-label="Move image down" onClick={()=>setCartImageUrls(items=>moveItem(items,index,1))} className="rounded-lg border p-2 text-[#55745b] disabled:opacity-30"><ChevronDown size={14}/></button><button type="button" onClick={()=>setCartImageUrls(items=>items.filter((_,i)=>i!==index))} className="rounded-lg border border-red-200 p-2 text-red-600"><Trash2 size={14}/></button></div></div>
              </div>
            )) : <p className="rounded-xl bg-[#f8faf6] p-4 text-xs text-[#879184]">No custom cart images selected. The built-in artwork will be used.</p>}
          </div>
        </section>

        <div className="sticky bottom-3 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4e9e1] bg-white/95 p-3 shadow-xl backdrop-blur">
          <p className="max-w-md text-[10px] leading-5 text-[#879184]">Uploading stores a file. Save publishes playlist order and changes. Removing an item from a playlist does not delete the stored file.</p>
          <button type="button" disabled={saving || uploadingVideo || uploadingFallback || uploadingCartImage} onClick={() => void save()} className="inline-flex items-center gap-2 rounded-xl bg-[#087f5b] px-6 py-3 text-xs font-bold text-white disabled:opacity-60"><Save size={15} />{saving ? "Saving…" : "Save storefront media"}</button>
        </div>
      </div>
    </main>
  );
}
