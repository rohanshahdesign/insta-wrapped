import { useSyncExternalStore } from "react";

/**
 * Which list the inner circle card shows. Shared between the story viewer
 * and the image exporter, so a shared image matches the tab on screen.
 */
export type CircleTab = "public" | "private";

let tab: CircleTab = "public";
const listeners = new Set<() => void>();

export function setCircleTab(next: CircleTab) {
  if (next === tab) return;
  tab = next;
  listeners.forEach((l) => l());
}

export function useCircleTab(): CircleTab {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => tab,
    () => "public",
  );
}
