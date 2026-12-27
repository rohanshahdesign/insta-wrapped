"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import type { IngestProgress } from "@/lib/ingest";
import { ShaderField } from "./ShaderField";

const PHASE: Record<IngestProgress["phase"], string> = {
  reading: "Opening your archive",
  parsing: "Developing your activity",
  normalizing: "Lining up your timeline",
  done: "Printing your recap",
};

/** A local file opens in well under a second; this long on the first read means the bytes aren't on the device yet. */
const STALL_MS = 4000;

function fmtSize(bytes: number) {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;
}

export function Processing({ progress, files = [], onCancel }: { progress: IngestProgress | null; files?: File[]; onCancel?: () => void }) {
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const totalBytes = files.reduce((a, f) => a + f.size, 0);
  const fileLabel = files.length ? `${files.length === 1 ? files[0].name : `${files.length} files`} · ${fmtSize(totalBytes)}` : "";
  // Still on the very first read (the ZIP's index)? A file picked from Google
  // Drive or another cloud app blocks here until the whole file has downloaded,
  // and the browser shows no progress for that download.
  const opening = !progress || (progress.phase === "reading" && progress.done === 0);
  const [stalled, setStalled] = useState(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!opening) {
      setStalled(false);
      return;
    }
    const t = setTimeout(() => {
      setStalled(true);
      track("upload_stalled", { size_gb: Math.round(totalBytes / 1e8) / 10 });
    }, STALL_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opening]);
  return (
    <section className="processing" aria-live="polite" aria-busy="true">
      <div style={{ position: "absolute", inset: 0, opacity: 0.55 }} aria-hidden>
        <ShaderField palette={{ a: "#7a2412", b: "#ffcf6b", c: "#ff5a2e", base: "#15110e" }} intensity={0.7 + pct / 300} />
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
            <i style={{ position: "absolute", top: -4, left: "50%", width: 8, height: 8, borderRadius: "50%", background: ["#ffcf6b", "#ff5a2e", "#ffb547", "#f2eadc"][i] }} />
          </motion.span>
        ))}
      </div>
      <div style={{ position: "relative" }}>
        <span className="processing__phase">{progress ? PHASE[progress.phase] : "Getting ready"}</span>
        <div className="display processing__num">
          {pct}
          <span className="serif" style={{ fontSize: "0.5em" }}>
            %
          </span>
        </div>
        <div className="processing__bar">
          <div style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
        <div className="processing__label">{opening && fileLabel ? fileLabel : (progress?.label ?? " ")}</div>
        <AnimatePresence>
          {stalled && opening && !waiting && (
            <motion.div
              className="guide__note"
              role="status"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={{ maxWidth: 440, margin: "24px auto 0", textAlign: "left" }}
            >
              <strong style={{ display: "block", color: "var(--cream)", marginBottom: 6 }}>Still opening your file…</strong>
              If you picked it from Google Drive or another cloud app, your phone is downloading all {fmtSize(totalBytes)} first. That can take a
              long time or fail. Faster: download the ZIP to your phone, then choose it from Downloads.
              <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
                <button type="button" className="btn btn--sm" onClick={() => onCancel?.()}>
                  Choose another file
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  onClick={() => {
                    setWaiting(true);
                    track("upload_stall_wait");
                  }}
                >
                  Keep waiting
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <p style={{ color: "var(--cream-3)", fontSize: 14, maxWidth: 380, margin: "28px auto 0" }}>
          Everything happens on this device. Photos, videos and messages are skipped without being opened.
        </p>
      </div>
    </section>
  );
}
