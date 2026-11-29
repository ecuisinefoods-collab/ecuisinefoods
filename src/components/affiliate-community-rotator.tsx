"use client";

import { useEffect, useState } from "react";

const messages = [
  "One community.",
  "Turn connections into opportunities.",
  "Share our products. Build your own success.",
  "More connections. More possibilities. Shared growth.",
  "Recommend with confidence. Grow with purpose.",
  "Your network. Your opportunity. Our shared journey.",
];

export function AffiliateCommunityRotator() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % messages.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="affiliate-community-rotator mt-7 flex min-h-10 items-center justify-center px-3 text-center" aria-live="polite" aria-atomic="true">
      <p key={active} className="affiliate-community-rotator__message text-sm font-semibold tracking-[.015em] text-[#ead7a7] sm:text-base">
        {messages[active]}
      </p>
    </div>
  );
}
