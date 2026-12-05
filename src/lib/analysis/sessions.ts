/**
 * Session detection (PRD §7.3). A session is a derived grouping of
 * timestamped watch events — not a native Instagram session — and its span
 * is the time between first and last recorded event, never "watch time".
 */
import type { DetectedSession } from "../types";
import { DOOMSCROLL_RULE, SESSION_RULE_VERSION } from "../config/rules";

export function detectSessions(timestamps: number[], gapMinutes: number): DetectedSession[] {
  const ts = [...timestamps].sort((a, b) => a - b);
  const gapMs = gapMinutes * 60_000;
  const sessions: DetectedSession[] = [];
  let start = -1;
  for (let i = 0; i < ts.length; i++) {
    if (start < 0) start = i;
    const next = ts[i + 1];
    if (next === undefined || next - ts[i] > gapMs) {
      const s = ts[start];
      const e = ts[i];
      sessions.push({
        id: `s${sessions.length + 1}`,
        start: s,
        end: e,
        eventCount: i - start + 1,
        spanSeconds: Math.round((e - s) / 1000),
        gapThresholdSeconds: gapMinutes * 60,
        ruleVersion: SESSION_RULE_VERSION,
      });
      start = -1;
    }
  }
  return sessions;
}

export function isDoomscroll(s: DetectedSession): boolean {
  return (
    s.eventCount >= DOOMSCROLL_RULE.minEvents ||
    (s.spanSeconds >= DOOMSCROLL_RULE.minSpanMinutes * 60 &&
      s.eventCount >= DOOMSCROLL_RULE.minEventsForSpanRule)
  );
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}
