import { describe, expect, it } from "vitest";
import { classifyJson, extractRecords, normalizeTimestamp } from "@/lib/ingest/extract";
import { fixMojibake } from "@/lib/ingest/text";

describe("timestamps", () => {
  it("accepts seconds and milliseconds, rejects junk", () => {
    expect(normalizeTimestamp(1700000000)).toBe(1700000000000);
    expect(normalizeTimestamp(1700000000123)).toBe(1700000000123);
    expect(normalizeTimestamp(0)).toBeNull();
    expect(normalizeTimestamp(946684800)).toBeNull(); // 2000, before Instagram
    expect(normalizeTimestamp("abc")).toBeNull();
  });
});

describe("text", () => {
  it("repairs Latin-1 mojibake", () => {
    expect(fixMojibake("cafÃ©")).toBe("café");
    expect(fixMojibake("plain")).toBe("plain");
  });
});

describe("classification", () => {
  it("detects categories by top-level key regardless of path", () => {
    const c = classifyJson("weird/place/file.json", { likes_media_likes: [] });
    expect(c[0].def.key).toBe("likes_posts");
  });

  it("detects array-rooted comment files by field signature", () => {
    const c = classifyJson("x/unknown.json", [
      { string_map_data: { Comment: { value: "hi" }, "Media Owner": { value: "a.b" }, Time: { timestamp: 1700000000 } } },
    ]);
    expect(c[0].def.key).toBe("comments");
  });

  it("detects story interaction sub-kinds by prefix", () => {
    const c = classifyJson("x.json", { story_activities_polls: [{ title: "a", string_list_data: [{ timestamp: 1700000000 }] }] });
    expect(c[0].def.key).toBe("story_interactions");
    expect(c[0].subKind).toBe("polls");
  });

  it("ignores unrelated json", () => {
    expect(classifyJson("x/settings.json", { some_setting: true })).toEqual([]);
  });
});

describe("extraction", () => {
  const def = (k: string) => classifyJson("x.json", { [k]: [] })[0].def;

  it("reads likes (title = owner)", () => {
    const [r] = extractRecords(def("likes_media_likes"), {
      title: "Kiko.Draws",
      string_list_data: [{ href: "https://www.instagram.com/p/X/", value: "👍", timestamp: 1700000000 }],
    });
    expect(r.username).toBe("kiko.draws");
    expect(r.timestamp).toBe(1700000000000);
  });

  it("reads followers (value = username)", () => {
    const d = classifyJson("connections/followers_and_following/followers_1.json", [
      { title: "", string_list_data: [{ href: "https://www.instagram.com/sam", value: "sam", timestamp: 1700000000 }] },
    ])[0].def;
    expect(d.key).toBe("followers");
    const [r] = extractRecords(d, { title: "", string_list_data: [{ value: "sam", timestamp: 1700000000 }] });
    expect(r.username).toBe("sam");
  });

  it("reads 2024+ label_values records", () => {
    const [r] = extractRecords(def("likes_media_likes"), {
      timestamp: 1700000000,
      label_values: [
        { label: "URL", value: "https://www.instagram.com/p/abc/", href: "https://www.instagram.com/p/abc/" },
        { label: "Owner", dict: [{ dict: [{ label: "Username", value: "nora.moves" }] }] },
      ],
    });
    expect(r.username).toBe("nora.moves");
    expect(r.timestamp).toBe(1700000000000);
  });

  it("reads own content creation timestamps", () => {
    const d = classifyJson("your_instagram_activity/content/posts_1.json", [
      { media: [{ uri: "a.jpg", creation_timestamp: 1700000000 }] },
    ])[0].def;
    expect(d.key).toBe("own_posts");
    const [r] = extractRecords(d, { media: [{ uri: "a.jpg", creation_timestamp: 1700000000 }] });
    expect(r.timestamp).toBe(1700000000000);
  });
});
