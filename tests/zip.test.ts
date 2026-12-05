import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { listZipEntries, readZipEntry, ZipError } from "@/lib/ingest/zip";

describe("zip reader", () => {
  it("lists and reads deflated and stored entries", async () => {
    const zip = zipSync({
      "a/b.json": [strToU8('{"x":1}'), { level: 9 }],
      "a/c.txt": [strToU8("hello"), { level: 0 }],
    });
    const blob = new Blob([zip]);
    const entries = await listZipEntries(blob);
    expect(entries.map((e) => e.name).sort()).toEqual(["a/b.json", "a/c.txt"]);
    const json = entries.find((e) => e.name === "a/b.json")!;
    expect(new TextDecoder().decode(await readZipEntry(blob, json))).toBe('{"x":1}');
    const txt = entries.find((e) => e.name === "a/c.txt")!;
    expect(txt.method).toBe(0);
    expect(new TextDecoder().decode(await readZipEntry(blob, txt))).toBe("hello");
  });

  it("rejects non-zip files", async () => {
    await expect(listZipEntries(new Blob([strToU8("not a zip at all, just text")]))).rejects.toBeInstanceOf(ZipError);
  });

  it("detects truncated archives", async () => {
    const zip = zipSync({ "a.json": strToU8("{}".repeat(500)) });
    const cut = zip.slice(0, zip.length - 30);
    await expect(listZipEntries(new Blob([cut]))).rejects.toMatchObject({ code: "truncated" });
  });
});
