import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { ingestFiles, IngestError } from "@/lib/ingest";
import { buildWrapped, availableYears } from "@/lib/analysis/wrapped";
import { selectCards } from "@/lib/story/cards";
import type { AnalysisSettings } from "@/lib/types";
import { asFile, sampleZipFile } from "./helpers";

const settings = (over: Partial<AnalysisSettings> = {}): AnalysisSettings => ({
  period: { kind: "year", year: 2026 },
  timeZone: "America/New_York",
  sessionGapMinutes: 5,
  lateNightStartHour: 0,
  lateNightEndHour: 5,
  ...over,
});

describe("end-to-end pipeline on the sample export", async () => {
  const parsed = await ingestFiles([sampleZipFile()]);

  it("never opens messages or personal information", () => {
    expect(parsed.stats.messagesPresent).toBe(true);
    expect(parsed.stats.skippedSensitiveFiles).toBe(2);
    expect(parsed.events.some((e) => e.sourceFile.includes("messages"))).toBe(false);
    expect(JSON.stringify(parsed)).not.toContain("PRIVATE");
    expect(JSON.stringify(parsed)).not.toContain("someone@example.com");
  });

  it("detects the expected categories", () => {
    const found = parsed.coverage.filter((c) => c.found).map((c) => c.key).sort();
    expect(found).toEqual(
      [
        "comments", "followers", "following", "likes_comments", "likes_posts", "own_posts", "own_reels",
        "own_stories", "posts_viewed", "saved", "searches", "story_interactions", "watch_videos",
      ].sort(),
    );
    expect(parsed.events.length).toBeGreaterThan(5000);
  });

  it("deduplicates overlapping archives", async () => {
    const twice = await ingestFiles([sampleZipFile(), sampleZipFile()]);
    expect(twice.events.length).toBe(parsed.events.length);
    expect(twice.coverage.find((c) => c.key === "likes_posts")!.duplicates).toBeGreaterThan(0);
  });

  it("builds a recap with provenance for every metric", () => {
    const w = buildWrapped(parsed, settings());
    expect(w.totalInteractions).toBe(
      (w.counts.likes ?? 0) + (w.counts.commentLikes ?? 0) + (w.counts.comments ?? 0) + (w.counts.saves ?? 0) + (w.counts.storyInteractions ?? 0),
    );
    expect(w.timeline.buckets).toHaveLength(12);
    expect(w.topCreators.length).toBeGreaterThan(0);
    expect(w.topCreators[0].username).toBe("plantdad.studio");
    for (const m of w.metrics) {
      expect(m.calculation.length).toBeGreaterThan(10);
      expect(m.sourceCategories.length).toBeGreaterThan(0);
    }
    expect(availableYears(parsed, "UTC")[0].year).toBe(2026);
  });

  it("labels recent-only watch history and never calls a span watch time", () => {
    const w = buildWrapped(parsed, settings());
    expect(w.reels).not.toBeNull();
    expect(w.reels!.isRecentOnly).toBe(true);
    expect(w.reels!.coverageDays).toBeLessThanOrEqual(46);
    const span = w.metrics.find((m) => m.key === "longest_session_span")!;
    expect(span.coverageNote).toMatch(/NOT watch time/);
    expect(w.reels!.sessions!.count).toBeGreaterThan(10);
  });

  it("reports unavailable categories as null, never zero", async () => {
    const zip = zipSync({
      "your_instagram_activity/likes/liked_posts.json": strToU8(
        JSON.stringify({
          likes_media_likes: Array.from({ length: 40 }, (_, i) => ({
            title: `acct${i % 4}`,
            string_list_data: [{ href: "x", value: "👍", timestamp: Date.UTC(2026, 2, 1 + (i % 20)) / 1000 + i }],
          })),
        }),
      ),
    });
    const p = await ingestFiles([asFile(zip, "export.zip")]);
    const w = buildWrapped(p, settings());
    expect(w.counts.likes).toBe(40);
    expect(w.counts.saves).toBeNull();
    expect(w.counts.watchEvents).toBeNull();
    expect(w.reels).toBeNull();
    const cards = selectCards(w);
    expect(cards.shown.some((c) => c.id === "reels")).toBe(false);
    expect(cards.hidden.find((c) => c.id === "reels")?.reason).toMatch(/watch history/i);
  });

  it("selects the full story sequence for a rich export", () => {
    const { shown } = selectCards(buildWrapped(parsed, settings()));
    expect(shown.map((c) => c.id)).toEqual([
      "cover", "big-number", "year", "creators", "saved", "personality", "rhythm", "reels", "doomscroll", "memories", "summary",
    ]);
  });
});

describe("validation errors", () => {
  it("rejects HTML-format exports with an actionable hint", async () => {
    const zip = zipSync({ "your_instagram_activity/likes/liked_posts.html": strToU8("<html></html>") });
    const err = await ingestFiles([asFile(zip, "x.zip")]).catch((e) => e);
    expect(err).toBeInstanceOf(IngestError);
    expect(err.hint).toMatch(/JSON/);
  });

  it("rejects archives that aren't Instagram exports", async () => {
    const zip = zipSync({ "random/data.json": strToU8('{"hello":"world"}') });
    await expect(ingestFiles([asFile(zip, "x.zip")])).rejects.toThrow(/doesn’t look like an Instagram export/);
  });

  it("warns on malformed JSON but continues", async () => {
    const zip = zipSync({
      "your_instagram_activity/likes/liked_posts.json": strToU8('{"likes_media_likes":[{"title":"a","string_list_data":[{"timestamp":1767225600}]}]}'),
      "your_instagram_activity/saved/saved_posts.json": strToU8("{not json"),
    });
    const p = await ingestFiles([asFile(zip, "x.zip")]);
    expect(p.warnings.some((w) => w.file?.includes("saved_posts"))).toBe(true);
    expect(p.events).toHaveLength(1);
  });
});
