/**
 * Deterministic synthetic Instagram export, shaped like real JSON exports.
 * Used by the "Try the demo" button, the sample-ZIP script and the tests.
 * All accounts are invented.
 */
import { zipSync, strToU8 } from "fflate";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CREATORS = [
  "plantdad.studio", "midnight.ramen", "kiko.draws", "the.slow.lens", "beatsbyjuno",
  "moss.and.mortar", "sundaysourdough", "tiny.archive", "nora.moves", "ferment.club",
  "studio.halcyon", "late.train.photo", "grainy.days", "aiko.ceramics", "field.notes.co",
  "cosmo.cats", "the.daily.walk", "low.tide.surf", "paper.moon.press", "chef.otto",
  "velvet.typeface", "hilltop.runners", "orbit.records", "lumen.lab", "pocket.garden",
  "quiet.hours", "salt.and.pine", "neon.diner", "bookish.ben", "dune.vintage",
  "maple.loops", "harbor.hound", "sketch.a.day", "risograph.rita", "urban.botany",
];

/** Weighted preference: a few favourites dominate, long tail after. */
function pickCreator(r: () => number) {
  const i = Math.floor(Math.pow(r(), 2.2) * CREATORS.length);
  return CREATORS[Math.min(i, CREATORS.length - 1)];
}

/** Hour distribution: evenings heavy, a real late-night tail. */
const HOUR_WEIGHTS = [5, 4, 3, 1.5, 0.6, 0.3, 0.5, 1.5, 2.5, 2.5, 2.4, 2.6, 3.5, 3, 2.6, 2.8, 3.2, 3.8, 4.6, 5.6, 6.5, 7.4, 7.8, 6.6];
const HW_TOTAL = HOUR_WEIGHTS.reduce((a, b) => a + b, 0);
function pickHour(r: () => number) {
  let x = r() * HW_TOTAL;
  for (let h = 0; h < 24; h++) {
    x -= HOUR_WEIGHTS[h];
    if (x <= 0) return h;
  }
  return 21;
}

/** Month seasonality for a year. */
const MONTH_WEIGHTS = [0.8, 0.75, 0.85, 0.9, 1.0, 1.15, 1.35, 1.25, 0.95, 1.0, 1.1, 1.3];

export interface SampleOptions {
  year?: number;
  seed?: number;
  /** Last timestamp in the export (defaults to Dec 4 of `year`). */
  exportedAt?: number;
  /** Local UTC offset in hours used to shape "local" hour patterns. */
  utcOffsetHours?: number;
  includeWatchHistory?: boolean;
}

