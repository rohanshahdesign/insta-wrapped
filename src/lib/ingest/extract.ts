/**
 * Schema-tolerant record extraction.
 *
 * Instagram has shipped several JSON shapes over the years:
 *  - { title, string_list_data: [{ href, value, timestamp }] }      (likes, saves, follows)
 *  - { string_map_data: { "Media Owner": {value}, "Time": {timestamp} } } (comments, watch history)
 *  - { media: [{ uri, creation_timestamp, title }], creation_timestamp } (own content)
 *  - { timestamp, label_values: [{ label, value, href, dict }] }    (2024+ exports)
 * We read fields by meaning rather than by one fixed layout.
 */
import { CATEGORIES, type CategoryDef } from "./categories";
import { asUsername, fixMojibake, usernameFromUrl } from "./text";
import { MIN_VALID_TIMESTAMP_MS } from "../config/rules";

type Json = unknown;
type Obj = Record<string, unknown>;

const isObj = (v: Json): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

export interface ExtractedRecord {
  timestamp: number | null; // ms
  username: string | null;
  href: string | null;
  metadata: Record<string, string>;
  confidence: "high" | "medium" | "low";
}

/** Normalise seconds or milliseconds to ms; reject impossible values. */
export function normalizeTimestamp(v: unknown, now = Date.now()): number | null {
  const n = typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return null;
  const ms = n > 1e12 ? n : n * 1000;
  if (ms < MIN_VALID_TIMESTAMP_MS || ms > now + 86_400_000) return null;
  return Math.round(ms);
}

// ───────────────────────── classification ─────────────────────────

export interface ClassifiedFile {
  def: CategoryDef;
  records: Json[];
  /** Sub-kind for categories split over several keys, e.g. "story_likes". */
  subKind?: string;
}

/**
 * Identify which categories a parsed JSON file contains. Content first
 * (top-level keys, record field signatures), path hints second.
 */
export function classifyJson(path: string, data: Json): ClassifiedFile[] {
  const lower = path.toLowerCase();
  const out: ClassifiedFile[] = [];

  if (isObj(data)) {
    for (const [key, value] of Object.entries(data)) {
      if (!Array.isArray(value)) continue;
      const def = CATEGORIES.find(
        (c) => c.rootKeys.includes(key) || c.rootKeyPrefixes?.some((p) => key.startsWith(p)),
      );
      if (def) {
        const subKind = def.rootKeyPrefixes?.find((p) => key.startsWith(p))
          ? key.replace(def.rootKeyPrefixes!.find((p) => key.startsWith(p))!, "")
          : key;
        out.push({ def, records: value, subKind });
      }
    }
    if (out.length) return out;
  }

  const records = Array.isArray(data) ? data : null;
  if (!records) return out;
  if (records.length === 0) {
    // Empty array: still tell the user the category exists when the path is unambiguous.
    const def = CATEGORIES.find((c) => c.pathPatterns.some((re) => re.test(lower)));
    return def ? [{ def, records }] : [];
  }

  const sample = records.slice(0, 20).filter(isObj);
  if (!sample.length) return out;

  // Field-signature detection for array-rooted files.
  const mapKeys = new Set<string>();
  for (const r of sample) {
    if (isObj(r.string_map_data)) Object.keys(r.string_map_data).forEach((k) => mapKeys.add(k));
  }
  const bySignature = CATEGORIES.find(
    (c) => c.mapFieldSignature && c.mapFieldSignature.every((f) => mapKeys.has(f)),
  );
  const byPath = CATEGORIES.find((c) => c.pathPatterns.some((re) => re.test(lower)));
  const def = byPath ?? bySignature;
  if (!def) return out;

  // Shape sanity check: records should look like Instagram activity records.
  const looksLikeRecords = sample.some(
    (r) =>
      "string_list_data" in r ||
      "string_map_data" in r ||
      "media" in r ||
      "label_values" in r ||
      "creation_timestamp" in r ||
      "timestamp" in r,
  );
  return looksLikeRecords ? [{ def, records }] : [];
}

// ───────────────────────── extraction ─────────────────────────

