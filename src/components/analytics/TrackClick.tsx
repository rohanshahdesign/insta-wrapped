"use client";

import type { ReactNode } from "react";
import { track } from "@/lib/analytics";

/** Tracks clicks on whatever it wraps, for use inside server components. */
export function TrackClick({ event, props, children }: { event: string; props?: Record<string, string>; children: ReactNode }) {
  return (
    <span style={{ display: "contents" }} onClickCapture={() => track(event, props)}>
      {children}
    </span>
  );
}
