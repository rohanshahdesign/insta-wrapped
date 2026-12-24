/**
 * Instagram, Facebook, Threads and similar apps open links in their own
 * built-in browser. Those browsers can't save files from blob: URLs (they
 * request the blob's id from our server and get a 404 instead), and some
 * block file pickers. Detect them so we can offer something that works.
 */
export function inAppBrowser(): string | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent || "";
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/Barcelona|Threads/i.test(ua)) return "Threads";
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return "Facebook";
  if (/Snapchat/i.test(ua)) return "Snapchat";
  if (/\bLine\//i.test(ua)) return "LINE";
  return null;
}

const OPEN_HINT = "Tap ⋯ (top right) → Open in browser to use Chrome or Safari.";

/**
 * A full-screen sheet for in-app browsers: shows a saved card as a plain
 * image people can long-press to save, or a short note when there's nothing
 * to long-press (a ZIP or a calendar file). Plain DOM so it works from any
 * caller without React state.
 */
export function showSaveSheet(opts: { image?: Blob; title: string; body: string }) {
  if (typeof document === "undefined") return;
  document.getElementById("iab-sheet")?.remove();
  const sheet = document.createElement("div");
  sheet.id = "iab-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", opts.title);
  sheet.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:rgba(6,6,8,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;color:#f2eadc;font:15px/1.45 system-ui,sans-serif;-webkit-user-select:none;user-select:none";

  const title = document.createElement("strong");
  title.textContent = opts.title;
  title.style.cssText = "font-size:18px";
  const body = document.createElement("p");
  body.textContent = opts.body;
  body.style.cssText = "margin:0;max-width:320px;opacity:.8";

  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Done";
  close.style.cssText =
    "margin-top:4px;padding:12px 28px;border-radius:999px;border:0;background:#f2eadc;color:#111;font:600 15px system-ui,sans-serif;cursor:pointer";
  close.onclick = () => sheet.remove();

  if (opts.image) {
    const img = document.createElement("img");
    img.alt = "Your Wrapped card";
    // -webkit-touch-callout keeps the iOS long-press menu (Save to Photos) available.
    img.style.cssText =
      "max-width:min(78vw,360px);max-height:62vh;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.6);-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto";
    // A data: URL, not a blob: URL. In-app browsers handle data: images reliably.
    const reader = new FileReader();
    reader.onload = () => {
      img.src = String(reader.result);
    };
    reader.readAsDataURL(opts.image);
    sheet.append(title, img, body, close);
  } else {
    sheet.append(title, body, close);
  }
  document.body.appendChild(sheet);
}

export const IN_APP_HINT = OPEN_HINT;
