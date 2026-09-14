"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { progress } from "./progress";

function isInternalNavigation(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return false;
  }

  const target = event.target;
  if (!(target instanceof Element)) return false;

  const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
  if (
    !anchor ||
    anchor.target === "_blank" ||
    anchor.hasAttribute("download")
  ) {
    return false;
  }

  const destination = new URL(anchor.href, window.location.href);
  if (destination.origin !== window.location.origin) return false;

  return (
    destination.pathname !== window.location.pathname ||
    destination.search !== window.location.search
  );
}

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hasMounted = useRef(false);
  const locationKey = `${pathname}?${searchParams}`;

  useEffect(() => {
    if (hasMounted.current) progress.finishNavigation();
    hasMounted.current = true;
  }, [locationKey]);

  useEffect(() => {
    const handleNavigation = (event: MouseEvent) => {
      if (isInternalNavigation(event)) progress.startNavigation();
    };

    document.addEventListener("click", handleNavigation, true);
    return () => document.removeEventListener("click", handleNavigation, true);
  }, []);

  return null;
}
