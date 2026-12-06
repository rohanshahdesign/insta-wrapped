"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/**
 * Fires `event` once per element matching `selector` when it reaches the
 * middle of the screen (works for both short and very tall elements). Props come from the element's data-track-* attributes.
 */
export function TrackSeen({ selector, event }: { selector: string; event: string }) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (!els.length || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          const props: Record<string, string | number> = {};
          for (const [k, v] of Object.entries(el.dataset)) {
            if (k.startsWith("track") && v !== undefined) {
              const key = k.slice(5).replace(/^./, (c) => c.toLowerCase()).replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
              props[key] = /^\d+$/.test(v) ? Number(v) : v;
            }
          }
          track(event, props);
          io.unobserve(el);
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [selector, event]);
  return null;
}
