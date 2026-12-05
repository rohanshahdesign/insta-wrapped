/**
 * Playful archetypes from transparent rules (PRD §6.6). Entertainment, not a
 * psychological assessment. Each archetype exposes its rule and the numbers
 * that triggered it.
 */
import { PERSONALITY_RULE_VERSION } from "../config/rules";

export interface PersonalityInput {
  interactions: number;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  storyInteractions: number | null;
  distinctAccounts: number;
  lateNightShare: number | null; // 0-1
  watchEventsPerDay: number | null;
  passiveViews: number | null; // watch + post views
}

export interface Archetype {
  key: string;
  name: string;
  tagline: string;
  rule: string;
  /** Measured value / threshold. ≥ 1 means the rule is met. */
  strength: number;
  evidence: string;
  qualifies: boolean;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function evaluateArchetypes(i: PersonalityInput): Archetype[] {
  const list: Archetype[] = [];
  const total = Math.max(i.interactions, 1);

  if (i.saves !== null) {
    const share = i.saves / total;
    list.push({
      key: "collector",
      name: "The Collector",
      tagline: "You don’t just scroll past it. You keep it.",
      rule: "Saves are at least 20% of recorded interactions.",
      strength: share / 0.2,
      evidence: `${pct(share)} of your recorded interactions were saves.`,
      qualifies: share >= 0.2 && i.saves >= 10,
    });
  }
  if (i.comments !== null || i.storyInteractions !== null) {
    const social = (i.comments ?? 0) + (i.storyInteractions ?? 0);
    const share = social / total;
    list.push({
      key: "social-butterfly",
      name: "The Social Butterfly",
      tagline: "Never a lurker. Always in the replies.",
      rule: "Comments and story interactions are at least 15% of recorded interactions.",
      strength: share / 0.15,
      evidence: `${pct(share)} of your interactions were comments or story replies and reactions.`,
      qualifies: share >= 0.15 && social >= 10,
    });
  }
  if (i.lateNightShare !== null) {
    list.push({
      key: "night-owl",
      name: "The Night Owl",
      tagline: "Your feed comes alive after midnight.",
      rule: "At least 18% of timestamped activity happened between midnight and 5 AM.",
      strength: i.lateNightShare / 0.18,
      evidence: `${pct(i.lateNightShare)} of your timestamped activity was between midnight and 5 AM.`,
      qualifies: i.lateNightShare >= 0.18 && i.interactions >= 50,
    });
  }
  {
    const ratio = i.distinctAccounts / total;
    list.push({
      key: "explorer",
      name: "The Explorer",
      tagline: "No algorithm can keep you in one lane.",
      rule: "Interacted with at least 100 different accounts, at a ratio of at least 1 account per 4 interactions.",
      strength: Math.min(i.distinctAccounts / 100, ratio / 0.25),
      evidence: `You interacted with ${i.distinctAccounts.toLocaleString()} different accounts.`,
      qualifies: i.distinctAccounts >= 100 && ratio >= 0.25,
    });
  }
  if (i.watchEventsPerDay !== null) {
    list.push({
      key: "reels-regular",
      name: "The Reels Regular",
      tagline: "Just one more. And another. And another.",
      rule: "An average of at least 40 recorded watch events per day of watch-history coverage.",
      strength: i.watchEventsPerDay / 40,
      evidence: `${Math.round(i.watchEventsPerDay)} recorded watch events per covered day.`,
      qualifies: i.watchEventsPerDay >= 40,
    });
  }
  if (i.passiveViews !== null && i.comments !== null) {
    const ratio = i.passiveViews / Math.max(i.comments, 1);
    list.push({
      key: "quiet-observer",
      name: "The Quiet Observer",
      tagline: "You see everything. You say very little.",
      rule: "At least 100 recorded views for every comment written.",
      strength: ratio / 100,
      evidence: `${Math.round(ratio).toLocaleString()} recorded views for every comment.`,
      qualifies: ratio >= 100 && i.passiveViews >= 200,
    });
  }
  return list.sort((a, b) => b.strength - a.strength);
}

export function pickArchetype(i: PersonalityInput): { primary: Archetype; all: Archetype[]; ruleVersion: string } {
  const all = evaluateArchetypes(i);
  const primary =
    all.find((a) => a.qualifies) ?? {
      key: "double-tapper",
      name: "The Double-Tapper",
      tagline: "Steady, generous, everywhere at once.",
      rule: "Shown when no other archetype’s rule is met — likes make up most of your activity.",
      strength: 1,
      evidence:
        i.likes !== null
          ? `${Math.round((i.likes / Math.max(i.interactions, 1)) * 100)}% of your recorded interactions were likes.`
          : "Your activity was spread evenly across interaction types.",
      qualifies: true,
    };
  return { primary, all, ruleVersion: PERSONALITY_RULE_VERSION };
}
