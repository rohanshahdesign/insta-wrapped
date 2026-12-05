import { writeFileSync } from "node:fs";
import { buildSampleZip } from "../src/lib/demo/sampleExport";

const out = process.argv[2] ?? "sample-export.zip";
writeFileSync(out, buildSampleZip({ year: 2026 }));
console.log(`Wrote ${out}`);
