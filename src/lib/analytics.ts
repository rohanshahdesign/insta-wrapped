/**
 * Product analytics (PostHog), privacy first.
 *
 * What we send: which screens people reach and which buttons they press,
 * with coarse, non-identifying properties (card ids, counts in buckets,
 * which kinds of data were found). What we never send: anything from the
 * Instagram export itself (usernames, captions, messages, exact numbers),
 * page text, or screen recordings. Autocapture, session replay, heatmaps
 * and surveys are all off, and no cookies are set (localStorage only).
 */
import posthog from "posthog-js";

// The project token is a public, write-only client key, safe to ship.
const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "phc_orY9mAPecD88baFEt3mTZPtkspBZTbuhQrJqqYgNbe6Q";
// Events go through our own domain (/ingest, see vercel.json) so ad blockers
// don't drop them. Switch both to "eu" if the project lives on eu.posthog.com.
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "/ingest";
const UI_HOST = process.env.NEXT_PUBLIC_POSTHOG_UI_HOST ?? "https://us.posthog.com";

let started = false;
let debug = false;

function isLocal() {
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0" || h.endsWith(".local");
}

export function initAnalytics() {
  if (started || typeof window === "undefined" || !KEY) return;
  // Keep local development and automated checks out of the numbers.
  if (isLocal() && !window.location.search.includes("ph_debug")) return;
  started = true;
  debug = window.location.search.includes("ph_debug");
  posthog.init(KEY, {
    api_host: HOST,
    ui_host: UI_HOST,
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: false,
    rageclick: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_exceptions: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    mask_all_text: true,
    mask_all_element_attributes: true,
    persistence: "localStorage",
    person_profiles: "identified_only",
    save_referrer: true,
  });
}

type Props = Record<string, string | number | boolean | null | undefined | string[]>;

export function track(event: string, props?: Props) {
  initAnalytics();
  if (!started) return;
  try {
    if (debug) console.debug("[analytics]", event, JSON.stringify(props ?? {}));
    posthog.capture(event, props);
  } catch {
    // Analytics must never break the app.
  }
}

/** Attach properties to every later event in this visit (e.g. is_demo). */
export function setContext(props: Props) {
  initAnalytics();
  if (!started) return;
  posthog.register(props);
}

/** Coarse ranges, so no exact personal numbers leave the device. */
export function bucket(n: number, edges: number[] = [0, 10, 100, 500, 1000, 5000, 10000, 50000]): string {
  if (n <= 0) return "0";
  for (let i = 1; i < edges.length; i++) if (n < edges[i]) return `${edges[i - 1]}-${edges[i] - 1}`;
  return `${edges[edges.length - 1]}+`;
}

/** Map an upload error to a short, stable reason (no file names). */
export function uploadErrorReason(message: string, hint = ""): string {
  const m = `${message} ${hint}`.toLowerCase();
  if (m.includes("html format")) return "html_format";
  if (m.includes("isn’t a zip")) return "not_zip";
  if (m.includes("larger than") || m.includes("too large")) return "too_large";
  if (m.includes("password")) return "encrypted";
  if (m.includes("stop early")) return "truncated";
  if (m.includes("doesn’t look like an instagram")) return "not_instagram";
  if (m.includes("no timestamped activity")) return "no_activity";
  if (m.includes("couldn’t find any data files")) return "no_data_files";
  if (m.includes("no file selected")) return "no_file";
  if (m.includes("couldn’t read this file")) return "unreadable";
  return "other";
}
