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
      rule: "At least 1 in 5 of the things you did were saves.",
      strength: share / 0.2,
      evidence: `${pct(share)} of everything you did was saving posts.`,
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
      rule: "Comments and story reactions make up at least 15% of what you did.",
      strength: share / 0.15,
      evidence: `${pct(share)} of what you did was commenting or reacting to stories.`,
      qualifies: share >= 0.15 && social >= 10,
    });
  }
  if (i.lateNightShare !== null) {
    list.push({
      key: "night-owl",
      name: "The Night Owl",
      tagline: "Your feed comes alive after midnight.",
      rule: "At least 18% of your activity happened between midnight and 5 AM.",
      strength: i.lateNightShare / 0.18,
      evidence: `${pct(i.lateNightShare)} of your activity happened between midnight and 5 AM.`,
      qualifies: i.lateNightShare >= 0.18 && i.interactions >= 50,
    });
  }
  {
    const ratio = i.distinctAccounts / total;
    list.push({
      key: "explorer",
      name: "The Explorer",
      tagline: "No algorithm can keep you in one lane.",
      rule: "You reacted to at least 100 different accounts, and a new account at least once every 4 things you did.",
      strength: Math.min(i.distinctAccounts / 100, ratio / 0.25),
      evidence: `You liked, saved or commented on ${i.distinctAccounts.toLocaleString()} different accounts.`,
      qualifies: i.distinctAccounts >= 100 && ratio >= 0.25,
    });
  }
  if (i.watchEventsPerDay !== null) {
    list.push({
      key: "reels-regular",
      name: "The Reels Regular",
      tagline: "Just one more. And another. And another.",
      rule: "You watched at least 40 Reels a day on average.",
      strength: i.watchEventsPerDay / 40,
      evidence: `You watched about ${Math.round(i.watchEventsPerDay)} Reels a day.`,
      qualifies: i.watchEventsPerDay >= 40,
    });
  }
  if (i.passiveViews !== null && i.comments !== null) {
    const ratio = i.passiveViews / Math.max(i.comments, 1);
    list.push({
      key: "quiet-observer",
      name: "The Quiet Observer",
      tagline: "You see everything. You say very little.",
      rule: "You watched or viewed at least 100 posts for every comment you wrote.",
      strength: ratio / 100,
      evidence: `You watched or viewed ${Math.round(ratio).toLocaleString()} posts for every comment you wrote.`,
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
      rule: "Shown when none of the other types fit. Most of what you did was liking posts.",
      strength: 1,
      evidence:
        i.likes !== null
          ? `${Math.round((i.likes / Math.max(i.interactions, 1)) * 100)}% of everything you did was liking posts.`
          : "You spread your activity evenly across likes, saves and comments.",
      qualifies: true,
    };
  return { primary, all, ruleVersion: PERSONALITY_RULE_VERSION };
}
