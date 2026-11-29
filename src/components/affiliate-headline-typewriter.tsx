"use client";

import { useEffect, useState } from "react";

const headlineMessages = [
  "Grow through trusted relationships. Build sales together.",
  "Share eCuisine Foods. Grow through trusted relationships.",
  "One community.",
  "Turn connections into opportunities.",
  "Share our products. Build your own success.",
  "More connections. More possibilities. Shared growth.",
  "Recommend with confidence. Grow with purpose.",
  "Your network. Your opportunity. Our shared journey.",
];

export function AffiliateHeadlineTypewriter() {
  const [text, setText] = useState("");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText("Grow through trusted relationships. Build sales together.");
      return;
    }

    let messageIndex = 0;
    let characterIndex = 0;
    let deleting = false;
    let timer: number | undefined;

    const typingDelay = (character: string, nextCharacter: string) => {
      if (/[.!?]/.test(character)) return 620;
      if (/[,;:]/.test(character)) return 380;
      if (character === " " && nextCharacter) return 145;
      return 78 + Math.floor(Math.random() * 48);
    };

    const animate = () => {
      const message = headlineMessages[messageIndex];

      if (!deleting) {
        characterIndex = Math.min(characterIndex + 1, message.length);
        setText(message.slice(0, characterIndex));
        if (characterIndex === message.length) {
          deleting = true;
          timer = window.setTimeout(animate, 2600);
        } else {
          const typedCharacter = message[characterIndex - 1];
          const nextCharacter = message[characterIndex];
          timer = window.setTimeout(animate, typingDelay(typedCharacter, nextCharacter));
        }
      } else {
        characterIndex = Math.max(characterIndex - 1, 0);
        setText(message.slice(0, characterIndex));
        if (characterIndex === 0) {
          deleting = false;
          messageIndex = (messageIndex + 1) % headlineMessages.length;
          timer = window.setTimeout(animate, 650);
        } else {
          const removedCharacter = message[characterIndex];
          timer = window.setTimeout(animate, /[.!?,;:]/.test(removedCharacter) ? 75 : 42);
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
