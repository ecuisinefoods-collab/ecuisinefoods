"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function PageProgressIndicator() {
  return (
    <>
      <div className="ec-page-progress" role="status" aria-label="Loading page">
        <span className="ec-page-progress__indicator" />
      </div>
      <div className="ec-page-loading-toast" role="status" aria-live="polite">
        <span className="ec-page-loading-toast__spinner" aria-hidden="true" />
        <span>Preparing your page…</span>
      </div>
    </>
  );
}

export function BrandLoadingFallback() {
  return <PageProgressIndicator />;
}

export function BrandLoadingScreen() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = pathname + "?" + searchParams.toString();
  const currentRoute = useRef(routeKey);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (currentRoute.current === routeKey) return;
    currentRoute.current = routeKey;

    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (safetyTimer.current) clearTimeout(safetyTimer.current);
    hideTimer.current = setTimeout(() => {
      setVisible(false);
      hideTimer.current = null;
    }, 220);
  }, [routeKey]);

  useEffect(() => {
    const startNavigation = () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
      setVisible(true);
      safetyTimer.current = setTimeout(() => {
        setVisible(false);
        safetyTimer.current = null;
      }, 20000);
    };

    const handleClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (destination.pathname === window.location.pathname && destination.search === window.location.search) return;
      startNavigation();
    };

    const handleSearchSubmit = (event: SubmitEvent) => {
      const form = event.target;
      if (form instanceof HTMLFormElement && form.getAttribute("role") === "search") startNavigation();
    };

    document.addEventListener("click", handleClick, true);
    document.addEventListener("submit", handleSearchSubmit);
    window.addEventListener("popstate", startNavigation);

    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("submit", handleSearchSubmit);
      window.removeEventListener("popstate", startNavigation);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
    };
  }, []);

  return visible ? <PageProgressIndicator /> : null;
}
