"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Review = {
  id: string;
  rating: number;
  review_text: string;
  customer_name: string;
  image_urls: string[];
  created_at: string;
  order_item_id: string | null;
};

export function CustomerReviews({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("customer_reviews")
      .select("id,rating,review_text,customer_name,image_urls,created_at,order_item_id")
      .eq("product_id", productId)
      .eq("is_published", true)
      .order("created_at", { ascending: false });
    if (!error) setReviews((data || []) as Review[]);
  }, [productId]);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy) return;
    const formData = new FormData(event.currentTarget);
    const honeypot = String(formData.get("company_website") || "");
    if (name.trim().length < 2 || body.trim().length < 10) {
      setMessage("Please enter your name and a review of at least 10 characters.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("submit-public-review", {
        body: {
          product_id: productId,
          customer_name: name.trim(),
          rating,
          review_text: body.trim(),
          company_website: honeypot,
        },
      });
      if (error) throw error;
      if (typeof data?.error === "string") throw new Error(data.error);
      setMessage(data?.message || "Thank you. Your review has been sent for moderation.");
      setName("");
      setBody("");
      setRating(5);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't submit your review. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-7">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#8a987e]">Community voices</p>
          <h2 className="mt-2 text-2xl font-semibold text-[#173e2d]">Customer reviews</h2>
        </div>
        <span className="text-xs text-[#758474]">{reviews.length} published</span>
      </div>

      {reviews.length ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {reviews.map(review => (
            <article key={review.id} className="rounded-2xl border border-[#edf0e9] bg-[#fbfcfa] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-sm text-[#304936]">{review.customer_name || "Community member"}</b>
                <span className="text-sm text-[#b58a30]" aria-label={review.rating + " out of 5 stars"}>
                  {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
                </span>
              </div>
              <span className={review.order_item_id
                ? "mt-2 inline-flex rounded-full bg-[#edf5e9] px-2.5 py-1 text-[9px] font-bold text-[#386344]"
                : "mt-2 inline-flex rounded-full bg-[#f5f1e5] px-2.5 py-1 text-[9px] font-bold text-[#87691f]"}>
                {review.order_item_id ? "Verified purchase" : "Community review"}
              </span>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#657366]">{review.review_text}</p>
              {review.image_urls?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {review.image_urls.map((url, index) => (
                    <a key={index} href={url} target="_blank" rel="noreferrer">
                      <img src={url} alt="Customer-submitted review" className="h-24 w-24 rounded-xl object-cover" />
                    </a>
                  ))}
                </div>
              )}
              <p className="mt-3 text-[10px] text-[#929c91]">{new Date(review.created_at).toLocaleDateString("en-NG")}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-[#f6f8f4] p-4 text-sm text-[#788577]">
          No published reviews yet. You can be the first to share your experience.
        </p>
      )}

      <div className="mt-6 border-t border-[#edf0e9] pt-5">
        <h3 className="font-bold text-[#304936]">Share your experience</h3>
        <p className="mt-2 text-xs leading-5 text-[#788577]">
          No account or website purchase is required. Please share an honest review; submissions are checked before they appear publicly.
        </p>
        <form onSubmit={submit} className="relative mt-4 grid gap-3">
          <label className="block text-xs font-bold text-[#405443]">
            Your name
            <input required minLength={2} maxLength={60} value={name} onChange={event => setName(event.target.value)}
              placeholder="How should we identify you?"
              className="mt-1 w-full rounded-xl border border-[#dfe6dc] bg-white p-3 text-sm font-normal outline-none focus:border-[#4c805b]" />
          </label>
          <label className="block text-xs font-bold text-[#405443]">
            Your rating
            <select value={rating} onChange={event => setRating(Number(event.target.value))}
              className="mt-1 w-full rounded-xl border border-[#dfe6dc] bg-white p-3 text-sm font-normal outline-none focus:border-[#4c805b]">
              {[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} star{value === 1 ? "" : "s"}</option>)}
            </select>
          </label>
          <label className="block text-xs font-bold text-[#405443]">
            Your review
            <textarea required minLength={10} maxLength={2000} rows={4} value={body} onChange={event => setBody(event.target.value)}
              placeholder="Tell us honestly about your experience…"
              className="mt-1 w-full rounded-xl border border-[#dfe6dc] bg-white p-3 text-sm font-normal leading-6 outline-none focus:border-[#4c805b]" />
          </label>
          <label aria-hidden="true" className="pointer-events-none absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
            Leave this field empty
            <input name="company_website" tabIndex={-1} autoComplete="off" />
          </label>
          <button disabled={busy} className="rounded-xl bg-[#245b42] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
            {busy ? "Submitting…" : "Submit review"}
          </button>
          {message && <p role="status" aria-live="polite" className="text-xs leading-5 text-[#58705b]">{message}</p>}
        </form>
      </div>
    </section>
  );
}
