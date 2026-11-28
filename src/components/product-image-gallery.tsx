"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";

export type ProductGalleryImage = {
  id: string;
  url: string;
  alt_text: string;
};

export function ProductImageGallery({
  images,
  productName,
}: {
  images: ProductGalleryImage[];
  productName: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = images[activeIndex] ?? images[0] ?? null;
  const hasMultiple = images.length > 1;

  const move = (direction: -1 | 1) => {
    if (!hasMultiple) return;
    setActiveIndex(index => (index + direction + images.length) % images.length);
  };

  return (
    <div className="ec-product-gallery-view">
      <div className="ec-product-image-stage relative flex aspect-[1.08/1] min-h-[340px] items-center justify-center overflow-hidden rounded-[1.35rem] p-3 sm:min-h-[520px] sm:p-5 xl:min-h-[680px] xl:p-7">
        <div className="ec-product-image-orb" aria-hidden="true"/>
        {current ? (
          <img
            key={current.id}
            src={current.url}
            alt={current.alt_text || productName}
            className="relative z-10 max-h-[640px] w-full max-w-full object-contain drop-shadow-[0_24px_24px_rgba(34,36,22,.18)]"
          />
        ) : (
          <div className="relative z-10 max-w-sm text-center">
            <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white text-[#087f5b] shadow-lg"><ImageIcon size={34}/></span>
            <p className="mt-5 text-[10px] font-black uppercase tracking-[.22em] text-[#9a792e]">eCuisinefoods product</p>
            <p className="mt-2 text-2xl font-black text-[#315b43]">{productName}</p>
            <p className="mt-2 text-xs font-semibold text-[#8a9689]">Product photography coming soon</p>
          </div>
        )}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous product image"
              className="ec-gallery-arrow absolute left-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/80 bg-white/90 text-[#245b42] shadow-lg backdrop-blur transition hover:bg-white sm:left-5"
            >
              <ChevronLeft size={20}/>
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next product image"
              className="ec-gallery-arrow absolute right-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/80 bg-white/90 text-[#245b42] shadow-lg backdrop-blur transition hover:bg-white sm:right-5"
            >
              <ChevronRight size={20}/>
            </button>
          </>
        )}
      </div>

      {hasMultiple && (
        <div className="ec-product-gallery-thumbnails mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Choose product image">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Show product image ${index + 1}`}
              aria-pressed={index === activeIndex}
              className={`ec-product-gallery-thumbnail relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border bg-white p-1 transition sm:h-[86px] sm:w-[86px] ${index === activeIndex ? "is-active" : ""}`}
            >
              <img src={image.url} alt="" className="h-full w-full rounded-lg object-contain"/>
            </button>
          ))}
        </div>
      )}
      {hasMultiple && (
        <p className="mt-2 text-right text-[10px] font-semibold tabular-nums text-[#879286]" aria-live="polite">
          Image {activeIndex + 1} of {images.length}
        </p>
      )}
    </div>
  );
}
