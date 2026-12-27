/**
 * Processing pipeline steps 1 to 7 (PRD §11): ZIP inspection → file
 * classification → JSON parsing → schema & timestamp normalisation →
 * validation → deduplication. Runs entirely in the browser.
 */
import type { ActivityEvent, CategoryCoverage, DirectMessage, ParseWarning, ParsedExport } from "../types";
import { PARSER_VERSION, UPLOAD_LIMITS } from "../config/rules";
import { CATEGORIES, EXPORT_MARKERS, isExcludedPath, isMessagesPath } from "./categories";
import { classifyJson, extractRecords } from "./extract";
import { fixMojibake } from "./text";
import { listZipEntries, readZipEntry, ZipError, type ZipEntry } from "./zip";

export class IngestError extends Error {
  constructor(
    message: string,
    public hint?: string,
  ) {
    super(message);
  }
}

export interface IngestProgress {
  phase: "reading" | "parsing" | "normalizing" | "done";
  done: number;
  total: number;
  label?: string;
}

interface Source {
  name: string;
  size: number;
  /** Every path in the source (used for structure checks). */
  paths: string[];
  /** Lazily read JSON files. */
  json: { path: string; size: number; read: () => Promise<Uint8Array> }[];
}

const MEDIA_EXT = /\.(jpe?g|png|webp|heic|gif|mp4|mov|m4a|mp3|aac|srt|webm)$/i;

async function openSource(file: File): Promise<Source> {
  const name = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
  if (/\.json$/i.test(file.name)) {
    return {
      name,
      size: file.size,
      paths: [name],
      json: [{ path: name, size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) }],
    };
  }
  if (!/\.zip$/i.test(file.name) && file.type !== "application/zip" && file.type !== "application/x-zip-compressed") {
    throw new IngestError(
      `“${file.name}” isn’t a ZIP file.`,
      "Upload the .zip archive Instagram emailed you (don’t unzip it first).",
    );
  }
  if (file.size > UPLOAD_LIMITS.maxArchiveBytes) {
    throw new IngestError(
      `“${file.name}” is larger than 20 GB.`,
      "Request the export again with Media quality set to Low. We only need the JSON files.",
    );
  }
  let entries: ZipEntry[];
  try {
    entries = await listZipEntries(file);
  } catch (e) {
    if (e instanceof ZipError) throw new IngestError(e.message, zipHint(e.code));
    throw e;
  }
  const files = entries.filter((e) => !e.name.endsWith("/"));
  return {
    name,
    size: file.size,
    paths: files.map((e) => e.name),
    json: files
      .filter((e) => /\.json$/i.test(e.name))
      .map((e) => ({ path: e.name, size: e.uncompressedSize, read: () => readZipEntry(file, e) })),
  };
}

function zipHint(code: ZipError["code"]): string {
  switch (code) {
    case "not-zip":
      return "Make sure you’re uploading the archive from Instagram’s “Export your information”, not a single photo or a folder.";
    case "truncated":
      return "Downloads sometimes stop early. Re-download the ZIP from the link in Meta’s email.";
    case "encrypted":
      return "Password-protected archives aren’t supported. Re-download the original export.";
    case "unreadable":
      return "This usually happens when the ZIP is picked from Google Drive or another cloud app. Download it to your phone first, then choose it from Downloads.";
    default:
      return "Try downloading the export again. If it keeps failing, request a fresh export.";
  }
}

