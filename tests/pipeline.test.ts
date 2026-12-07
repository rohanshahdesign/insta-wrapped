import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { countDirectMessages, guessOwner, ingestFiles, IngestError } from "@/lib/ingest";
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
  ownUsername: null,
  includeDms: false,
  ...over,
});

describe("end-to-end pipeline on the sample export", async () => {
  const parsed = await ingestFiles([sampleZipFile()]);

  it("never opens messages or personal information", () => {
    expect(parsed.stats.messagesPresent).toBe(true);
    expect(parsed.stats.skippedSensitiveFiles).toBe(8);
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
    expect(span.coverageNote).toMatch(/rough guess/);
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
      "cover", "big-number", "year", "creators", "saved", "personality", "rhythm", "reels", "doomscroll", "app-time", "memories", "summary",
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

describe("own account, DMs, coverage skew and watch time", async () => {
  const file = sampleZipFile();
  const parsed = await ingestFiles([file]);

  it("guesses the account name from the archive name", () => {
    expect(guessOwner(["instagram-rohanxshah-2026-12-06-AbCdEf12.zip"])).toBe("rohanxshah");
    expect(guessOwner(["instagram-rohanxshah-2026-12-06-x/your_instagram_activity/likes/liked_posts.json"])).toBe("rohanxshah");
    expect(guessOwner(["export.zip"])).toBeNull();
  });

  it("leaves the user's own account out of rankings", () => {
    const top = buildWrapped(parsed, settings()).topCreators[0].username;
    const w = buildWrapped(parsed, settings({ ownUsername: top }));
    expect(w.topCreators.map((c) => c.username)).not.toContain(top);
  });

  it("counts DMs only when opted in, without keeping message text", async () => {
    const dms = await countDirectMessages([file]);
    expect(dms.length).toBeGreaterThan(1000);
    expect(JSON.stringify(dms)).not.toContain("sample message");
    const withDms = { ...parsed, dms };
    expect(JSON.stringify(dms)).not.toContain("instagram.com/reel");
    expect(buildWrapped(withDms, settings()).chats).toBeNull();
    const w = buildWrapped(withDms, settings({ includeDms: true }));
    expect(w.dmsCounted).toBe(true);
    const chats = w.chats!;
    expect(chats.people[0].name).toBe("Kiko");
    expect(chats.people.map((p) => p.name)).not.toContain("You");
    const kiko = chats.people[0];
    expect(kiko.sent! + kiko.received!).toBe(kiko.messages);
    expect(kiko.shares).toBeGreaterThan(0);
    expect(kiko.days).toBeGreaterThan(0);
    expect(chats.totalMessages).toBeGreaterThanOrEqual(chats.people.reduce((a, p) => a + p.messages, 0));
  });

  it("splits each month by kind and keeps totals consistent", () => {
    const w = buildWrapped(parsed, settings());
    for (const b of w.timeline.buckets) {
      const p = b.parts;
      expect(p.likes + p.commentLikes + p.comments + p.saves + p.story).toBe(b.count);
    }
  });

  it("estimates Reels time from sessions, at least the summed spans", () => {
    const r = buildWrapped(parsed, settings()).reels!;
    expect(r.estimatedSeconds).toBeGreaterThan(0);
    expect(r.byMonth.reduce((a, b) => a + b.count, 0)).toBe(r.events);
    if (r.byDay) expect(r.byDay.reduce((a, b) => a + b.count, 0)).toBe(r.events);
  });

  it("estimates time on Instagram as a floor covering every session", () => {
    const w = buildWrapped(parsed, settings());
    const t = w.appTime!;
    expect(t.sessions).toBeGreaterThan(20);
    // At least the Reels estimate: watch records are a subset of all records.
    expect(t.seconds).toBeGreaterThanOrEqual(w.reels!.estimatedSeconds * 0.9);
    const monthMinutes = t.byMonth.reduce((a, b) => a + b.count, 0);
    expect(Math.abs(monthMinutes - t.seconds / 60)).toBeLessThan(t.byMonth.length);
    expect(w.metrics.find((m) => m.key === "estimated_app_time")?.kind).toBe("derived");
  });
});
