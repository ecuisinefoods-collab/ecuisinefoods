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
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % messages.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="affiliate-community-rotator flex flex-col items-center justify-center text-center" aria-live="polite" aria-atomic="true">
      <p key={active} className="affiliate-community-rotator__message">
        {messages[active]}
      </p>
      <div className="affiliate-community-rotator__indicators mt-2 flex items-center justify-center gap-1.5" aria-hidden="true">
        {messages.map((message, index) => (
          <span key={message} className={index === active ? "affiliate-community-rotator__indicator is-active" : "affiliate-community-rotator__indicator"} />
        ))}
      </div>
    </div>
  );
}
