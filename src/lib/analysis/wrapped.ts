/**
 * Pipeline steps 8 to 10 (PRD §11): date-range filtering, metric calculation and
 * session detection. Produces everything the story cards render, plus a
 * provenance record (MetricResult) for every number shown.
 */
import type {
  ActivityEvent,
  AnalysisSettings,
  CategoryKey,
  DetectedSession,
  MetricResult,
  ParsedExport,
} from "../types";
import {
  CARD_THRESHOLDS,
  DOOMSCROLL_RULE,
  INTERACTION_WEIGHTS,
  WATCH_TIME_RULE,
  APP_TIME_RULE,
  PARSER_VERSION,
  SESSION_RULE_VERSION,
} from "../config/rules";
import {
  MONTHS_LONG,
  MONTHS_SHORT,
  WEEKDAYS_LONG,
  addDays,
  daysBetween,
  formatDayKey,
  formatDuration,
  formatHour,
  makeLocalizer,
  type LocalParts,
} from "./time";
import { detectSessions, isDoomscroll, median } from "./sessions";
import { pickArchetype, type Archetype } from "./personality";

/** How many people the inner circle card lists, in each of its tabs. */
export const INNER_CIRCLE_SIZE = 10;

/** Interaction categories: things the user actively did to content. */
export const INTERACTION_CATEGORIES: CategoryKey[] = [
  "likes_posts",
  "likes_comments",
  "comments",
  "saved",
  "story_interactions",
];

export interface Bucket {
  key: string;
  label: string;
  count: number;
}

/** Interactions in one timeline bucket, split by kind. */
export interface BucketParts {
  likes: number;
  commentLikes: number;
  comments: number;
  saves: number;
  story: number;
}

/** An interaction category whose records only start partway through the period. */
export interface PartialCoverage {
  category: CategoryKey;
  label: string;
  sinceKey: string;
  share: number;
}

export interface CreatorRank {
  username: string;
  score: number;
  likes: number;
  comments: number;
  saves: number;
  story: number;
}

/** A person you chat with 1:1 (opt-in, counts only, never the words). */
export interface ChatPerson {
  name: string;
  messages: number;
  /** null when we couldn't tell which side is you. */
  sent: number | null;
  received: number | null;
  /** Days with at least one message. */
  days: number;
  /** Posts and Reels shared in the chat, both ways. */
  shares: number;
}

export interface Moment {
  ts: number;
  dayKey: string;
  label: string; // "March 3, 2026 · 9:41 PM"
  eventType: ActivityEvent["eventType"];
  username: string | null;
}

export interface ReelsReport {
  events: number;
  coverageStart: string;
  coverageEnd: string;
  coverageDays: number;
  activeDays: number;
  isRecentOnly: boolean;
  byHour: number[];
  byWeekday: number[];
  /** Records per calendar month of the watch window. */
  byMonth: Bucket[];
  /** Records per day of the watch window (only when it is ≤ 62 days). */
  byDay: Bucket[] | null;
  /** Sum of session spans plus a short tail per session, an estimate, not screen time. */
  estimatedSeconds: number;
  /** Minutes a year at the watch window's daily pace. Only when the window is recent-only. */
  projectedYearMinutes: number | null;
  peakDay: Bucket;
  peakHour: number;
  peakMonth: Bucket | null;
  lateNightEvents: number;
  lateNightShare: number;
  topAuthors: { username: string; count: number }[];
  authorsIdentified: number;
  sessions: {
    count: number;
    medianEvents: number;
    longestBySpan: DetectedSession & { label: string };
    longestByEvents: DetectedSession & { label: string };
    afterMidnight: number;
    doomscrolls: number;
    gapMinutes: number;
  } | null;
}

export interface AppTime {
  /** Estimated seconds across the period. A floor: silent scrolling leaves no record. */
  seconds: number;
  sessions: number;
  activeDays: number;
  longest: { spanSeconds: number; label: string };
  /** Estimated minutes per calendar month of the period. */
  byMonth: Bucket[];
  /** When view and watch history starts (richer data), if it starts after the period does. */
  richFrom: string | null;
  /** Minutes per day inside and before the rich window. */
  richPerDay: number | null;
  sparsePerDay: number | null;
}

