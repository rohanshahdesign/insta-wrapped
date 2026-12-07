/**
 * Core data model (PRD §11). Everything here lives only in browser memory.
 */

export type CategoryKey =
  | "likes_posts"
  | "likes_comments"
  | "comments"
  | "saved"
  | "following"
  | "followers"
  | "story_interactions"
  | "searches"
  | "watch_videos"
  | "posts_viewed"
  | "own_posts"
  | "own_reels"
  | "own_stories";

export type EventType =
  | "like"
  | "comment_like"
  | "comment"
  | "save"
  | "follow"
  | "follower"
  | "story_interaction"
  | "search"
  | "watch"
  | "post_view"
  | "post_created"
  | "reel_created"
  | "story_created";

export type ParseConfidence = "high" | "medium" | "low";

/** A normalized, timestamped record from the export. */
export interface ActivityEvent {
  /** Stable id used for deduplication: type|timestamp|target|url. */
  id: string;
  sourceFile: string;
  category: CategoryKey;
  eventType: EventType;
  /** Milliseconds since epoch, UTC. Instagram exports store UTC epoch seconds. */
  timestampUtc: number;
  /** The other account involved (post owner, Reel author, followed account). */
  targetUsername: string | null;
  contentUrl: string | null;
  /** Small, non-sensitive structured extras (e.g. story-interaction kind). */
  metadata: Record<string, string>;
  parseConfidence: ParseConfidence;
}

export interface CategoryCoverage {
  key: CategoryKey;
  label: string;
  description: string;
  found: boolean;
  files: string[];
  /** Records seen in the files, before timestamp validation and dedupe. */
  rawRecords: number;
  /** Records kept as events (valid timestamp, deduplicated). */
  events: number;
  /** Records dropped because they had no usable timestamp. */
  missingTimestamps: number;
  duplicates: number;
  firstTimestamp: number | null;
  lastTimestamp: number | null;
}

export interface ParseWarning {
  file?: string;
  message: string;
}

export interface ParsedExport {
  parserVersion: string;
  sources: { name: string; size: number }[];
  events: ActivityEvent[];
  coverage: CategoryCoverage[];
  warnings: ParseWarning[];
  stats: {
    totalEntries: number;
    jsonFiles: number;
    parsedFiles: number;
    recognizedFiles: number;
    skippedSensitiveFiles: number;
    mediaFilesIgnored: number;
    messagesPresent: boolean;
  };
  /** Account name guessed from the archive name (instagram-<username>-<date>…). */
  ownerGuess: string | null;
  /**
   * Opt-in only: one entry per direct message in a 1:1 chat. Message text
   * is never kept.
   */
  dms?: DirectMessage[];
  /** Earliest/latest timestamp across every category. */
  firstTimestamp: number | null;
  lastTimestamp: number | null;
}

export type PeriodSelection =
  | { kind: "year"; year: number }
  | { kind: "custom"; start: string; end: string } // YYYY-MM-DD inclusive
  | { kind: "all" };

export interface AnalysisSettings {
  period: PeriodSelection;
  timeZone: string;
  sessionGapMinutes: number;
  lateNightStartHour: number; // inclusive, local
  lateNightEndHour: number; // exclusive, local
  /** The user's own account; left out of every ranking. */
  ownUsername: string | null;
  /** Count direct messages towards the inner circle (needs `ParsedExport.dms`). */
  includeDms: boolean;
}

/** PRD §11 MetricResult, plus the measured/derived/playful distinction (§1). */
export interface MetricResult {
  key: string;
  label: string;
  value: number | string | null;
  display: string;
  periodStart: string;
  periodEnd: string;
  sourceCategories: CategoryKey[];
  calculation: string;
  coverageNote: string;
  kind: "measured" | "derived" | "playful";
  confidence: "high" | "medium" | "low";
}

export interface DetectedSession {
  id: string;
  start: number;
  end: number;
  eventCount: number;
  spanSeconds: number;
  gapThresholdSeconds: number;
  ruleVersion: string;
}

/** One message in a 1:1 chat, without its text. */
export interface DirectMessage {
  /** The chat's folder in the export (stable id). */
  thread: string;
  /** The other person's display name, as Instagram shows it in the chat. */
  name: string;
  ts: number;
  /** You sent it. null when we couldn't tell which name is yours. */
  fromMe: boolean | null;
  /** A shared post or Reel rather than a typed message. */
  share: boolean;
}
