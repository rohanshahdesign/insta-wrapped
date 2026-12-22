"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { WrappedData } from "@/lib/analysis/wrapped";
import type { CardMeta } from "@/lib/story/cards";
import { StoryCard } from "../cards/Cards";
import { CARD_SHADER, ShaderField } from "../ShaderField";
import { ArrowLeft, Arrow, Close, Pause, Play, Share } from "../icons";
import { track } from "@/lib/analytics";

const DURATION: Partial<Record<string, number>> = { cover: 5200, summary: 11000, "big-number": 8000, doomscroll: 9500, reels: 9500 };
const DEFAULT_DURATION = 8000;
const EASE = [0.23, 1, 0.32, 1] as const;

function useFrameSize() {
  const [size, setSize] = useState({ scale: 1, mobile: false });
  useLayoutEffect(() => {
    const calc = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < 640;
      const chrome = mobile ? 118 : 150;
      const maxW = mobile ? vw : Math.min(vw - 180, 520);
      const scale = Math.min(maxW / 360, (vh - chrome) / 640);
      setSize({ scale: Math.max(0.4, scale), mobile });
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);
  return size;
}

export function StoryViewer({
  w,
  cards,
  startIndex = 0,
  name,
  onShare,
  onClose,
}: {
  w: WrappedData;
  cards: CardMeta[];
  startIndex?: number;
  name: (u: string) => string;
  onShare: (card: CardMeta) => Promise<void>;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(startIndex);
  const [dir, setDir] = useState(1);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [sharing, setSharing] = useState(false);
  const reduce = useReducedMotion();
  const { scale, mobile } = useFrameSize();
  const barRef = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);
  const card = cards[index];
  const duration = DURATION[card.id] ?? DEFAULT_DURATION;
  const isLast = index === cards.length - 1;

  // Analytics: which cards were seen, how far people got, how they left.
  const seen = useRef(new Set<string>());
  const furthest = useRef(index);
  const latest = useRef({ index, id: card.id });
  latest.current = { index, id: card.id };
  useEffect(() => {
    const first = !seen.current.has(card.id);
    seen.current.add(card.id);
    furthest.current = Math.max(furthest.current, index);
    track("story_card_viewed", { card_id: card.id, index, total: cards.length, first_view: first });
    if (isLast && first) track("story_completed", { total: cards.length, cards_seen: seen.current.size });
  }, [card.id, index, cards.length, isLast]);
  useEffect(
    () => () => {
      track("story_closed", {
        last_card: latest.current.id,
        last_index: latest.current.index,
        furthest_index: furthest.current,
        total: cards.length,
        cards_seen: seen.current.size,
        completed: furthest.current >= cards.length - 1,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // A tap on a card's chart pauses playback; moving on resumes it.
  const pausedByTap = useRef(false);
  const go = useCallback(
    (delta: number) => {
      if (pausedByTap.current) {
        pausedByTap.current = false;
        setPaused(false);
      }
      const next = index + delta;
      if (next < 0) {
        elapsed.current = 0;
        return;
      }
      if (next >= cards.length) {
        onClose();
        return;
      }
      setDir(delta);
      elapsed.current = 0;
      setIndex(next);
    },
    [index, cards.length, onClose],
  );

  // Progress loop, writes straight to the DOM to avoid re-rendering cards.
  const stopped = paused || held || sharing || !!reduce;
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (!stopped) elapsed.current += dt;
      const p = Math.min(1, elapsed.current / duration);
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      if (p >= 1 && !stopped) {
        if (isLast) {
          // Stay on the summary; the user decides what to do next.
          elapsed.current = duration;
        } else {
          go(1);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stopped, duration, go, isLast, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Tap vs hold vs swipe on the card. The tap layer sits over the card, so a
  // vertical drag over a scrollable list ([data-scroll]) is forwarded to it.
  const press = useRef<{
    x: number;
    y: number;
    t: number;
    timer: number;
    list: HTMLElement | null;
    top: number;
    scrolled: boolean;
  } | null>(null);
  const listAt = (x: number, y: number) =>
    document
      .elementsFromPoint(x, y)
      .map((el) => el.closest<HTMLElement>("[data-scroll]"))
      .find((el): el is HTMLElement => !!el && el.scrollHeight > el.clientHeight) ?? null;
  const onDown = (e: React.PointerEvent) => {
    const timer = window.setTimeout(() => setHeld(true), 180);
    const list = listAt(e.clientX, e.clientY);
    press.current = { x: e.clientX, y: e.clientY, t: performance.now(), timer, list, top: list?.scrollTop ?? 0, scrolled: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p?.list) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.scrolled && (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx))) return;
    if (!p.scrolled) {
      p.scrolled = true;
      clearTimeout(p.timer);
      setHeld(false);
      // Reading a list: stop the timer until the user moves on.
      if (!paused) pausedByTap.current = true;
      setPaused(true);
    }
    p.list.scrollTop = p.top - dy / scale;
  };
  const onWheel = (e: React.WheelEvent) => {
    const list = listAt(e.clientX, e.clientY);
    if (!list) return;
    list.scrollTop += e.deltaY / scale;
    if (!paused) pausedByTap.current = true;
    setPaused(true);
  };
  const onUp = (e: React.PointerEvent, zone: "prev" | "next") => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    const wasHeld = held;
    setHeld(false);
    if (p.scrolled) return;
    const dx = e.clientX - p.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - p.y)) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (wasHeld || performance.now() - p.t > 260) return;
    // The tap layer sits over the card; let interactive parts of a card
    // (e.g. the month chart) take the tap instead of navigating.
    const target = document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((el) => el.closest<HTMLElement>("[data-tap]"))
      .find(Boolean);
    if (target) {
      track("card_interacted", { card_id: card.id, element: target.dataset.tap || "chart" });
      target.click();
      if (!paused) pausedByTap.current = true;
      setPaused(true);
      return;
    }
    go(zone === "next" ? 1 : -1);
  };
  const onCancel = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setHeld(false);
  };

  const share = async () => {
    track("share_clicked", { card_id: card.id, index });
    setSharing(true);
    try {
      await onShare(card);
    } finally {
      setSharing(false);
    }
  };

  const fw = 360 * scale;
  const fh = 640 * scale;

  return (
    <motion.div
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Your Wrapped story"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div style={{ position: "absolute", inset: 0 }}>
        <ShaderField palette={CARD_SHADER[card.id]} intensity={0.85} />
      </div>
      <div style={{ position: "absolute", inset: 0, background: "rgba(5,5,7,.35)" }} />

      {!mobile && (
        <>
          <button className="viewer__side" style={{ left: `calc(50% - ${fw / 2 + 86}px)` }} onClick={() => go(-1)} disabled={index === 0} aria-label="Previous card">
            <ArrowLeft />
          </button>
          <button className="viewer__side" style={{ right: `calc(50% - ${fw / 2 + 86}px)` }} onClick={() => go(1)} aria-label={isLast ? "Finish" : "Next card"}>
            <Arrow />
          </button>
        </>
      )}

      <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", alignItems: "center", gap: mobile ? 10 : 14, width: fw }}>
        <div style={{ width: "100%", padding: mobile ? "10px 10px 0" : 0 }}>
          <div className="bars" aria-hidden>
            {cards.map((c, i) => (
              <div className="bar" key={c.id}>
                <span ref={i === index ? barRef : undefined} style={{ transform: `scaleX(${i < index ? 1 : 0})` }} />
              </div>
            ))}
          </div>
          <div className="viewer__top">
            <span className="viewer__brand">
              <span style={{ opacity: 0.6 }}>{card.chapter}</span> {card.title}
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="icon-btn" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"}>
                {paused || reduce ? <Play width={15} height={15} /> : <Pause width={15} height={15} />}
              </button>
              <button className="icon-btn" onClick={onClose} aria-label="Close story">
                <Close width={17} height={17} />
              </button>
            </div>
          </div>
        </div>

        <div className="viewer__frame" style={{ ["--fw" as string]: `${fw}px`, ["--fh" as string]: `${fh}px`, borderRadius: mobile ? 16 : 26 }}>
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div
              key={card.id}
              custom={dir}
              className="viewer__scaler"
              style={{ scale, originX: 0, originY: 0 }}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: d * 60 * scale, rotateY: d * -18, filter: "blur(10px)" }),
                center: { opacity: 1, x: 0, rotateY: 0, filter: "blur(0px)" },
                exit: (d: number) => ({ opacity: 0, x: d * -60 * scale, rotateY: d * 18, filter: "blur(10px)" }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduce ? 0 : 0.7, ease: EASE }}
            >
              <StoryCard id={card.id} w={w} active name={name} />
            </motion.div>
          </AnimatePresence>
          <div
            className="viewer__tap viewer__tap--prev"
            style={{ top: 0, bottom: 0 }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onWheel={onWheel}
            onPointerUp={(e) => onUp(e, "prev")}
            onPointerCancel={onCancel}
            onPointerLeave={onCancel}
            aria-hidden
          />
          <div
            className="viewer__tap viewer__tap--next"
            style={{ top: 0, bottom: 0 }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onWheel={onWheel}
            onPointerUp={(e) => onUp(e, "next")}
            onPointerCancel={onCancel}
            onPointerLeave={onCancel}
            aria-hidden
          />
          <AnimatePresence>
            {held && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.08)", zIndex: 3, pointerEvents: "none" }}
              />
            )}
          </AnimatePresence>
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
          <button className="share-pill" onClick={share} disabled={sharing}>
            <Share width={16} height={16} /> {sharing ? "Rendering…" : "Share this card"}
          </button>
          {isLast && (
            <motion.button
              className="share-pill"
              style={{ background: "var(--lime)", color: "var(--ink)", boxShadow: "none" }}
              onClick={onClose}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1.2, type: "spring", stiffness: 300, damping: 22 }}
            >
              See all & download <Arrow width={15} height={15} />
            </motion.button>
          )}
        </div>
      </div>
      {!mobile && <div className="viewer__hint">← → to move · space to pause · hold to peek</div>}
      <span className="sr-only" aria-live="polite">
        Card {index + 1} of {cards.length}: {card.title}
      </span>
    </motion.div>
  );
}
