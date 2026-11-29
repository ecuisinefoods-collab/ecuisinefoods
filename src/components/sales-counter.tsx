"use client";

import { useEffect, useState } from "react";

export function SalesCounter({ total, historicalBaseline = 1500 }: { total: number; historicalBaseline?: number }) {
  const [count, setCount] = useState(0);
  const websiteSales = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const baseline = Math.max(0, Math.floor(Number.isFinite(historicalBaseline) ? historicalBaseline : 1500));
  // Keep the public milestone calm: advance only after each complete block of 500 sales.
  const allTimeSales = baseline + Math.floor(websiteSales / 500) * 500;
  const display = new Intl.NumberFormat("en-NG").format(count);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(allTimeSales);
      return;
    }

    let frame = 0;
    let start = 0;
    const duration = 3200;
    const animate = (now: number) => {
      if (!start) start = now;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      setCount(Math.round(allTimeSales * eased));
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };

    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [allTimeSales]);

  return (
    <section className="ec-journey-quiet" aria-label="eCuisinefoods products sold milestone">
      <div className="ec-journey-quiet__stats" role="group" aria-label="Products sold">
        <div className="ec-journey-quiet__stat" aria-label={`${display} plus products sold`}>
          <span className="ec-journey-quiet__number">{display}<span className="ec-journey-quiet__plus">+</span></span>
          <span className="ec-journey-quiet__sold-label">PRODUCTS SOLD</span>
        </div>
      </div>
    </section>
  );
}
