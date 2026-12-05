import { describe, expect, it } from "vitest";
import { detectSessions, isDoomscroll } from "@/lib/analysis/sessions";

const min = 60_000;

describe("session detection", () => {
  it("splits on gaps larger than the threshold", () => {
    const t0 = Date.UTC(2026, 0, 1);
    const ts = [0, 1, 2, 3, 20, 21, 60].map((m) => t0 + m * min);
    const s = detectSessions(ts, 5);
    expect(s.map((x) => x.eventCount)).toEqual([4, 2, 1]);
    expect(s[0].spanSeconds).toBe(180);
    expect(s[0].gapThresholdSeconds).toBe(300);
  });

  it("flags doomscrolls by count or by span", () => {
    const base = { id: "s", start: 0, end: 0, gapThresholdSeconds: 300, ruleVersion: "x" };
    expect(isDoomscroll({ ...base, eventCount: 10, spanSeconds: 60 })).toBe(true);
    expect(isDoomscroll({ ...base, eventCount: 6, spanSeconds: 25 * 60 })).toBe(true);
    expect(isDoomscroll({ ...base, eventCount: 3, spanSeconds: 25 * 60 })).toBe(false);
  });
});
