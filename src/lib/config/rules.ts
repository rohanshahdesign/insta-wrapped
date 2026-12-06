/**
 * Every product-defined threshold and weight lives here so it can be tuned
 * against real exports (PRD §7.3, §7.4, §12, §16) without touching logic.
 */

export const PARSER_VERSION = "ig-export-parser/1.0.0";
export const SESSION_RULE_VERSION = "gap-session/1.0.0";
export const PERSONALITY_RULE_VERSION = "archetypes/1.0.0";

export const DEFAULT_SESSION_GAP_MINUTES = 5;
export const DEFAULT_LATE_NIGHT = { startHour: 0, endHour: 5 } as const;

/** A "doomscroll" session: product heuristic, not a clinical definition. */
export const DOOMSCROLL_RULE = {
  minEvents: 10,
  minSpanMinutes: 20,
  minEventsForSpanRule: 5,
} as const;

/** Combined "top creator" score weights. Product choices, not Instagram's. */
export const INTERACTION_WEIGHTS = {
  like: 1,
  comment: 3,
  save: 2,
  story_interaction: 1,
  /** Per direct message in a 1:1 chat (opt-in). Low so a long chat doesn't drown everything else. */
  message: 0.25,
} as const;

/** Estimated viewing time: added after the last record of each session (the last Reel still got watched). */
/**
 * "Time on Instagram" estimate: every timestamped thing you did, grouped into
 * sessions. Instagram exports no screen time, so this is a floor, not a total.
 */
export const APP_TIME_RULE = {
  /** A quiet gap longer than this starts a new session, minutes. */
  gapMinutes: 10,
  /** Cap on the time added after a session's last record, seconds. */
  maxTailSeconds: 60,
  /** Time credited to a session with a single record, seconds. */
  singleRecordSeconds: 30,
  /** Minimum sessions before the card is shown. */
  minSessions: 20,
};

export const WATCH_TIME_RULE = {
  /** Cap on the tail added per session, seconds. */
  maxTailSeconds: 45,
  /** Fallback tail when a session has a single record, seconds. */
  singleRecordSeconds: 20,
} as const;

/** Minimum evidence before a card is shown (PRD §16 mitigation). */
export const CARD_THRESHOLDS = {
  minInteractionsForRecap: 10,
  minAccountsForRanking: 3,
  minSavesForSavedCard: 5,
  minWatchEventsForReels: 20,
  minSessionsForDoomscroll: 3,
  /** Watch coverage shorter than this is labelled "Recent Reels activity". */
  fullYearWatchCoverageDays: 300,
} as const;

/** Upload validation limits. Only JSON entries are ever decompressed. */
export const UPLOAD_LIMITS = {
  maxArchiveBytes: 20 * 1024 ** 3, // 20 GB: we read only the ZIP index and JSON entries
  maxJsonEntryBytes: 512 * 1024 ** 2,
  maxTotalJsonBytes: 2 * 1024 ** 3,
} as const;

/** Instagram launched 6 Oct 2010; anything earlier is not a real activity timestamp. */
export const MIN_VALID_TIMESTAMP_MS = Date.UTC(2010, 9, 1);
