"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Leaf,
  ShoppingBasket,
  Sparkles,
  Wheat,
  type LucideIcon
} from "lucide-react";

type Announcement = {
  text: string;
  Icon: LucideIcon;
};

export function AnnouncementBar({ announcement }: { announcement: string }) {
  const messages: Announcement[] = [
    { text: announcement.trim() || "Good food. Better living.", Icon: Sparkles },
    { text: "Thoughtful food choices for everyday living.", Icon: Leaf },
    { text: "Explore the eCuisinefoods collection.", Icon: ShoppingBasket },
    { text: "Discover the story behind eCuisinefoods.", Icon: BookOpen },
    { text: "Quality. Nutrition. Trust.", Icon: Wheat }
  ].filter((item, index, all) =>
    all.findIndex(candidate => candidate.text.toLowerCase() === item.text.toLowerCase()) === index
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const messageCount = messages.length;

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches || messageCount < 2) return;

    const interval = window.setInterval(() => {
      setActiveIndex(current => (current + 1) % messageCount);
    }, 4600);

    return () => window.clearInterval(interval);
  }, [messageCount]);

  const activeMessage = messages[activeIndex] ?? messages[0];
  const Icon = activeMessage.Icon;

  return (
    <div className="ec-announcement" role="region" aria-label="eCuisinefoods announcements">
      <span className="ec-announcement-icon" aria-hidden="true">
        <Icon size={15} strokeWidth={1.9} />
      </span>
      <span key={activeMessage.text} className="ec-announcement-message" aria-live="off">
        {activeMessage.text}
      </span>
    </div>
  );
}
