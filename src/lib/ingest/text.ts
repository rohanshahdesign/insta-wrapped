/**
 * Instagram JSON exports encode UTF-8 text as Latin-1 escapes
 * ("cafÃ©" instead of "café"). Re-decode when that's what we're looking at.
 */
const decoder = new TextDecoder("utf-8", { fatal: true });

export function fixMojibake(s: string): string {
  if (!/[\u0080-ÿ]/.test(s)) return s;
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c > 0xff) return s;
    bytes[i] = c;
  }
  try {
    return decoder.decode(bytes);
  } catch {
    return s;
  }
}

const USERNAME_RE = /^[A-Za-z0-9._]{1,30}$/;

export function asUsername(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = fixMojibake(v.trim()).replace(/^@/, "");
  return USERNAME_RE.test(s) ? s.toLowerCase() : null;
}

/** Pull a username out of an instagram.com profile URL. */
export function usernameFromUrl(href: unknown): string | null {
  if (typeof href !== "string") return null;
  const m = href.match(/instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/);
  if (!m) return null;
  const reserved = new Set(["p", "reel", "reels", "stories", "explore", "tv", "accounts"]);
  return reserved.has(m[1].toLowerCase()) ? null : m[1].toLowerCase();
}