export function buildSampleExport(opts: SampleOptions = {}): Record<string, unknown> {
  const year = opts.year ?? 2026;
  const r = mulberry32(opts.seed ?? 20261205);
  const off = (opts.utcOffsetHours ?? -5) * 3600;
  const exportedAt = opts.exportedAt ?? Date.UTC(year, 11, 4, 22) / 1000;

  const randomTs = (y: number): number => {
    for (let attempt = 0; attempt < 50; attempt++) {
      const t = drawTs(y);
      if (t < exportedAt - 60) return t;
    }
    return exportedAt - 3600 - Math.floor(r() * 86400 * 30);
  };
  const drawTs = (y: number) => {
    let m = 0;
    let x = r() * MONTH_WEIGHTS.reduce((a, b) => a + b, 0);
    for (; m < 11; m++) {
      x -= MONTH_WEIGHTS[m];
      if (x <= 0) break;
    }
    const daysIn = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const d = 1 + Math.floor(r() * daysIn);
    const h = pickHour(r);
    const localSec = Date.UTC(y, m, d, h, Math.floor(r() * 60), Math.floor(r() * 60)) / 1000;
    return localSec - off;
  };
  const series = (n: number, years: number[]) =>
    Array.from({ length: n }, () => randomTs(years[Math.floor(r() * years.length)])).sort((a, b) => b - a);
  const postUrl = () => `https://www.instagram.com/p/${Math.floor(r() * 36 ** 8).toString(36).toUpperCase()}/`;

  const files: Record<string, unknown> = {};

  files["your_instagram_activity/likes/liked_posts.json"] = {
    likes_media_likes: series(4100, [year, year, year, year - 1]).map((t) => ({
      title: pickCreator(r),
      string_list_data: [{ href: postUrl(), value: "ð\u009f\u0091\u008d", timestamp: t }],
    })),
  };
  files["your_instagram_activity/likes/liked_comments.json"] = {
    likes_comment_likes: series(380, [year, year - 1]).map((t) => ({
      title: pickCreator(r),
      string_list_data: [{ href: postUrl(), value: "ð\u009f\u0091\u008d", timestamp: t }],
    })),
  };
  files["your_instagram_activity/comments/post_comments_1.json"] = series(260, [year, year, year - 1]).map((t) => ({
    string_map_data: {
      Comment: { value: "this is so good ð\u009f\u0094¥" },
      "Media Owner": { value: pickCreator(r) },
      Time: { timestamp: t },
    },
  }));
  files["your_instagram_activity/comments/reels_comments.json"] = {
    comments_reels_comments: series(90, [year]).map((t) => ({
      string_map_data: {
        Comment: { value: "wait what" },
        "Media Owner": { value: pickCreator(r) },
        Time: { timestamp: t },
      },
    })),
  };
  files["your_instagram_activity/saved/saved_posts.json"] = {
    saved_saved_media: series(720, [year, year, year - 1, year - 2, year - 3]).map((t) => ({
      title: pickCreator(r),
      string_map_data: { "Saved on": { href: postUrl(), timestamp: t } },
    })),
  };
  const story = (n: number) =>
    series(n, [year, year - 1]).map((t) => ({
      title: pickCreator(r),
      string_list_data: [{ timestamp: t }],
    }));
  files["your_instagram_activity/story_sticker_interactions/story_likes.json"] = {
    story_activities_story_likes: story(540),
  };
  files["your_instagram_activity/story_sticker_interactions/polls.json"] = {
    story_activities_polls: story(64),
  };
  files["your_instagram_activity/story_sticker_interactions/emoji_sliders.json"] = {
    story_activities_emoji_sliders: story(38),
  };

  const following = [...CREATORS, "jamie.k", "alex.r.photo", "priya.codes", "sam.in.sf", "theo.bakes"].map((u, i) => ({
    title: u,
    string_list_data: [
      { href: `https://www.instagram.com/_u/${u}`, timestamp: randomTs(i % 3 === 0 ? year : year - 1 - (i % 4)) },
    ],
  }));
  files["connections/followers_and_following/following.json"] = { relationships_following: following };
  files["connections/followers_and_following/followers_1.json"] = Array.from({ length: 310 }, (_, i) => ({
    title: "",
    media_list_data: [],
    string_list_data: [
      { href: `https://www.instagram.com/friend_${i}`, value: `friend_${i}`, timestamp: randomTs(year - (i % 5)) },
    ],
  }));

  files["your_instagram_activity/content/posts_1.json"] = series(24, [year, year - 1]).map((t) => ({
    media: [{ uri: `media/posts/${t}.jpg`, creation_timestamp: t, title: "" }],
    title: "",
    creation_timestamp: t,
  }));
  files["your_instagram_activity/content/reels.json"] = {
    ig_reels_media: series(9, [year]).map((t) => ({
      media: [{ uri: `media/reels/${t}.mp4`, creation_timestamp: t, title: "" }],
    })),
  };
  files["your_instagram_activity/content/stories.json"] = {
    ig_stories: series(140, [year]).map((t) => ({ uri: `media/stories/${t}.mp4`, creation_timestamp: t, title: "" })),
  };
  files["logged_information/recent_searches/account_searches.json"] = {
    searches_user: series(60, [year]).map((t) => ({
      title: "",
      string_map_data: { Search: { value: pickCreator(r) }, Time: { timestamp: t } },
    })),
  };

  if (opts.includeWatchHistory !== false) {
    // Watch history usually covers a recent window only (~6 weeks here),
    // made of bursts: realistic "sessions" of closely spaced records.
    const watched: { string_map_data: Record<string, { value?: string; timestamp?: number }> }[] = [];
    const viewed: typeof watched = [];
    const windowStart = exportedAt - 44 * 86400;
    for (let day = 0; day < 44; day++) {
      const sessions = 1 + Math.floor(r() * 4);
      for (let s = 0; s < sessions; s++) {
        const h = pickHour(r);
        let t = windowStart + day * 86400 + h * 3600 - off + Math.floor(r() * 3600);
        const burst = 3 + Math.floor(Math.pow(r(), 1.6) * 55);
        for (let k = 0; k < burst && t < exportedAt; k++) {
          watched.push({
            string_map_data: { Author: { value: pickCreator(r) }, Time: { timestamp: t } },
          });
          if (r() < 0.25) viewed.push({ string_map_data: { Author: { value: pickCreator(r) }, Time: { timestamp: t + 5 } } });
          t += 8 + Math.floor(r() * 50);
        }
      }
    }
    files["ads_information/ads_and_topics/videos_watched.json"] = {
      impressions_history_videos_watched: watched.reverse(),
    };
    files["ads_information/ads_and_topics/posts_viewed.json"] = {
      impressions_history_posts_viewed: viewed.reverse(),
    };
  }

  // Present in real exports; must never be opened.
  files["your_instagram_activity/messages/inbox/friend_123/message_1.json"] = {
    participants: [{ name: "Friend" }],
    messages: [{ sender_name: "Friend", timestamp_ms: exportedAt * 1000, content: "PRIVATE: must never be parsed" }],
  };
  // 1:1 chats (only opened when the user opts in to counting DMs).
  const yearStart = Date.UTC(year, 0, 1);
  const span = exportedAt * 1000 - yearStart;
  const chats = [
    ["kikodraws", "Kiko", 900, 0.6],
    ["midnightramen", "Ramen Club", 240, 0.3],
    ["tara", "Tara M", 520, 0.45],
    ["dev", "Dev", 310, 0.5],
    ["mum", "Mum", 160, 0.35],
    ["sam", "Sam", 70, 0.55],
  ] as const;
  chats.forEach(([folder, name, n, mine], t) => {
    files[`your_instagram_activity/messages/inbox/${folder}_${t + 1}0001/message_1.json`] = {
      participants: [{ name }, { name: "You" }],
      messages: Array.from({ length: n }, (_, i) => {
        const fromMe = ((i * 37 + t * 11) % 100) / 100 < mine;
        return {
          sender_name: fromMe ? "You" : name,
          timestamp_ms: Math.round(yearStart + (span * (n - i)) / (n + 1) + ((i * 7919) % 3600) * 1000),
          ...(i % 7 === 3 ? { share: { link: "https://www.instagram.com/reel/sample/" } } : { content: "(sample message)" }),
        };
      }),
    };
  });
  files["personal_information/personal_information/personal_information.json"] = {
    profile_user: [{ string_map_data: { Email: { value: "someone@example.com" } } }],
  };
  return files;
}

export function buildSampleZip(opts: SampleOptions = {}): Uint8Array {
  const files = buildSampleExport(opts);
  const entries: Record<string, Uint8Array> = {};
  for (const [path, data] of Object.entries(files)) {
    entries[`instagram-demo_user-${opts.year ?? 2026}-12-04/${path}`] = strToU8(JSON.stringify(data));
  }
  entries[`instagram-demo_user-${opts.year ?? 2026}-12-04/media/posts/placeholder.jpg`] = new Uint8Array([0xff, 0xd8, 0xff]);
  return zipSync(entries, { level: 6 });
}
