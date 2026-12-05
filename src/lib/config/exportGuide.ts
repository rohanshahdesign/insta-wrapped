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

const SHARED_SETTINGS: GuideStep = {
  title: "Set it to JSON, all time",
  body: "Choose “Download to device”, then set Date range → All time, Format → JSON, Media quality → Low. We only read the JSON metadata, so low quality keeps the file small.",
  path: ["Download to device", "All time", "JSON", "Low quality", "Create files"],
};

export const EXPORT_GUIDES: Record<Platform, { label: string; intro: string; steps: GuideStep[]; outro: string }> = {
  ios: {
    label: "iPhone",
    intro: "In the Instagram app on your iPhone or iPad.",
    steps: [
      {
        title: "Open Accounts Center",
        body: "Go to your profile, tap the ☰ menu in the top-right corner, then tap Accounts Center.",
        path: ["Profile", "☰", "Accounts Center"],
      },
      {
        title: "Find “Download your information”",
        body: "Tap Your information and permissions, then Download your information, then Download or transfer information.",
        path: ["Your information and permissions", "Download your information"],
      },
      {
        title: "Pick your Instagram profile",
        body: "Select the Instagram account, then choose “All available information” — or “Some of your information” and tick the categories listed below.",
      },
      SHARED_SETTINGS,
    ],
    outro:
      "Meta notifies you when it’s ready (minutes to a few days). Open Download your information → the download, save the ZIP to Files, then pick it here. Large exports are easier on a computer.",
  },
  android: {
    label: "Android",
    intro: "In the Instagram app on your Android phone or tablet.",
    steps: [
      {
        title: "Open Accounts Center",
        body: "Go to your profile, tap the ☰ menu in the top-right corner, then tap Accounts Center.",
        path: ["Profile", "☰", "Accounts Center"],
      },
      {
        title: "Find “Download your information”",
        body: "Tap Your information and permissions, then Download your information, then Download or transfer information.",
        path: ["Your information and permissions", "Download your information"],
      },
      {
        title: "Pick your Instagram profile",
        body: "Select the Instagram account, then choose “All available information” — or “Some of your information” and tick the categories listed below.",
      },
      SHARED_SETTINGS,
    ],
    outro:
      "Meta notifies you when it’s ready (minutes to a few days). Download it from the same screen — it lands in your Downloads folder — then pick the ZIP here. Large exports are easier on a computer.",
  },
  web: {
    label: "Web",
    intro: "On instagram.com in any desktop or mobile browser — usually the easiest route for big accounts.",
    steps: [
      {
        title: "Open Accounts Center",
        body: "On instagram.com click More (☰) in the bottom-left, then Settings, then Accounts Center. Or go straight to accountscenter.instagram.com.",
        path: ["More ☰", "Settings", "Accounts Center"],
      },
      {
        title: "Find “Download your information”",
        body: "Click Your information and permissions, then Download your information, then Download or transfer information.",
        path: ["Your information and permissions", "Download your information"],
      },
      {
        title: "Pick your Instagram profile",
        body: "Select the Instagram account, then choose “All available information” — or “Some of your information” and tick the categories listed below.",
      },
      SHARED_SETTINGS,
    ],
    outro:
      "You’ll get an email when it’s ready. Download it from Download your information → Available downloads (links expire after a few days) and drop the ZIP here — don’t unzip it.",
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

export const NOT_NEEDED = "Messages — we never open them, so feel free to leave them out.";