function findLabel(values: unknown, labels: string[], depth = 0): string | null {
  if (depth > 5 || !Array.isArray(values)) return null;
  for (const lv of values) {
    if (!isObj(lv)) continue;
    if (typeof lv.label === "string" && labels.includes(lv.label) && typeof lv.value === "string") {
      return lv.value;
    }
    const nested = findLabel(lv.dict, labels, depth + 1);
    if (nested) return nested;
    if (Array.isArray(lv.dict)) {
      for (const d of lv.dict) {
        if (isObj(d)) {
          const deeper = findLabel(d.dict, labels, depth + 1);
          if (deeper) return deeper;
        }
      }
    }
  }
  return null;
}

function findHref(values: unknown): string | null {
  if (!Array.isArray(values)) return null;
  for (const lv of values) {
    if (isObj(lv) && typeof lv.href === "string") return lv.href;
    if (isObj(lv) && lv.label === "URL" && typeof lv.value === "string") return lv.value;
  }
  return null;
}

/** Turn one raw record into one normalized record (or several, for multi-entry lists). */
export function extractRecords(def: CategoryDef, rec: Json): ExtractedRecord[] {
  if (!isObj(rec)) return [];
  const title = typeof rec.title === "string" ? fixMojibake(rec.title) : "";

  // Shape A: string_list_data
  if (Array.isArray(rec.string_list_data) && rec.string_list_data.length) {
    return rec.string_list_data.filter(isObj).map((item) => {
      const href = typeof item.href === "string" ? item.href : null;
      // Followers/following put the username in `value`; likes/saves put the owner in `title`.
      const username =
        asUsername(title) ?? asUsername(item.value) ?? usernameFromUrl(href);
      return {
        timestamp: normalizeTimestamp(item.timestamp),
        username,
        href,
        metadata: {},
        confidence: username ? "high" : "medium",
      } satisfies ExtractedRecord;
    });
  }

  // Shape B: string_map_data
  if (isObj(rec.string_map_data)) {
    const m = rec.string_map_data as Record<string, Obj>;
    let timestamp: number | null = null;
    for (const f of def.timeFields) {
      timestamp = normalizeTimestamp(m[f]?.timestamp);
      if (timestamp) break;
    }
    if (!timestamp) {
      for (const v of Object.values(m)) {
        if (isObj(v) && v.timestamp) {
          timestamp = normalizeTimestamp(v.timestamp);
          if (timestamp) break;
        }
      }
    }
    let username: string | null = null;
    for (const f of def.usernameFields) {
      username = asUsername(m[f]?.value);
      if (username) break;
    }
    username ??= asUsername(title);
    let href: string | null = null;
    for (const v of Object.values(m)) {
      if (isObj(v) && typeof v.href === "string") {
        href = v.href;
        break;
      }
    }
    username ??= usernameFromUrl(href);
    return [
      {
        timestamp,
        username,
        href,
        metadata: {},
        confidence: timestamp && username ? "high" : timestamp ? "medium" : "low",
      },
    ];
  }

  // Shape C: label_values (2024+)
  if (Array.isArray(rec.label_values)) {
    const username =
      asUsername(findLabel(rec.label_values, ["Username", "Owner username", "Author", "Owner"])) ??
      usernameFromUrl(findHref(rec.label_values));
    return [
      {
        timestamp: normalizeTimestamp(rec.timestamp),
        username,
        href: findHref(rec.label_values),
        metadata: {},
        confidence: "medium",
      },
    ];
  }

  // Shape D: own content with media[]
  if (Array.isArray(rec.media) || "creation_timestamp" in rec || "uri" in rec) {
    const media = Array.isArray(rec.media) ? rec.media.filter(isObj) : [];
    const ts =
      normalizeTimestamp(rec.creation_timestamp) ??
      normalizeTimestamp(media[0]?.creation_timestamp) ??
      normalizeTimestamp(rec.timestamp);
    return [
      {
        timestamp: ts,
        username: null,
        href: null,
        metadata: media.length ? { mediaCount: String(media.length) } : {},
        confidence: ts ? "high" : "low",
      },
    ];
  }

  // Shape E: bare { timestamp, title }
  if ("timestamp" in rec) {
    return [
      {
        timestamp: normalizeTimestamp(rec.timestamp),
        username: asUsername(title),
        href: null,
        metadata: {},
        confidence: "low",
      },
    ];
  }
  return [];
}
