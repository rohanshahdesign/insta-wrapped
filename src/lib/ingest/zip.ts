/**
 * Minimal random-access ZIP reader over a Blob/File.
 *
 * Instagram exports can be gigabytes of photos and video. Instead of reading
 * the whole archive into memory we read the central directory from the end of
 * the file, then slice out and inflate only the entries we actually want
 * (JSON metadata). Supports ZIP64 and stored/deflated entries.
 */
import { inflateSync } from "fflate";

export interface ZipEntry {
  name: string;
  method: number;
  flags: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

export class ZipError extends Error {
  constructor(
    message: string,
    public code: "not-zip" | "truncated" | "encrypted" | "unsupported" | "corrupt" | "unreadable",
  ) {
    super(message);
  }
}

const SIG_EOCD = 0x06054b50;
const SIG_EOCD64_LOCATOR = 0x07064b50;
const SIG_EOCD64 = 0x06064b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_LOCAL = 0x04034b50;

/**
 * Reads part of the file. A browser can refuse (NotReadableError and friends)
 * when the file isn't really on the device, e.g. a ZIP picked from Google
 * Drive on a phone; report that clearly instead of as a generic failure.
 */
async function readSlice(blob: Blob, start: number, end: number): Promise<ArrayBuffer> {
  try {
    return await blob.slice(start, end).arrayBuffer();
  } catch (e) {
    throw new ZipError(`Your device couldn’t read this file${e instanceof Error && e.name ? ` (${e.name})` : ""}.`, "unreadable");
  }
}

async function readBytes(blob: Blob, start: number, end: number): Promise<DataView> {
  return new DataView(await readSlice(blob, start, end));
}

function u64(view: DataView, offset: number): number {
  const lo = view.getUint32(offset, true);
  const hi = view.getUint32(offset + 4, true);
  return hi * 0x100000000 + lo;
}

const utf8 = new TextDecoder("utf-8");

export async function listZipEntries(blob: Blob): Promise<ZipEntry[]> {
  const size = blob.size;
  if (size < 22) throw new ZipError("This file is too small to be a ZIP archive.", "not-zip");

  const head = await readBytes(blob, 0, 4);
  const firstSig = head.getUint32(0, true);
  if (firstSig !== SIG_LOCAL && firstSig !== SIG_EOCD) {
    throw new ZipError("This file isn’t a ZIP archive.", "not-zip");
  }

  // EOCD lives in the last 22 + up to 65535 (comment) bytes.
  const tailStart = Math.max(0, size - (22 + 0xffff));
  const tail = await readBytes(blob, tailStart, size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === SIG_EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new ZipError(
      "The ZIP looks incomplete. The download may have been cut off. Try downloading it again.",
      "truncated",
    );
  }

  let totalEntries = tail.getUint16(eocd + 10, true);
  let cdSize = tail.getUint32(eocd + 12, true);
  let cdOffset = tail.getUint32(eocd + 16, true);

  const needsZip64 = totalEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff;
  const locatorPos = eocd - 20;
  if (locatorPos >= 0 && tail.getUint32(locatorPos, true) === SIG_EOCD64_LOCATOR) {
    const eocd64Offset = u64(tail, locatorPos + 8);
    const rec = await readBytes(blob, eocd64Offset, eocd64Offset + 56);
    if (rec.getUint32(0, true) !== SIG_EOCD64) {
      throw new ZipError("The ZIP64 directory is corrupted.", "corrupt");
    }
    totalEntries = u64(rec, 32);
    cdSize = u64(rec, 40);
    cdOffset = u64(rec, 48);
  } else if (needsZip64) {
    throw new ZipError("The ZIP64 directory is missing.", "corrupt");
  }

  if (cdOffset + cdSize > size) {
    throw new ZipError(
      "The ZIP looks incomplete. The download may have been cut off. Try downloading it again.",
      "truncated",
    );
  }

  const cd = await readBytes(blob, cdOffset, cdOffset + cdSize);
  const entries: ZipEntry[] = [];
  let p = 0;
  for (let n = 0; n < totalEntries; n++) {
    if (p + 46 > cd.byteLength || cd.getUint32(p, true) !== SIG_CENTRAL) {
      throw new ZipError("The ZIP’s file index is corrupted.", "corrupt");
    }
    const flags = cd.getUint16(p + 8, true);
    const method = cd.getUint16(p + 10, true);
    let compressedSize = cd.getUint32(p + 20, true);
    let uncompressedSize = cd.getUint32(p + 24, true);
    const nameLen = cd.getUint16(p + 28, true);
    const extraLen = cd.getUint16(p + 30, true);
    const commentLen = cd.getUint16(p + 32, true);
    let localHeaderOffset = cd.getUint32(p + 42, true);
    const nameBytes = new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen);
    const name = utf8.decode(nameBytes);

    // ZIP64 extended information extra field.
    let e = p + 46 + nameLen;
    const extraEnd = e + extraLen;
    while (e + 4 <= extraEnd) {
      const id = cd.getUint16(e, true);
      const len = cd.getUint16(e + 2, true);
      if (id === 0x0001) {
        let q = e + 4;
        if (uncompressedSize === 0xffffffff) {
          uncompressedSize = u64(cd, q);
          q += 8;
        }
        if (compressedSize === 0xffffffff) {
          compressedSize = u64(cd, q);
          q += 8;
        }
        if (localHeaderOffset === 0xffffffff) {
          localHeaderOffset = u64(cd, q);
        }
      }
      e += 4 + len;
    }

    entries.push({ name, method, flags, compressedSize, uncompressedSize, localHeaderOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export async function readZipEntry(blob: Blob, entry: ZipEntry): Promise<Uint8Array> {
  if (entry.flags & 0x1) {
    throw new ZipError(`“${entry.name}” is password-protected.`, "encrypted");
  }
  const lh = await readBytes(blob, entry.localHeaderOffset, entry.localHeaderOffset + 30);
  if (lh.getUint32(0, true) !== SIG_LOCAL) {
    throw new ZipError(`“${entry.name}” is corrupted inside the ZIP.`, "corrupt");
  }
  const dataStart = entry.localHeaderOffset + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
  const raw = new Uint8Array(
    await readSlice(blob, dataStart, dataStart + entry.compressedSize),
  );
  if (raw.byteLength !== entry.compressedSize) {
    throw new ZipError(`“${entry.name}” is truncated.`, "truncated");
  }
  if (entry.method === 0) return raw;
  if (entry.method === 8) {
    try {
      return inflateSync(raw, { out: new Uint8Array(entry.uncompressedSize) });
    } catch {
      throw new ZipError(`“${entry.name}” couldn’t be decompressed.`, "corrupt");
    }
  }
  throw new ZipError(
    `“${entry.name}” uses an unsupported compression method (${entry.method}).`,
    "unsupported",
  );
}
