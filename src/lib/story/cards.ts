/**
 * Story-card selection (PRD §8). Cards declare what evidence they need; any
 * card without enough data is hidden with a user-facing reason.
 */
import { APP_TIME_RULE, CARD_THRESHOLDS } from "../config/rules";
import type { WrappedData } from "../analysis/wrapped";

export type CardId =
  | "cover"
  | "big-number"
  | "year"
  | "creators"
  | "saved"
  | "personality"
  | "rhythm"
  | "reels"
  | "doomscroll"
  | "app-time"
  | "memories"
  | "summary";

export interface CardMeta {
  id: CardId;
  chapter: string;
  /** Short name used in the share-pack picker. */
  title: string;
  /** Whether the card shows other people's usernames (affects redaction). */
  showsAccounts: boolean;
}

const ALL: CardMeta[] = [
  { id: "cover", chapter: "Intro", title: "Cover", showsAccounts: false },
  { id: "big-number", chapter: "01", title: "The big number", showsAccounts: false },
  { id: "year", chapter: "02", title: "Your year in activity", showsAccounts: false },
  { id: "creators", chapter: "03", title: "Top creators", showsAccounts: true },
  { id: "saved", chapter: "04", title: "Saved-content era", showsAccounts: true },
  { id: "personality", chapter: "05", title: "Your personality", showsAccounts: false },
  { id: "rhythm", chapter: "06", title: "Peak hour", showsAccounts: false },
  { id: "reels", chapter: "07", title: "The Reels report", showsAccounts: true },
  { id: "doomscroll", chapter: "08", title: "The doomscroll report", showsAccounts: false },
  { id: "app-time", chapter: "09", title: "Time on Instagram", showsAccounts: false },
  { id: "memories", chapter: "10", title: "Digital memories", showsAccounts: true },
  { id: "summary", chapter: "Outro", title: "Summary", showsAccounts: true },
];

export function selectCards(w: WrappedData): {
  shown: CardMeta[];
  hidden: (CardMeta & { reason: string })[];
} {
  const enough = w.totalInteractions >= CARD_THRESHOLDS.minInteractionsForRecap;
  const reasons: Partial<Record<CardId, string | null>> = {
    "big-number": enough ? null : "Fewer than 10 interactions were recorded in this period.",
    year: enough ? null : "Not enough timestamped activity to chart.",
    creators: w.topCreators.length
      ? null
      : "Not enough interactions with identifiable accounts to make a fair ranking.",
    saved: !w.available.saved
      ? "Saved posts weren’t included in this export."
      : (w.saved?.count ?? 0) < CARD_THRESHOLDS.minSavesForSavedCard
        ? "Fewer than 5 saves in this period."
        : null,
    personality: enough ? null : "Not enough activity to pick an archetype.",
    rhythm: enough && w.peaks.hour !== null ? null : "Not enough timestamped activity.",
    reels: !w.available.watch_videos
      ? "No Reels/video watch history was found in this export."
      : !w.reels || w.reels.events < CARD_THRESHOLDS.minWatchEventsForReels
        ? "Watch history has too few records in this period to show patterns."
        : null,
    doomscroll:
      !w.reels || w.reels.events < CARD_THRESHOLDS.minWatchEventsForReels
        ? "Needs watch history with enough timestamped records."
        : (w.reels.sessions?.count ?? 0) < CARD_THRESHOLDS.minSessionsForDoomscroll
          ? "Too few viewing sessions detected."
          : null,
    "app-time":
      !w.appTime || w.appTime.sessions < APP_TIME_RULE.minSessions
        ? "Too few timestamped sessions to estimate time on Instagram."
        : null,
    memories: w.first ? null : "No timestamped interactions in this period.",
  };
  const shown: CardMeta[] = [];
  const hidden: (CardMeta & { reason: string })[] = [];
  for (const c of ALL) {
    const r = reasons[c.id];
    if (r) hidden.push({ ...c, reason: r });
    else shown.push(c);
  }
  return { shown, hidden };
}