const decoder = new TextDecoder("utf-8");
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export async function ingestFiles(
  files: File[],
  onProgress?: (p: IngestProgress) => void,
): Promise<ParsedExport> {
  if (!files.length) throw new IngestError("No file selected.");
  onProgress?.({ phase: "reading", done: 0, total: files.length, label: "Reading the archive index" });

  const sources: Source[] = [];
  for (const f of files) sources.push(await openSource(f));

  const allPaths = sources.flatMap((s) => s.paths.map((p) => p.toLowerCase()));
  const jsonCandidates = sources.flatMap((s) => s.json);
  const htmlCount = allPaths.filter((p) => p.endsWith(".html")).length;
  const messagesPresent = allPaths.some(isMessagesPath);
  const mediaFilesIgnored = allPaths.filter((p) => MEDIA_EXT.test(p)).length;

  if (!jsonCandidates.length) {
    if (htmlCount > 0) {
      throw new IngestError(
        "This export is in HTML format.",
        "Request a new export and set Format to JSON. HTML exports can’t be analysed reliably.",
      );
    }
    throw new IngestError(
      "We couldn’t find any data files in this archive.",
      "Make sure this is the ZIP from Instagram’s “Export your information”, in JSON format.",
    );
  }

  const wanted = jsonCandidates.filter((j) => !isExcludedPath(j.path));
  const skippedSensitiveFiles = jsonCandidates.length - wanted.length;
  const warnings: ParseWarning[] = [];

  const totalJsonBytes = wanted.reduce((a, j) => a + j.size, 0);
  if (totalJsonBytes > UPLOAD_LIMITS.maxTotalJsonBytes) {
    throw new IngestError(
      "This export’s data files are too large to process in a browser tab.",
      "Request a shorter date range, or only the categories listed in the export guide.",
    );
  }

  const coverage = new Map<string, CategoryCoverage>(
    CATEGORIES.map((c) => [
      c.key,
      {
        key: c.key,
        label: c.label,
        description: c.description,
        found: false,
        files: [],
        rawRecords: 0,
        events: 0,
        missingTimestamps: 0,
        duplicates: 0,
        firstTimestamp: null,
        lastTimestamp: null,
      },
    ]),
  );

  const events: ActivityEvent[] = [];
  const seen = new Set<string>();
  let parsedFiles = 0;
  let recognizedFiles = 0;

  for (let i = 0; i < wanted.length; i++) {
    const file = wanted[i];
    onProgress?.({ phase: "parsing", done: i, total: wanted.length, label: shortPath(file.path) });
    if (i % 8 === 0) await tick();

    if (file.size > UPLOAD_LIMITS.maxJsonEntryBytes) {
      warnings.push({ file: file.path, message: "Skipped: file is unusually large." });
      continue;
    }
    let data: unknown;
    try {
      const bytes = await file.read();
      data = JSON.parse(decoder.decode(bytes));
      parsedFiles++;
    } catch (e) {
      // The device stopped letting us read the file: fail clearly, don't skip quietly.
      if (e instanceof ZipError && e.code === "unreadable") throw new IngestError(e.message, zipHint(e.code));
      warnings.push({
        file: file.path,
        message: e instanceof ZipError ? e.message : "Skipped: the file isn’t valid JSON.",
      });
      continue;
    }

    const classified = classifyJson(file.path, data);
    if (!classified.length) continue;
    recognizedFiles++;

    for (const { def, records, subKind } of classified) {
      const cov = coverage.get(def.key)!;
      cov.found = true;
      if (!cov.files.includes(file.path)) cov.files.push(file.path);
      for (const rec of records) {
        for (const r of extractRecords(def, rec)) {
          cov.rawRecords++;
          if (r.timestamp === null) {
            cov.missingTimestamps++;
            continue;
          }
          const id = `${def.eventType}|${r.timestamp}|${r.username ?? ""}|${r.href ?? ""}|${subKind && def.key === "story_interactions" ? subKind : ""}`;
          if (seen.has(id)) {
            cov.duplicates++;
            continue;
          }
          seen.add(id);
          const metadata = { ...r.metadata };
          if (subKind && def.key === "story_interactions") metadata.kind = subKind;
          if (subKind && def.key === "searches") metadata.kind = subKind.replace("searches_", "");
          events.push({
            id,
            sourceFile: file.path,
            category: def.key,
            eventType: def.eventType,
            timestampUtc: r.timestamp,
            targetUsername: r.username,
            contentUrl: r.href,
            metadata,
            parseConfidence: r.confidence,
          });
          cov.events++;
          cov.firstTimestamp = Math.min(cov.firstTimestamp ?? Infinity, r.timestamp);
          cov.lastTimestamp = Math.max(cov.lastTimestamp ?? -Infinity, r.timestamp);
        }
      }
    }
  }

  onProgress?.({ phase: "normalizing", done: wanted.length, total: wanted.length, label: "Sorting your timeline" });
  await tick();
  events.sort((a, b) => a.timestampUtc - b.timestampUtc);

  const looksLikeExport =
    recognizedFiles > 0 || allPaths.some((p) => EXPORT_MARKERS.some((m) => p.includes(m)));
  if (!looksLikeExport) {
    throw new IngestError(
      "This doesn’t look like an Instagram export.",
      "We couldn’t recognise any Instagram data folders. Upload the ZIP from Meta Account → Export your information.",
    );
  }
  if (!events.length) {
    throw new IngestError(
      "We found the export, but no timestamped activity inside it.",
      "Your export may only include profile information. Request “All available information” in JSON format.",
    );
  }

  for (const c of coverage.values()) {
    if (c.found && c.missingTimestamps > 0) {
      warnings.push({
        message: `${c.label}: ${c.missingTimestamps.toLocaleString()} record(s) had no usable timestamp and were left out.`,
      });
    }
  }

  onProgress?.({ phase: "done", done: wanted.length, total: wanted.length });
  return {
    parserVersion: PARSER_VERSION,
    sources: sources.map((s) => ({ name: s.name, size: s.size })),
    events,
    coverage: [...coverage.values()],
    warnings,
    stats: {
      totalEntries: allPaths.length,
      jsonFiles: jsonCandidates.length,
      parsedFiles,
      recognizedFiles,
      skippedSensitiveFiles,
      mediaFilesIgnored,
      messagesPresent,
    },
    ownerGuess: guessOwner(sources.map((s) => s.name).concat(allPaths.slice(0, 50))),
    firstTimestamp: events[0]?.timestampUtc ?? null,
    lastTimestamp: events.at(-1)?.timestampUtc ?? null,
  };
}

