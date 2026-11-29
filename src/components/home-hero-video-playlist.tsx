"use client";

import { useEffect, useState } from "react";

export function HomeHeroVideoPlaylist({ videos, poster }: { videos: string[]; poster?: string }) {
  const playlist = videos.filter(Boolean);
  const [activeIndex, setActiveIndex] = useState(0);
  const playlistKey = playlist.join("|");

  useEffect(() => {
    setActiveIndex(0);
  }, [playlistKey]);

  if (!playlist.length) return null;
  const source = playlist[activeIndex % playlist.length];

  const advance = () => {
    if (playlist.length > 1) setActiveIndex(index => (index + 1) % playlist.length);
  };

  return (
    <video
      key={source}
      className="ec-hero-video absolute inset-0 h-full w-full object-cover"
      src={source}
      poster={poster}
      autoPlay
      muted
      playsInline
      preload="auto"
      loop={playlist.length === 1}
      onEnded={advance}
      onError={advance}
      aria-hidden="true"
    />
  );
}
