"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

export function Logo() {
  return (
    <span className="logo">
      <span className="logo__mark" aria-hidden />
      <span>
        Insta <em>wrapped</em>
      </span>
    </span>
  );
}

export function Grain() {
  return <div className="grain" aria-hidden />;
}

export function Toast({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          className="toast"
          role="status"
          initial={{ opacity: 0, y: 20, x: "-50%", scale: 0.95 }}
          animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
          exit={{ opacity: 0, y: 10, x: "-50%", scale: 0.95 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Switch({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="switch__track" />
      {children}
    </button>
  );
}

export function KindBadge({ kind }: { kind: "measured" | "derived" | "playful" }) {
  return <span className={`kind kind--${kind}`}>{{ measured: "counted", derived: "estimated", playful: "playful" }[kind]}</span>;
}
