"use client";

import { motion } from "motion/react";
import type { IngestProgress } from "@/lib/ingest";
import { ShaderField } from "./ShaderField";

const PHASE: Record<IngestProgress["phase"], string> = {
  reading: "Opening your archive",
  parsing: "Reading your activity",
  normalizing: "Lining up your timeline",
  done: "Wrapping it up",
};

export function Processing({ progress }: { progress: IngestProgress | null }) {
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <section className="processing" aria-live="polite" aria-busy="true">
      <div style={{ position: "absolute", inset: 0, opacity: 0.55 }} aria-hidden>
        <ShaderField palette={{ a: "#6c4dff", b: "#d7ff3a", c: "#ff4d2e", base: "#0c0b10" }} intensity={0.7 + pct / 300} />
      </div>
      <div className="orbit" aria-hidden>
        {[260, 420, 600, 820].map((s, i) => (
          <motion.span
            key={s}
            style={{ width: s, height: s, x: "-50%", y: "-50%" }}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, rotate: i % 2 ? -360 : 360 }}
            transition={{ opacity: { duration: 1, delay: i * 0.1 }, scale: { duration: 1.4, delay: i * 0.1 }, rotate: { duration: 40 + i * 20, repeat: Infinity, ease: "linear" } }}
          >
            <i style={{ position: "absolute", top: -4, left: "50%", width: 8, height: 8, borderRadius: "50%", background: ["#d7ff3a", "#ff4d2e", "#ff8bd1", "#6c4dff"][i] }} />
          </motion.span>
        ))}
      </div>
      <div style={{ position: "relative" }}>
        <span className="eyebrow">{progress ? PHASE[progress.phase] : "Getting ready"}</span>
        <div className="display processing__num">
          {pct}
          <span className="serif" style={{ fontSize: "0.5em" }}>
            %
          </span>
        </div>
        <div className="processing__bar">
          <div style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
        <div className="processing__label">{progress?.label ?? " "}</div>
        <p style={{ color: "var(--cream-3)", fontSize: 14, maxWidth: 380, margin: "28px auto 0" }}>
          Everything happens on this device. Photos, videos and messages are skipped without being opened.
        </p>
      </div>
    </section>
  );
}
