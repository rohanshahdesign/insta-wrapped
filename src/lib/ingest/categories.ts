import type { CategoryKey, EventType } from "../types";

export interface CategoryDef {
  key: CategoryKey;
  label: string;
  description: string;
  eventType: EventType;
  /** Top-level JSON keys that identify this category (content-based detection). */
  rootKeys: string[];
  /** Prefixes of top-level keys (e.g. story_activities_*). */
  rootKeyPrefixes?: string[];
  /** Path hints for files whose root is a bare array. */
  pathPatterns: RegExp[];
  /** Fields inside string_map_data that identify the record shape. */
  mapFieldSignature?: string[];
  /** Which field names hold the "other account" for this category. */
  usernameFields: string[];
  /** Field names (string_map_data keys) that hold the event's timestamp, in priority order. */
  timeFields: string[];
}

/**
 * What each category adds to the Wrapped, for the "missing data" tip shown
 * after upload. Categories not listed here are left out of the tip.
 */
export const MISSING_TIPS: Partial<Record<CategoryKey, string>> = {
  likes_posts: "Your big number, busiest month and inner circle",
  saved: "The saved posts card",
  watch_videos: "The Reels and doomscroll cards",
  story_interactions: "Story reactions in your inner circle and busiest month",
  comments: "Comments in your inner circle and personality",
  likes_comments: "A fuller count of everything you did",
  posts_viewed: "A better time on Instagram estimate",
  following: "Your first follow of the year",
  searches: "A better time on Instagram estimate",
};

export const CATEGORIES: CategoryDef[] = [
  {
    key: "likes_posts",
    label: "Liked posts",
    description: "Posts and Reels you liked",
    eventType: "like",
    rootKeys: ["likes_media_likes"],
    pathPatterns: [/likes\/liked_posts(_\d+)?\.json$/],
    usernameFields: ["Owner", "Username", "Media Owner"],
    timeFields: [],
  },
  {
    key: "likes_comments",
    label: "Liked comments",
    description: "Comments you liked",
    eventType: "comment_like",
    rootKeys: ["likes_comment_likes"],
    pathPatterns: [/likes\/liked_comments(_\d+)?\.json$/],
    usernameFields: ["Owner", "Username"],
    timeFields: [],
  },
  {
    key: "comments",
    label: "Comments",
    description: "Comments you wrote on posts and Reels",
    eventType: "comment",
    rootKeys: ["comments_reels_comments", "comments_media_comments", "comments_story_comments"],
    pathPatterns: [/comments\/[a-z_]*comments(_\d+)?\.json$/],
    mapFieldSignature: ["Comment"],
    usernameFields: ["Media Owner", "Owner", "Username"],
    timeFields: ["Time"],
  },
  {
    key: "saved",
    label: "Saved posts",
    description: "Posts and Reels you saved",
    eventType: "save",
    rootKeys: ["saved_saved_media"],
    pathPatterns: [/saved\/saved_posts(_\d+)?\.json$/],
    mapFieldSignature: ["Saved on"],
    usernameFields: ["Owner", "Username"],
    timeFields: ["Saved on", "Time"],
  },
  {
    key: "following",
    label: "Following",
    description: "Accounts you follow, with the date you followed them",
    eventType: "follow",
    rootKeys: ["relationships_following"],
    pathPatterns: [/followers_and_following\/following(_\d+)?\.json$/],
    usernameFields: [],
    timeFields: [],
  },
  {
    key: "followers",
    label: "Followers",
    description: "Accounts that follow you",
    eventType: "follower",
    rootKeys: ["relationships_followers"],
    pathPatterns: [/followers_and_following\/followers(_\d+)?\.json$/],
    usernameFields: [],
    timeFields: [],
  },
  {
    key: "story_interactions",
    label: "Story reactions",
    description: "Story likes, poll votes, quiz answers, sliders and questions",
    eventType: "story_interaction",
    rootKeys: [],
    rootKeyPrefixes: ["story_activities_"],
    pathPatterns: [/story_(sticker_)?interactions\/[a-z_]+\.json$/],
    usernameFields: ["Owner", "Username"],
    timeFields: ["Time"],
  },
  {
    key: "searches",
    label: "Searches",
    description: "Things you searched for recently",
    eventType: "search",
    rootKeys: ["searches_user", "searches_keyword", "searches_hashtag", "searches_place"],
    pathPatterns: [/recent_searches\/[a-z_]+\.json$/],
    usernameFields: [],
    timeFields: ["Time", "Date"],
  },
  {
    key: "watch_videos",
    label: "Videos & Reels watched",
    description: "Reels and videos you watched, usually only the last few weeks",
    eventType: "watch",
    rootKeys: ["impressions_history_videos_watched", "impressions_history_reels_watched"],
    pathPatterns: [/videos_watched\.json$/, /reels_watched\.json$/],
    usernameFields: ["Author", "Owner", "Username"],
    timeFields: ["Time"],
  },
  {
    key: "posts_viewed",
    label: "Posts viewed",
    description: "Posts you saw, usually only the last few weeks",
    eventType: "post_view",
    rootKeys: ["impressions_history_posts_viewed"],
    pathPatterns: [/posts_viewed\.json$/],
    usernameFields: ["Author", "Owner", "Username"],
    timeFields: ["Time"],
  },
  {
    key: "own_posts",
    label: "Your posts",
    description: "Posts you shared",
    eventType: "post_created",
    rootKeys: ["ig_posts"],
    pathPatterns: [/content\/posts_\d+\.json$/, /media\/posts_\d+\.json$/],
    usernameFields: [],
    timeFields: [],
  },
  {
    key: "own_reels",
    label: "Your Reels",
    description: "Reels you shared",
    eventType: "reel_created",
    rootKeys: ["ig_reels_media"],
    pathPatterns: [/content\/reels(_\d+)?\.json$/],
    usernameFields: [],
    timeFields: [],
  },
  {
    key: "own_stories",
    label: "Your stories",
    description: "Stories you shared",
    eventType: "story_created",
    rootKeys: ["ig_stories"],
    pathPatterns: [/content\/stories(_\d+)?\.json$/],
    usernameFields: [],
    timeFields: [],
  },
];

export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<
  CategoryKey,
  CategoryDef
>;

/**
 * Paths we never decompress. Messages are explicitly out of scope for the MVP
 * (PRD §10, §13); personal and login information is not needed for a recap.
 */
export const EXCLUDED_PATH_PATTERNS: RegExp[] = [
  /(^|\/)messages\//,
  /(^|\/)personal_information\//,
  /(^|\/)security_and_login_information\//,
  /(^|\/)login_and_profile_creation\//,
  /(^|\/)logged_information\/(?!recent_searches\/)/,
  /(^|\/)contacts\//,
  /(^|\/)monetization\//,
  /(^|\/)payments?\//,
];

export function isExcludedPath(path: string): boolean {
  return EXCLUDED_PATH_PATTERNS.some((re) => re.test(path.toLowerCase()));
}

export function isMessagesPath(path: string): boolean {
  return /(^|\/)messages\//.test(path.toLowerCase());
}

/** Folder names that mark an archive as an Instagram export. */
export const EXPORT_MARKERS = [
  "your_instagram_activity/",
  "connections/",
  "ads_information/",
  "logged_information/",
  "personal_information/",
  "preferences/",
  "security_and_login_information/",
  "media/",
  "content/",
  "followers_and_following/",
];