export interface WrappedData {
  settings: AnalysisSettings;
  periodLabel: string;
  periodTitle: string;
  startKey: string;
  endKey: string;
  daysInPeriod: number;
  available: Record<CategoryKey, boolean>;
  counts: Record<
    | "likes"
    | "commentLikes"
    | "comments"
    | "saves"
    | "storyInteractions"
    | "newFollows"
    | "searches"
    | "watchEvents"
    | "postsViewed"
    | "postsShared"
    | "reelsShared"
    | "storiesShared",
    number | null
  >;
  totalInteractions: number;
  timeline: { unit: "month" | "year"; buckets: (Bucket & { parts: BucketParts })[] };
  /** Categories that only cover part of the period (they skew the timeline). */
  partialCoverage: PartialCoverage[];
  /** Whether chats were counted (opt-in). */
  dmsCounted: boolean;
  /** The export has an inbox at all (so a Private tab makes sense). */
  messagesPresent: boolean;
  /** 1:1 chats in the period, when counted. */
  chats: {
    people: ChatPerson[];
    peopleCount: number;
    totalMessages: number;
    shares: number;
    activeDays: number;
  } | null;
  heatmap: { startKey: string; days: { key: string; count: number }[] } | null;
  weekday: number[]; // Sun..Sat
  hours: number[];
  peaks: { month: Bucket | null; weekday: { index: number; label: string; count: number } | null; hour: number | null; day: Bucket | null };
  weekdayAvg: number;
  weekendAvg: number;
  activeDays: number;
  longestStreak: number;
  lateNightShare: number | null;
  first: Moment | null;
  last: Moment | null;
  topCreators: CreatorRank[];
  distinctAccounts: number;
  saved: {
    count: number;
    topCreators: { username: string; count: number }[];
    identifiedShare: number;
    oldestEver: Moment | null;
    busiestMonth: Bucket | null;
  } | null;
  follows: { count: number; firstInPeriod: Moment | null } | null;
  reels: ReelsReport | null;
  appTime: AppTime | null;
  personality: { primary: Archetype; all: Archetype[]; ruleVersion: string };
  metrics: MetricResult[];
  parserVersion: string;
}

export interface PeriodBounds {
  startKey: string;
  endKey: string;
  label: string;
  title: string;
}

export function resolvePeriod(parsed: ParsedExport, settings: AnalysisSettings): PeriodBounds {
  const local = makeLocalizer(settings.timeZone);
  const p = settings.period;
  if (p.kind === "year") {
    return {
      startKey: `${p.year}-01-01`,
      endKey: `${p.year}-12-31`,
      label: String(p.year),
      title: `Your ${p.year} on Instagram`,
    };
  }
  if (p.kind === "custom") {
    return {
      startKey: p.start,
      endKey: p.end,
      label: `${formatDayKey(p.start, { year: true })} to ${formatDayKey(p.end, { year: true })}`,
      title: "Your Instagram, developed",
    };
  }
  const first = parsed.firstTimestamp ? local(parsed.firstTimestamp).dayKey : "2010-10-06";
  const last = parsed.lastTimestamp ? local(parsed.lastTimestamp).dayKey : first;
  return {
    startKey: first,
    endKey: last,
    label: `${first.slice(0, 4)} to ${last.slice(0, 4)}`,
    title: "Your whole Instagram story",
  };
}

/** Years that contain at least one interaction, most recent first. */
export function availableYears(parsed: ParsedExport, timeZone: string): { year: number; events: number }[] {
  const local = makeLocalizer(timeZone);
  const counts = new Map<number, number>();
  for (const e of parsed.events) {
    if (!INTERACTION_CATEGORIES.includes(e.category) && e.category !== "watch_videos") continue;
    const y = local(e.timestampUtc).year;
    counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  return [...counts.entries()].map(([year, events]) => ({ year, events })).sort((a, b) => b.year - a.year);
}

function topEntries(map: Map<string, number>, n: number) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([username, count]) => ({ username, count }));
}

function argmax(arr: number[]): number {
  let best = -1;
  let bestV = -Infinity;
  arr.forEach((v, i) => {
    if (v > bestV) {
      bestV = v;
      best = i;
    }
  });
  return bestV > 0 ? best : -1;
}

