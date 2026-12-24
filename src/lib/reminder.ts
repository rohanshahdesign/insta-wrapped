import { SITE_URL } from "./config/site";
import { IN_APP_HINT, inAppBrowser, showSaveSheet } from "./inApp";

/**
 * "Come back tomorrow" calendar reminder. No sign-in and nothing sent to us:
 * Google gets a pre-filled "new event" link, everything else gets an .ics file.
 */
const LINK = `${SITE_URL}?utm_source=reminder&utm_medium=calendar`;
const TITLE = "Get my Insta Wrapped";
const DETAILS = [
  "Your Instagram export should be ready by now.",
  "",
  "1. In Instagram: Settings > Accounts Center > Your information and permissions > Export your information > Download.",
  "2. Open Insta Wrapped and drop the ZIP file in (keep it zipped):",
  LINK,
  "",
  "Not ready yet? Meta can take up to a few days. The download link lasts four days.",
].join("\n");

/** Tomorrow at 7 PM local time, 15 minutes long. */
function slot(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 19, 0, 0);
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  return { start, end };
}

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function googleCalendarUrl(now?: Date): string {
  const { start, end } = slot(now);
  const q = { action: "TEMPLATE", text: TITLE, dates: `${utc(start)}/${utc(end)}`, details: DETAILS };
  const qs = Object.entries(q)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `https://calendar.google.com/calendar/render?${qs}`;
}

const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

export function icsFile(now = new Date()): string {
  const { start, end } = slot(now);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Insta Wrapped//Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${now.getTime()}-${Math.random().toString(36).slice(2)}@insta-wrapped`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${icsEscape(TITLE)}`,
    `DESCRIPTION:${icsEscape(DETAILS)}`,
    `URL:${LINK}`,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(TITLE)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Returns false when the file can't be saved here (in-app browsers), after telling the user why. */
export function downloadIcs(): boolean {
  const app = inAppBrowser();
  if (app) {
    showSaveSheet({ title: "Use Google Calendar here", body: `${app}'s browser can't add calendar files. Tap Google Calendar instead, or ${IN_APP_HINT.charAt(0).toLowerCase()}${IN_APP_HINT.slice(1)}` });
    return false;
  }
  const url = URL.createObjectURL(new Blob([icsFile()], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "insta-wrapped-reminder.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
