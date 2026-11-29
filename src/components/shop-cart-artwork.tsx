"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export function ShopCartArtwork({
  images,
  className,
  sizes,
  priority = false,
}: {
  images: string[];
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const gallery = images.filter(Boolean);
  const [activeIndex, setActiveIndex] = useState(0);
  const galleryKey = gallery.join("|");
  const galleryLength = gallery.length;

  useEffect(() => {
    setActiveIndex(0);
  }, [galleryKey]);

  useEffect(() => {
    if (galleryLength < 2) return;
    const interval = window.setInterval(() => {
      setActiveIndex(index => (index + 1) % galleryLength);
    }, 5500);
    return () => window.clearInterval(interval);
  }, [galleryLength]);

  if (!gallery.length) return null;
  const image = gallery[activeIndex % gallery.length];

  return (
    <Image
      key={image}
      className={className}
      src={image}
      alt="eCuisinefoods shopping cart artwork"
      width={320}
      height={292}
      sizes={sizes || "(max-width: 767px) 42vw, 370px"}
      priority={priority}
      unoptimized
    />
  );
}