function shortPath(p: string) {
  const parts = p.split("/");
  return parts.slice(-2).join("/");
}

/**
 * Instagram names the archive (and often its root folder)
 * `instagram-<username>-<yyyy>-<mm>-<dd>-<id>`. That is the only place we
 * learn the account name without opening personal_information.
 */
export function guessOwner(names: string[]): string | null {
  for (const n of names) {
    const base = n.split("/").find((seg) => /^instagram-/i.test(seg)) ?? n.split("/").pop() ?? "";
    const m = base.match(/^instagram-([a-z0-9._]{1,30})-\d{4}-\d{2}-\d{2}/i);
    if (m) return m[1].toLowerCase();
  }
  return null;
}

/**
 * Opt-in: count direct messages per 1:1 chat. Reads only the inbox
 * message_N.json files and keeps, per message, the time, who sent it and
 * whether it was a shared post or Reel. The text is thrown away at once.
 *
 * Exports name people by display name, not username, so a chat is keyed by
 * its folder and labelled with the other person's display name. Your own
 * display name is the one that shows up in the most chats.
 */
export async function countDirectMessages(
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<DirectMessage[]> {
  const sources: Source[] = [];
  for (const f of files) sources.push(await openSource(f));
  const msgFiles = sources
    .flatMap((s) => s.json)
    .filter((j) => /(^|\/)messages\/inbox\/[^/]+\/message_\d+\.json$/i.test(j.path));
  type Raw = { thread: string; names: string[]; msgs: { ts: number; sender: string; share: boolean }[] };
  const raws: Raw[] = [];
  let done = 0;
  for (const f of msgFiles) {
    try {
      const thread = f.path.split("/").at(-2) ?? "";
      const data = JSON.parse(new TextDecoder().decode(await f.read())) as {
        participants?: { name?: unknown }[];
        messages?: { timestamp_ms?: unknown; sender_name?: unknown; share?: unknown }[];
      };
      const names = (Array.isArray(data.participants) ? data.participants : [])
        .map((p) => (typeof p?.name === "string" ? fixMojibake(p.name) : ""))
        .filter(Boolean);
      // 1:1 chats only; group chats have no single "person".
      if (names.length === 2) {
        const msgs: Raw["msgs"] = [];
        for (const m of data.messages ?? []) {
          const ts = typeof m.timestamp_ms === "number" ? m.timestamp_ms : Number(m.timestamp_ms);
          if (!Number.isFinite(ts) || ts <= 0) continue;
          msgs.push({ ts, sender: typeof m.sender_name === "string" ? fixMojibake(m.sender_name) : "", share: !!m.share });
        }
        raws.push({ thread, names, msgs });
      }
    } catch {
      /* unreadable thread: skip */
    }
    done++;
    onProgress?.(done, msgFiles.length);
    if (done % 25 === 0) await new Promise((r) => setTimeout(r, 0));
  }

  // Your display name: the participant found in the most distinct chats.
  const seen = new Map<string, Set<string>>();
  for (const r of raws) for (const n of r.names) (seen.get(n) ?? seen.set(n, new Set()).get(n)!).add(r.thread);
  const ranked = [...seen.entries()].map(([n, t]) => [n, t.size] as const).sort((a, b) => b[1] - a[1]);
  const owner = ranked.length && ranked[0][1] >= 2 && (ranked.length < 2 || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null;

  const out: DirectMessage[] = [];
  for (const r of raws) {
    const other = owner ? (r.names.find((n) => n !== owner) ?? r.names[0]) : r.names[0];
    for (const m of r.msgs) {
      out.push({ thread: r.thread, name: other, ts: m.ts, fromMe: owner ? m.sender === owner : null, share: m.share });
    }
  }
  return out;
}
