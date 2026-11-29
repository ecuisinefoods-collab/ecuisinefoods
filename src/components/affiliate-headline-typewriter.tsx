"use client";

import { useEffect, useState } from "react";

const headlineMessages = [
  "One membership. Two ways to grow.",
  "Grow through trusted relationships. Build sales together.",
];

export function AffiliateHeadlineTypewriter() {
  const [text, setText] = useState("");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(headlineMessages[0]);
      return;
    }

    let messageIndex = 0;
    let characterIndex = 0;
    let deleting = false;
    let timer: number | undefined;

    const animate = () => {
      const message = headlineMessages[messageIndex];

      if (!deleting) {
        characterIndex = Math.min(characterIndex + 1, message.length);
        setText(message.slice(0, characterIndex));
        if (characterIndex === message.length) {
          deleting = true;
          timer = window.setTimeout(animate, 1750);
        } else {
          timer = window.setTimeout(animate, 58);
        }
      } else {
        characterIndex = Math.max(characterIndex - 1, 0);
        setText(message.slice(0, characterIndex));
        if (characterIndex === 0) {
          deleting = false;
          messageIndex = (messageIndex + 1) % headlineMessages.length;
          timer = window.setTimeout(animate, 420);
        } else {
          timer = window.setTimeout(animate, 27);
        }
      }
    };

    timer = window.setTimeout(animate, 380);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  return (
    <span className="affiliate-headline-typewriter" aria-live="polite" aria-atomic="true">
      {text}
      <span className="affiliate-headline-typewriter__caret" aria-hidden="true" />
    </span>
  );
}
