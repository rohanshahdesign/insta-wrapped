import { SITE_URL } from "@/lib/config/site";
/**
 * Image export (pipeline step 12). Cards are rendered in the DOM at 360×640
 * and rasterised at 3× → 1080×1920, the native Stories size. Runs locally.
 */
import { toBlob } from "html-to-image";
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

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function zipPngs(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) entries[f.name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  const zipped = zipSync(entries);
  return new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" });
}

/** Native share sheet with the image when supported (mobile Safari/Chrome). */
export async function shareOrDownload(blob: Blob, filename: string): Promise<"shared" | "downloaded" | "cancelled"> {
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
  downloadBlob(blob, filename);
  return "downloaded";
}

export function redactUsername(u: string): string {
  if (!u) return u;
  return u[0] + "•".repeat(Math.max(3, Math.min(7, u.length - 1)));
}