function momentLabel(p: LocalParts) {
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${MONTHS_LONG[p.month]} ${p.day}, ${p.year} · ${h12}:${String(p.minute).padStart(2, "0")} ${p.hour < 12 ? "AM" : "PM"}`;
}

export function buildWrapped(parsed: ParsedExport, settings: AnalysisSettings): WrappedData {
  const local = makeLocalizer(settings.timeZone);
  const period = resolvePeriod(parsed, settings);
  const { startKey, endKey } = period;
  const daysInPeriod = daysBetween(startKey, endKey) + 1;
  const inLate = (h: number) =>
    settings.lateNightStartHour <= settings.lateNightEndHour
      ? h >= settings.lateNightStartHour && h < settings.lateNightEndHour
      : h >= settings.lateNightStartHour || h < settings.lateNightEndHour;
  const lateLabel = `${formatHour(settings.lateNightStartHour)} and ${formatHour(settings.lateNightEndHour)}`;

  const available = Object.fromEntries(parsed.coverage.map((c) => [c.key, c.found])) as Record<
    CategoryKey,
    boolean
  >;

  // Filter + localize once.
  const rows: { e: ActivityEvent; p: LocalParts }[] = [];
  for (const e of parsed.events) {
    const p = local(e.timestampUtc);
    if (p.dayKey >= startKey && p.dayKey <= endKey) rows.push({ e, p });
  }

  const countCat = (k: CategoryKey) => (available[k] ? rows.filter((r) => r.e.category === k).length : null);
  const counts: WrappedData["counts"] = {
    likes: countCat("likes_posts"),
    commentLikes: countCat("likes_comments"),
    comments: countCat("comments"),
    saves: countCat("saved"),
    storyInteractions: countCat("story_interactions"),
    newFollows: countCat("following"),
    searches: countCat("searches"),
    watchEvents: countCat("watch_videos"),
    postsViewed: countCat("posts_viewed"),
    postsShared: countCat("own_posts"),
    reelsShared: countCat("own_reels"),
    storiesShared: countCat("own_stories"),
  };

  const interactions = rows.filter((r) => INTERACTION_CATEGORIES.includes(r.e.category));
  const totalInteractions = interactions.length;

  // ── Rhythm ──
  const weekday = new Array(7).fill(0);
  const hours = new Array(24).fill(0);
  const byDay = new Map<string, number>();
  const byMonth = new Map<string, number>();
  const partsByMonth = new Map<string, BucketParts>();
  const emptyParts = (): BucketParts => ({ likes: 0, commentLikes: 0, comments: 0, saves: 0, story: 0 });
  const PART_OF: Partial<Record<CategoryKey, keyof BucketParts>> = {
    likes_posts: "likes",
    likes_comments: "commentLikes",
    comments: "comments",
    saved: "saves",
    story_interactions: "story",
  };
  let late = 0;
  for (const { e, p } of interactions) {
    weekday[p.weekday]++;
    hours[p.hour]++;
    byDay.set(p.dayKey, (byDay.get(p.dayKey) ?? 0) + 1);
    byMonth.set(p.monthKey, (byMonth.get(p.monthKey) ?? 0) + 1);
    const parts = partsByMonth.get(p.monthKey) ?? emptyParts();
    parts[PART_OF[e.category]!]++;
    partsByMonth.set(p.monthKey, parts);
    if (inLate(p.hour)) late++;
  }

  // Categories whose history starts well after the period does (Instagram
  // often exports only recent story interactions), they inflate late months.
  const partialCoverage: PartialCoverage[] = [];
  for (const cat of INTERACTION_CATEGORIES) {
    const catRows = interactions.filter((r) => r.e.category === cat);
    if (!catRows.length) continue;
    const since = catRows[0].p.dayKey;
    const cov = parsed.coverage.find((c) => c.key === cat);
    const coverageStart = cov?.firstTimestamp ? local(cov.firstTimestamp).dayKey : since;
    const lateStart = daysBetween(startKey, coverageStart) > 45 && coverageStart <= endKey;
    const share = catRows.length / Math.max(1, interactions.length);
    if (lateStart && share >= 0.1) partialCoverage.push({ category: cat, label: cov?.label ?? cat, sinceKey: coverageStart, share });
  }

  // Timeline buckets
  const months: string[] = [];
  {
    let y = Number(startKey.slice(0, 4));
    let m = Number(startKey.slice(5, 7)) - 1;
    const endY = Number(endKey.slice(0, 4));
    const endM = Number(endKey.slice(5, 7)) - 1;
    while (y < endY || (y === endY && m <= endM)) {
      months.push(`${y}-${String(m + 1).padStart(2, "0")}`);
      m++;
      if (m === 12) {
        m = 0;
        y++;
      }
    }
  }
  let timeline: WrappedData["timeline"];
  if (months.length <= 24) {
    timeline = {
      unit: "month",
      buckets: months.map((k) => ({
        key: k,
        label: MONTHS_SHORT[Number(k.slice(5, 7)) - 1],
        count: byMonth.get(k) ?? 0,
        parts: partsByMonth.get(k) ?? emptyParts(),
      })),
    };
  } else {
    const byYear = new Map<string, { count: number; parts: BucketParts }>();
    for (const k of months) {
      const y = byYear.get(k.slice(0, 4)) ?? { count: 0, parts: emptyParts() };
      y.count += byMonth.get(k) ?? 0;
      const mp = partsByMonth.get(k);
      if (mp) for (const key of Object.keys(mp) as (keyof BucketParts)[]) y.parts[key] += mp[key];
      byYear.set(k.slice(0, 4), y);
    }
    timeline = {
      unit: "year",
      buckets: [...byYear.entries()].map(([k, v]) => ({ key: k, label: `’${k.slice(2)}`, count: v.count, parts: v.parts })),
    };
  }

  const heatmap =
    daysInPeriod <= 371
      ? {
          startKey,
          days: Array.from({ length: daysInPeriod }, (_, i) => {
            const key = addDays(startKey, i);
            return { key, count: byDay.get(key) ?? 0 };
          }),
        }
      : null;

  const monthIdx = argmax(months.map((k) => byMonth.get(k) ?? 0));
  const peakMonth =
    monthIdx >= 0
      ? {
          key: months[monthIdx],
          label: `${MONTHS_LONG[Number(months[monthIdx].slice(5, 7)) - 1]}${months.length > 12 ? ` ${months[monthIdx].slice(0, 4)}` : ""}`,
          count: byMonth.get(months[monthIdx])!,
        }
      : null;
  const wdIdx = argmax(weekday);
  const hourIdx = argmax(hours);
  let peakDay: Bucket | null = null;
  for (const [k, c] of byDay) {
    if (!peakDay || c > peakDay.count) peakDay = { key: k, label: formatDayKey(k), count: c };
  }

  // weekday vs weekend averages per calendar day in period
  let wdDays = 0;
  let weDays = 0;
  let wdCount = 0;
  let weCount = 0;
  for (let i = 0; i < Math.min(daysInPeriod, 6000); i++) {
    const key = addDays(startKey, i);
    const dow = new Date(key + "T00:00:00Z").getUTCDay();
    const c = byDay.get(key) ?? 0;
    if (dow === 0 || dow === 6) {
      weDays++;
      weCount += c;
    } else {
      wdDays++;
      wdCount += c;
    }
  }

  // Longest streak of consecutive active days
  let longestStreak = 0;
  {
    const keys = [...byDay.keys()].sort();
    let run = 0;
    let prev: string | null = null;
    for (const k of keys) {
      run = prev && addDays(prev, 1) === k ? run + 1 : 1;
      longestStreak = Math.max(longestStreak, run);
      prev = k;
    }
  }

  const toMoment = (r: { e: ActivityEvent; p: LocalParts }): Moment => ({
    ts: r.e.timestampUtc,
    dayKey: r.p.dayKey,
    label: momentLabel(r.p),
    eventType: r.e.eventType,
    username: r.e.targetUsername,
  });

  // ── Creators ──
  const me = settings.ownUsername?.toLowerCase() || null;
  const isMe = (u: string | null) => !!me && u === me;
  const creators = new Map<string, CreatorRank>();
  const distinct = new Set<string>();
  for (const { e } of interactions) {
    if (!e.targetUsername || isMe(e.targetUsername)) continue;
    distinct.add(e.targetUsername);
    if (e.eventType === "comment_like") continue; // target is the comment's author; semantics differ
    const c =
      creators.get(e.targetUsername) ??
      { username: e.targetUsername, score: 0, likes: 0, comments: 0, saves: 0, story: 0 };
    if (e.eventType === "like") {
      c.likes++;
      c.score += INTERACTION_WEIGHTS.like;
    } else if (e.eventType === "comment") {
      c.comments++;
      c.score += INTERACTION_WEIGHTS.comment;
    } else if (e.eventType === "save") {
      c.saves++;
      c.score += INTERACTION_WEIGHTS.save;
    } else if (e.eventType === "story_interaction") {
      c.story++;
      c.score += INTERACTION_WEIGHTS.story_interaction;
    }
    creators.set(e.targetUsername, c);
  }
  const dmsCounted = !!(settings.includeDms && parsed.dms);
  let chats: WrappedData["chats"] = null;
  if (dmsCounted) {
    const byThread = new Map<string, ChatPerson & { dayKeys: Set<string> }>();
    const allDays = new Set<string>();
    let total = 0;
    let shares = 0;
    for (const d of parsed.dms!) {
      const k = local(d.ts).dayKey;
      if (k < startKey || k > endKey) continue;
      const p =
        byThread.get(d.thread) ??
        { name: d.name, messages: 0, sent: 0, received: 0, days: 0, shares: 0, dayKeys: new Set<string>() };
      p.messages++;
      if (d.fromMe === null) p.sent = p.received = null;
      else if (p.sent !== null && p.received !== null) d.fromMe ? p.sent++ : p.received++;
      if (d.share) p.shares++;
      p.dayKeys.add(k);
      allDays.add(k);
      byThread.set(d.thread, p);
      total++;
      if (d.share) shares++;
    }
    const people = [...byThread.values()]
      .map(({ dayKeys, ...p }) => ({ ...p, days: dayKeys.size }))
      .sort((a, b) => b.messages - a.messages || a.name.localeCompare(b.name));
    chats = {
      people: people.slice(0, INNER_CIRCLE_SIZE),
      peopleCount: people.length,
      totalMessages: total,
      shares,
      activeDays: allDays.size,
    };
  }
  const ranked = [...creators.values()]
    .filter((c) => c.score >= 2)
    .sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
  const topCreators = ranked.length >= CARD_THRESHOLDS.minAccountsForRanking ? ranked.slice(0, INNER_CIRCLE_SIZE) : [];

  // ── Saved ──
  let saved: WrappedData["saved"] = null;
  if (available.saved) {
    const savedRows = rows.filter((r) => r.e.category === "saved");
    const m = new Map<string, number>();
    const bm = new Map<string, number>();
    for (const r of savedRows) {
      if (r.e.targetUsername && !isMe(r.e.targetUsername)) m.set(r.e.targetUsername, (m.get(r.e.targetUsername) ?? 0) + 1);
      bm.set(r.p.monthKey, (bm.get(r.p.monthKey) ?? 0) + 1);
    }
    const oldest = parsed.events.find((e) => e.category === "saved");
    const busiest = [...bm.entries()].sort((a, b) => b[1] - a[1])[0];
    saved = {
      count: savedRows.length,
      topCreators: topEntries(m, 3),
      identifiedShare: savedRows.length ? [...m.values()].reduce((a, b) => a + b, 0) / savedRows.length : 0,
      oldestEver: oldest ? toMoment({ e: oldest, p: local(oldest.timestampUtc) }) : null,
      busiestMonth: busiest
        ? { key: busiest[0], label: MONTHS_LONG[Number(busiest[0].slice(5, 7)) - 1], count: busiest[1] }
        : null,
    };
  }

  // ── Follows ──
  let follows: WrappedData["follows"] = null;
  if (available.following) {
    const f = rows.filter((r) => r.e.category === "following");
    follows = { count: f.length, firstInPeriod: f[0] ? toMoment(f[0]) : null };
  }

  // ── Reels ──
  let reels: ReelsReport | null = null;
  const watchRows = rows.filter((r) => r.e.category === "watch_videos");
  if (watchRows.length) {
    const byHour = new Array(24).fill(0);
    const byWd = new Array(7).fill(0);
    const days = new Map<string, number>();
    const wMonths = new Map<string, number>();
    const authors = new Map<string, number>();
    let wLate = 0;
    for (const { e, p } of watchRows) {
      byHour[p.hour]++;
      byWd[p.weekday]++;
      days.set(p.dayKey, (days.get(p.dayKey) ?? 0) + 1);
      wMonths.set(p.monthKey, (wMonths.get(p.monthKey) ?? 0) + 1);
      if (inLate(p.hour)) wLate++;
      if (e.targetUsername && !isMe(e.targetUsername)) authors.set(e.targetUsername, (authors.get(e.targetUsername) ?? 0) + 1);
    }
    const covStart = watchRows[0].p.dayKey;
    const covEnd = watchRows.at(-1)!.p.dayKey;
    const coverageDays = daysBetween(covStart, covEnd) + 1;
    const pd = [...days.entries()].sort((a, b) => b[1] - a[1])[0];
    const pm = [...wMonths.entries()].sort((a, b) => b[1] - a[1])[0];
    const sessions = detectSessions(
      watchRows.map((r) => r.e.timestampUtc),
      settings.sessionGapMinutes,
    );
    const describe = (s: DetectedSession) => {
      const a = local(s.start);
      return { ...s, label: momentLabel(a) };
    };
    const tails = sessions.map((s) => (s.eventCount > 1 ? Math.min(WATCH_TIME_RULE.maxTailSeconds, s.spanSeconds / (s.eventCount - 1)) : WATCH_TIME_RULE.singleRecordSeconds));
    const estimatedSeconds = Math.round(sessions.reduce((a, s, i) => a + s.spanSeconds + tails[i], 0));
    const wMonthKeys: string[] = [];
    for (let k = covStart.slice(0, 7); k <= covEnd.slice(0, 7); ) {
      wMonthKeys.push(k);
      const [yy, mm] = k.split("-").map(Number);
      k = mm === 12 ? `${yy + 1}-01` : `${yy}-${String(mm + 1).padStart(2, "0")}`;
    }
    const byMonthW: Bucket[] = wMonthKeys.map((k) => ({
      key: k,
      label: `${MONTHS_SHORT[Number(k.slice(5, 7)) - 1]}${wMonthKeys.length > 12 ? ` ’${k.slice(2, 4)}` : ""}`,
      count: wMonths.get(k) ?? 0,
    }));
    const byDayW: Bucket[] | null =
      coverageDays <= 62
        ? Array.from({ length: coverageDays }, (_, i) => {
            const k = addDays(covStart, i);
            return { key: k, label: formatDayKey(k), count: days.get(k) ?? 0 };
          })
        : null;
    reels = {
      events: watchRows.length,
      byMonth: byMonthW,
      byDay: byDayW,
      estimatedSeconds,
      projectedYearMinutes:
        coverageDays < CARD_THRESHOLDS.fullYearWatchCoverageDays
          ? Math.round((estimatedSeconds / 60 / Math.max(1, coverageDays)) * 365)
          : null,
      coverageStart: covStart,
      coverageEnd: covEnd,
      coverageDays,
      activeDays: days.size,
      isRecentOnly: coverageDays < CARD_THRESHOLDS.fullYearWatchCoverageDays,
      byHour,
      byWeekday: byWd,
      peakDay: { key: pd[0], label: formatDayKey(pd[0]), count: pd[1] },
      peakHour: argmax(byHour),
      peakMonth:
        wMonths.size > 1 ? { key: pm[0], label: MONTHS_LONG[Number(pm[0].slice(5, 7)) - 1], count: pm[1] } : null,
      lateNightEvents: wLate,
      lateNightShare: wLate / watchRows.length,
      topAuthors: topEntries(authors, 3),
      authorsIdentified: [...authors.values()].reduce((a, b) => a + b, 0),
      sessions: sessions.length
        ? {
            count: sessions.length,
            medianEvents: median(sessions.map((s) => s.eventCount)),
            longestBySpan: describe([...sessions].sort((a, b) => b.spanSeconds - a.spanSeconds)[0]),
            longestByEvents: describe([...sessions].sort((a, b) => b.eventCount - a.eventCount)[0]),
            afterMidnight: sessions.filter((s) => inLate(local(s.start).hour)).length,
            doomscrolls: sessions.filter(isDoomscroll).length,
            gapMinutes: settings.sessionGapMinutes,
          }
        : null,
    };
  }

  // ── Time on Instagram (estimate from every timestamp) ──
  let appTime: AppTime | null = null;
  {
    const appSessions = detectSessions(
      rows.map((r) => r.e.timestampUtc),
      APP_TIME_RULE.gapMinutes,
    );
    if (appSessions.length) {
      const secs = (s: DetectedSession) =>
        s.spanSeconds +
        (s.eventCount > 1
          ? Math.min(APP_TIME_RULE.maxTailSeconds, s.spanSeconds / (s.eventCount - 1))
          : APP_TIME_RULE.singleRecordSeconds);
      const perMonth = new Map<string, number>();
      const perDay = new Map<string, number>();
      let total = 0;
      for (const s of appSessions) {
        const v = secs(s);
        total += v;
        const p = local(s.start);
        perMonth.set(p.monthKey, (perMonth.get(p.monthKey) ?? 0) + v);
        perDay.set(p.dayKey, (perDay.get(p.dayKey) ?? 0) + v);
      }
      const longest = [...appSessions].sort((a, b) => b.spanSeconds - a.spanSeconds)[0];
      // Watch and view history usually only covers recent weeks; before that, only taps are on record.
      const richRows = rows.filter((r) => r.e.category === "watch_videos" || r.e.category === "posts_viewed");
      const richStart = richRows.length ? richRows.reduce((m, r) => (r.p.dayKey < m ? r.p.dayKey : m), richRows[0].p.dayKey) : null;
      const richFrom = richStart && daysBetween(startKey, richStart) > 45 ? richStart : null;
      let richPerDay: number | null = null;
      let sparsePerDay: number | null = null;
      if (richFrom) {
        let rich = 0;
        let sparse = 0;
        for (const [k, v] of perDay) (k >= richFrom ? (rich += v) : (sparse += v));
        const lastKey = rows.at(-1)!.p.dayKey < endKey ? rows.at(-1)!.p.dayKey : endKey;
        richPerDay = Math.round(rich / 60 / Math.max(1, daysBetween(richFrom, lastKey) + 1));
        sparsePerDay = Math.round(sparse / 60 / Math.max(1, daysBetween(startKey, richFrom)));
      }
      appTime = {
        seconds: Math.round(total),
        sessions: appSessions.length,
        activeDays: perDay.size,
        longest: { spanSeconds: longest.spanSeconds, label: momentLabel(local(longest.start)) },
        byMonth: [...perMonth.entries()]
          .sort((a, b) => (a[0] < b[0] ? -1 : 1))
          .map(([k, v]) => ({ key: k, label: MONTHS_SHORT[Number(k.slice(5, 7)) - 1], count: Math.round(v / 60) })),
        richFrom,
        richPerDay,
        sparsePerDay,
      };
    }
  }

  const lateNightShare = totalInteractions ? late / totalInteractions : null;
  const watchPerDay = reels ? reels.events / Math.max(reels.activeDays, 1) : null;
  const personality = pickArchetype({
    interactions: totalInteractions,
    likes: counts.likes,
    comments: counts.comments,
    saves: counts.saves,
    storyInteractions: counts.storyInteractions,
    distinctAccounts: distinct.size,
    lateNightShare,
    watchEventsPerDay: watchPerDay,
    passiveViews:
      counts.watchEvents === null && counts.postsViewed === null
        ? null
        : (counts.watchEvents ?? 0) + (counts.postsViewed ?? 0),
  });

  const first = interactions[0] ? toMoment(interactions[0]) : null;
  const last = interactions.at(-1) ? toMoment(interactions.at(-1)!) : null;

  // ── Provenance ──
  const metrics: MetricResult[] = [];
  const add = (m: Omit<MetricResult, "periodStart" | "periodEnd">) =>
    metrics.push({ ...m, periodStart: startKey, periodEnd: endKey });
  const na = "Not available in this export";
  const countMetric = (key: string, label: string, v: number | null, cat: CategoryKey, caveat: string) =>
    add({
      key,
      label,
      value: v,
      display: v === null ? na : v.toLocaleString(),
      sourceCategories: [cat],
      calculation: `How many ${label.toLowerCase()} are in your file for this period, with exact repeats removed.`,
      coverageNote: caveat,
      kind: "measured",
      confidence: "high",
    });

  countMetric("likes_given", "Likes given", counts.likes, "likes_posts", "Posts that were deleted later may be missing.");
  countMetric("comment_likes", "Comments liked", counts.commentLikes, "likes_comments", "");
  countMetric("comments_made", "Comments made", counts.comments, "comments", "Comments that were deleted may be missing.");
  countMetric("saves", "Posts saved", counts.saves, "saved", "Only posts you still had saved when you downloaded your data. Some don’t say who posted them.");
  countMetric("story_interactions", "Story reactions", counts.storyInteractions, "story_interactions", "Includes story likes, poll votes, quiz answers, sliders and questions.");
  countMetric("new_follows", "Accounts followed", counts.newFollows, "following", "Only accounts you still follow. Ones you unfollowed don’t show up.");
  countMetric("watch_events", "Reels and videos watched", counts.watchEvents, "watch_videos", "Rewatches count again, and it doesn’t know if you watched to the end. Usually only covers the last few weeks.");
  add({
    key: "total_interactions",
    label: "Everything you did",
    value: totalInteractions,
    display: totalInteractions.toLocaleString(),
    sourceCategories: INTERACTION_CATEGORIES.filter((c) => available[c]),
    calculation: "Likes, likes on comments, comments, saves and story reactions added together. Watching Reels, following and searching aren’t included.",
    coverageNote: "If Instagram left something out of your file, it adds nothing here. That doesn’t mean you never did it.",
    kind: "measured",
    confidence: "high",
  });
  if (peakMonth)
    add({
      key: "most_active_month",
      label: "Busiest month",
      value: peakMonth.key,
      display: peakMonth.label,
      sourceCategories: INTERACTION_CATEGORIES,
      calculation: "The month with the most likes, comments, saves and story reactions.",
      coverageNote: "Can lean late in the year if your file only has recent story reactions.",
      kind: "measured",
      confidence: "high",
    });
  if (hourIdx >= 0)
    add({
      key: "peak_hour",
      label: "Peak hour",
      value: hourIdx,
      display: formatHour(hourIdx),
      sourceCategories: INTERACTION_CATEGORIES,
      calculation: `The hour of the day when you did the most, in ${settings.timeZone} time.`,
      coverageNote: "If this looks a few hours off, change the time zone in settings.",
      kind: "measured",
      confidence: "high",
    });
  if (wdIdx >= 0)
    add({
      key: "peak_weekday",
      label: "Busiest day of the week",
      value: wdIdx,
      display: WEEKDAYS_LONG[wdIdx],
      sourceCategories: INTERACTION_CATEGORIES,
      calculation: `The day of the week when you did the most, in ${settings.timeZone} time.`,
      coverageNote: "",
      kind: "measured",
      confidence: "high",
    });
  if (lateNightShare !== null)
    add({
      key: "late_night_share",
      label: "Late-night activity",
      value: lateNightShare,
      display: `${Math.round(lateNightShare * 100)}%`,
      sourceCategories: INTERACTION_CATEGORIES,
      calculation: `The share of your activity that happened between ${lateLabel}.`,
      coverageNote: "Depends on your time zone setting.",
      kind: "derived",
      confidence: "medium",
    });
  add({
    key: "longest_streak",
    label: "Longest streak",
    value: longestStreak,
    display: `${longestStreak} days`,
    sourceCategories: INTERACTION_CATEGORIES,
    calculation: "The most days in a row where you did at least one thing.",
    coverageNote: "",
    kind: "derived",
    confidence: "high",
  });
  if (topCreators.length)
    add({
      key: "top_creator",
      label: "Top creator",
      value: topCreators[0].username,
      display: `@${topCreators[0].username}`,
      sourceCategories: ["likes_posts", "comments", "saved", "story_interactions"],
      calculation: `Each account gets points: ${INTERACTION_WEIGHTS.like} per like, ${INTERACTION_WEIGHTS.story_interaction} per story reaction, ${INTERACTION_WEIGHTS.save} per save, ${INTERACTION_WEIGHTS.comment} per comment. Most points wins. Chats are kept apart, on the Private tab. Our own scoring, not Instagram’s.`,
      coverageNote: "Some usernames may have changed since.",
      kind: "derived",
      confidence: "medium",
    });
  add({
    key: "distinct_accounts",
    label: "Accounts you reacted to",
    value: distinct.size,
    display: distinct.size.toLocaleString(),
    sourceCategories: INTERACTION_CATEGORIES,
    calculation: "How many different accounts you liked, commented on, saved from or reacted to.",
    coverageNote: "Some items in your file don’t say who posted them, so they aren’t counted.",
    kind: "measured",
    confidence: "medium",
  });
  if (reels) {
    add({
      key: "watch_coverage",
      label: "Dates your Reels history covers",
      value: reels.coverageDays,
      display: `${formatDayKey(reels.coverageStart, { year: true })} to ${formatDayKey(reels.coverageEnd, { year: true })}`,
      sourceCategories: ["watch_videos"],
      calculation: "The first and last Reel in your watch history for this period.",
      coverageNote: reels.isRecentOnly
        ? "Instagram only gave us a few recent weeks of Reels, so the Reels cards are about those weeks only."
        : "",
      kind: "measured",
      confidence: "high",
    });
    if (reels.sessions) {
      add({
        key: "session_count",
        label: "Reels scrolls",
        value: reels.sessions.count,
        display: reels.sessions.count.toLocaleString(),
        sourceCategories: ["watch_videos"],
        calculation: `Reels lined up by time. When more than ${settings.sessionGapMinutes} min pass between two Reels, a new scroll starts.`,
        coverageNote: "Our own way of grouping them. Instagram doesn’t say when you opened or closed the app.",
        kind: "derived",
        confidence: "medium",
      });
      add({
        key: "longest_session_span",
        label: "Longest binge",
        value: reels.sessions.longestBySpan.spanSeconds,
        display: formatDuration(reels.sessions.longestBySpan.spanSeconds),
        sourceCategories: ["watch_videos"],
        calculation: "Time from the first to the last Reel in your longest scroll.",
        coverageNote: "It can’t tell if you put your phone down in between, so treat it as a rough guess.",
        kind: "derived",
        confidence: "low",
      });
      add({
        key: "estimated_watch_time",
        label: "Time on Reels (estimate)",
        value: reels.estimatedSeconds,
        display: formatDuration(reels.estimatedSeconds),
        sourceCategories: ["watch_videos"],
        calculation: `For each scroll, the time from the first to the last Reel, plus a little extra for the last one (up to ${WATCH_TIME_RULE.maxTailSeconds} seconds). All scrolls added up.`,
        coverageNote: "Only covers the dates in your watch history. Instagram doesn’t share real screen time, so this is a guess.",
        kind: "derived",
        confidence: "low",
      });
      if (reels.projectedYearMinutes !== null)
        add({
          key: "projected_year_minutes",
          label: "Reels time for a whole year (guess)",
          value: reels.projectedYearMinutes,
          display: `${reels.projectedYearMinutes.toLocaleString()} min`,
          sourceCategories: ["watch_videos"],
          calculation: `Your Reels time divided by ${reels.coverageDays} days, times 365.`,
          coverageNote: "Instagram only gave us a few recent weeks, so this assumes every day of the year looked like those weeks.",
          kind: "playful",
          confidence: "low",
        });
      add({
        key: "doomscroll_sessions",
        label: "Doomscrolls",
        value: reels.sessions.doomscrolls,
        display: reels.sessions.doomscrolls.toLocaleString(),
        sourceCategories: ["watch_videos"],
        calculation: `Scrolls with ${DOOMSCROLL_RULE.minEvents} or more Reels, or ${DOOMSCROLL_RULE.minSpanMinutes}+ minutes with at least ${DOOMSCROLL_RULE.minEventsForSpanRule} Reels.`,
        coverageNote: "Just for fun. Not a medical term.",
        kind: "playful",
        confidence: "low",
      });
    }
  }
  add({
    key: "personality",
    label: "Instagram personality",
    value: personality.primary.key,
    display: personality.primary.name,
    sourceCategories: INTERACTION_CATEGORIES,
    calculation: personality.primary.rule,
    coverageNote: "Just for fun. Not a real personality test.",
    kind: "playful",
    confidence: "low",
  });

  if (appTime)
    add({
      key: "estimated_app_time",
      label: "Estimated time on Instagram",
      value: appTime.seconds,
      display: formatDuration(appTime.seconds),
      sourceCategories: [...new Set(rows.map((r) => r.e.category))],
      calculation: `Everything in your file that has a time (likes, comments, saves, story reactions, searches, follows, posts and Reels) lined up in order. After ${APP_TIME_RULE.gapMinutes} quiet minutes a new session starts. Each session counts from its first to its last action, plus up to ${APP_TIME_RULE.maxTailSeconds} seconds.`,
      coverageNote: "Instagram doesn’t share real screen time. Scrolling without tapping anything leaves no trace (except in recent Reels history), so your real time is higher.",
      kind: "derived",
      confidence: "low",
    });

  return {
    settings,
    periodLabel: period.label,
    periodTitle: period.title,
    startKey,
    endKey,
    daysInPeriod,
    available,
    counts,
    totalInteractions,
    timeline,
    partialCoverage,
    dmsCounted,
    messagesPresent: parsed.stats.messagesPresent,
    chats,
    heatmap,
    weekday,
    hours,
    peaks: {
      month: peakMonth,
      weekday: wdIdx >= 0 ? { index: wdIdx, label: WEEKDAYS_LONG[wdIdx], count: weekday[wdIdx] } : null,
      hour: hourIdx >= 0 ? hourIdx : null,
      day: peakDay,
    },
    weekdayAvg: wdDays ? wdCount / wdDays : 0,
    weekendAvg: weDays ? weCount / weDays : 0,
    activeDays: byDay.size,
    longestStreak,
    lateNightShare,
    first,
    last,
    topCreators,
    distinctAccounts: distinct.size,
    saved,
    follows,
    reels,
    appTime,
    personality,
    metrics,
    parserVersion: parsed.parserVersion ?? PARSER_VERSION,
  };
}
