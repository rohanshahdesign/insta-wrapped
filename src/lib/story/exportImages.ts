import { SITE_URL } from "@/lib/config/site";
/**
 * Image export (pipeline step 12). Cards are rendered in the DOM at 360×640
 * and rasterised at 3× → 1080×1920, the native Stories size. Runs locally.
 */
import { toBlob } from "html-to-image";
import { IN_APP_HINT, inAppBrowser, showSaveSheet } from "@/lib/inApp";
import { zipSync } from "fflate";

export const EXPORT_PIXEL_RATIO = 3;

export async function cardToPng(node: HTMLElement): Promise<Blob> {
  if (typeof document !== "undefined" && "fonts" in document) await document.fonts.ready;
  const opts = { pixelRatio: EXPORT_PIXEL_RATIO, width: 360, height: 640, cacheBust: true };
  // First pass warms html-to-image's font/image embedding cache (Safari needs it).
  await toBlob(node, opts).catch(() => null);
  const blob = await toBlob(node, opts);
  if (!blob) throw new Error("Couldn’t render this card.");
  return blob;
}

/**
 * Saves a file. In Instagram's and similar in-app browsers a blob: download
 * fails, so a PNG opens full-screen to long-press instead and anything else
 * gets a note to open the page in a real browser.
 */
export function downloadBlob(blob: Blob, filename: string): "downloaded" | "sheet" {
  const app = inAppBrowser();
  if (app) {
    if (blob.type === "image/png") {
      showSaveSheet({ image: blob, title: "Long-press to save", body: `Press and hold the card, then tap Save. ${app}'s browser can't download files directly.` });
    } else {
      showSaveSheet({ title: `Open in your browser to download`, body: `${app}'s browser can't save this file. ${IN_APP_HINT} Or save cards one at a time from the story.` });
    }
    return "sheet";
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}

export async function zipPngs(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) entries[f.name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  const zipped = zipSync(entries);
  return new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" });
}

/** Native share sheet with the image when supported (mobile Safari/Chrome). */
export async function shareOrDownload(blob: Blob, filename: string): Promise<"shared" | "downloaded" | "cancelled" | "sheet"> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "My Instagram Wrapped", text: `Make yours at ${SITE_URL}` });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  return downloadBlob(blob, filename);
}

export function redactUsername(u: string): string {
  if (!u) return u;
  return u[0] + "•".repeat(Math.max(3, Math.min(7, u.length - 1)));
}
