/**
 * Export instructions as data (PRD §5): Meta's interface changes, so the copy
 * lives here and can be edited without touching components.
 */

export const EXPORT_GUIDE_UPDATED = "December 2026";

export type Platform = "ios" | "android" | "web";

export interface GuideStep {
  title: string;
  body: string;
  /** Tap/click path rendered as breadcrumb chips. */
  path?: string[];
}

const OPEN_META: GuideStep = {
  title: "Open Meta Account",
  body: "Go to your profile and tap the ☰ menu in the top-right corner. In Settings and activity, tap Meta Account (it sits right at the top, under Your account).",
  path: ["Profile", "☰", "Meta Account"],
};

const FIND_EXPORT: GuideStep = {
  title: "Find Export your information",
  body: "Tap Your information and permissions, then Export your information, then the blue Create export button.",
  path: ["Your information and permissions", "Export your information", "Create export"],
};

const PICK_ACCOUNT: GuideStep = {
  title: "Choose your account, then Export to device",
  body: "Pick the Instagram account you want a Wrapped for. When asked where to send it, choose Export to device.",
  path: ["Your Instagram account", "Export to device"],
};

const SETTINGS: GuideStep = {
  title: "Switch the format to JSON",
  body: "On Confirm your export, leave Customise information on All available information and set Date range to Last year (or All time). Then change Format from HTML to JSON, set Media quality to Low and tap Start export. We only read the JSON, so low quality keeps the file small.",
  path: ["Last year", "Format: JSON", "Media quality: Low", "Start export"],
};

const STEPS = [OPEN_META, FIND_EXPORT, PICK_ACCOUNT, SETTINGS];

export const EXPORT_GUIDES: Record<Platform, { label: string; intro: string; steps: GuideStep[]; outro: string }> = {
  ios: {
    label: "iPhone",
    intro: "In the Instagram app on your iPhone or iPad.",
    steps: STEPS,
    outro:
      "Meta sends you a notification when it’s ready, usually within minutes to a few days. Go back to Export your information, tap Download under Available downloads, save the ZIP to Files and pick it here. You get four days to download it.",
  },
  android: {
    label: "Android",
    intro: "In the Instagram app on your Android phone or tablet.",
    steps: STEPS,
    outro:
      "Meta sends you a notification when it’s ready, usually within minutes to a few days. Go back to Export your information and tap Download under Available downloads. The ZIP lands in your Downloads folder, so pick it here. You get four days to download it.",
  },
  web: {
    label: "Web",
    intro: "On instagram.com in any desktop or mobile browser. Usually the easiest route for big accounts.",
    steps: [
      {
        title: "Open Meta Account",
        body: "On instagram.com click More (☰) in the bottom-left, then Settings, then Meta Account.",
        path: ["More ☰", "Settings", "Meta Account"],
      },
      FIND_EXPORT,
      PICK_ACCOUNT,
      SETTINGS,
    ],
    outro:
      "You’ll get a notification when it’s ready. Download it from Export your information under Available downloads (you have four days) and drop the ZIP here. Don’t unzip it.",
  },
};

export const RECOMMENDED_CATEGORIES = [
  "Likes",
  "Comments",
  "Saved",
  "Followers and following",
  "Content",
  "Story interactions",
  "Recent searches",
  "Ads information (videos watched, posts viewed)",
];

export const NOT_NEEDED = "Messages. Include them to see who you chat with most. We only count them, we never read them.";
