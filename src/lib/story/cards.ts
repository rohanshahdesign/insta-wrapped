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
  { id: "creators", chapter: "03", title: "Inner circle", showsAccounts: true },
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
    "big-number": enough ? null : "Fewer than 10 likes, saves or comments in this period.",
    year: enough ? null : "Not enough activity to chart.",
    creators: w.topCreators.length || w.chats?.people.length
      ? null
      : "Not enough likes, saves or comments on specific accounts to rank them.",
    saved: !w.available.saved
      ? "Your file doesn’t include saved posts."
      : (w.saved?.count ?? 0) < CARD_THRESHOLDS.minSavesForSavedCard
        ? "Fewer than 5 saves in this period."
        : null,
    personality: enough ? null : "Not enough activity to pick an archetype.",
    rhythm: enough && w.peaks.hour !== null ? null : "Not enough activity.",
    reels: !w.available.watch_videos
      ? "Your file has no Reels watch history."
      : !w.reels || w.reels.events < CARD_THRESHOLDS.minWatchEventsForReels
        ? "Not enough Reels watched in this period."
        : null,
    doomscroll:
      !w.reels || w.reels.events < CARD_THRESHOLDS.minWatchEventsForReels
        ? "Needs more Reels watch history."
        : (w.reels.sessions?.count ?? 0) < CARD_THRESHOLDS.minSessionsForDoomscroll
          ? "Not enough Reels scrolling to look at."
          : null,
    "app-time":
      !w.appTime || w.appTime.sessions < APP_TIME_RULE.minSessions
        ? "Not enough activity to estimate your time on Instagram."
        : null,
    memories: w.first ? null : "No activity in this period.",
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
