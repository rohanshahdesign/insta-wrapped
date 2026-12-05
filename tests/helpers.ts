import { buildSampleZip, type SampleOptions } from "@/lib/demo/sampleExport";

/** Wrap bytes as a File (Node 20+ ships File/Blob globally). */
export function asFile(bytes: Uint8Array, name: string): File {
  return new File([bytes as Uint8Array<ArrayBuffer>], name, { type: "application/zip" });
}

export function sampleZipFile(opts: SampleOptions = {}): File {
  return asFile(buildSampleZip(opts), "instagram-demo.zip");
}
