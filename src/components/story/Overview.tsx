"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import type { WrappedData } from "@/lib/analysis/wrapped";
import type { ParsedExport } from "@/lib/types";
import type { CardId, CardMeta } from "@/lib/story/cards";
import { PARSER_VERSION, PERSONALITY_RULE_VERSION, SESSION_RULE_VERSION } from "@/lib/config/rules";
import { CATEGORY_BY_KEY } from "@/lib/ingest/categories";
import { formatDayKey } from "@/lib/analysis/time";
import { StoryCard } from "../cards/Cards";
import { Check, Close, Download, Info, Play, Trash } from "../icons";
import { KindBadge, Logo, Switch } from "../ui";

const EASE = [0.23, 1, 0.32, 1] as const;

function ScaledCard({ id, w, name }: { id: CardId; w: WrappedData; name: (u: string) => string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / 360));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ position: "absolute", inset: 0 }}>
      <div className="thumb__scaler" style={{ transform: `scale(${scale})` }}>
        <StoryCard id={id} w={w} active still name={name} />
      </div>
    </div>
  );
}

export function Overview({
  w,
  parsed,
  shown,
  hidden,
  included,
  setIncluded,
  hideNames,
  setHideNames,
  reducedMotion,
  setReducedMotion,
  onOpen,
  onDownloadOne,
  onDownloadAll,
  onEdit,
  onDelete,
  busy,
}: {
  w: WrappedData;
  parsed: ParsedExport;
  shown: CardMeta[];
  hidden: (CardMeta & { reason: string })[];
  included: Set<CardId>;
  setIncluded: (s: Set<CardId>) => void;
  hideNames: boolean;
  setHideNames: (v: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  onOpen: (index: number) => void;
  onDownloadOne: (card: CardMeta) => void;
  onDownloadAll: () => void;
  onEdit: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const [method, setMethod] = useState(false);

  const shareName = (u: string) => (hideNames ? u[0] + "•".repeat(Math.max(3, Math.min(7, u.length - 1))) : u);
  const count = shown.filter((c) => included.has(c.id)).length;

  return (
    <div className="stage">
      <nav className="nav nav--scrolled">
        <Logo />
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn--ghost btn--sm" onClick={onEdit}>
            Change period
          </button>
          <button className="btn btn--ghost btn--sm" onClick={onDelete}>
            <Trash width={14} height={14} /> Delete my data
          </button>
        </div>
      </nav>
      <div className="overview">
        <div className="overview__head">
          <div>
            <motion.h1 className="display overview__title" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE }}>
              That’s a <span className="serif">wrap.</span>
            </motion.h1>
            <motion.p className="overview__sub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
              Your share pack for {w.periodLabel}
            </motion.p>
          </div>
          <div className="toolbar">
            <button className="btn btn--sm" onClick={() => onOpen(0)}>
              <Play width={13} height={13} /> Replay story
            </button>
            <button className="btn btn--sm btn--lime" onClick={() => { track("download_all_clicked", { count }); onDownloadAll(); }} disabled={busy || count === 0}>
              <Download width={15} height={15} /> {busy ? "Rendering…" : `Download ${count} image${count === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>

        <motion.div className="toolbar" style={{ marginBottom: 28 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          <Switch on={hideNames} onChange={(v) => { track("usernames_toggled", { hidden: v }); setHideNames(v); }}>
            Hide usernames in exports
          </Switch>
          <Switch on={reducedMotion} onChange={(v) => { track("reduced_motion_toggled", { on: v }); setReducedMotion(v); }}>
            Reduce motion
          </Switch>
          <button className="btn btn--ghost btn--sm" onClick={() => { track("methodology_opened"); setMethod(true); }}>
            <Info width={15} height={15} /> How we calculated this
          </button>
        </motion.div>

        <div className="thumbs">
          {shown.map((c, i) => {
            const on = included.has(c.id);
            return (
              <motion.div
                className={`thumb ${on ? "" : "thumb--off"}`}
                key={c.id}
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.05 }}
              >
                <div className="thumb__frame" onClick={() => onOpen(i)} role="button" tabIndex={0} aria-label={`Open ${c.title}`} onKeyDown={(e) => e.key === "Enter" && onOpen(i)}>
                  <ScaledCard id={c.id} w={w} name={c.showsAccounts ? shareName : (u) => u} />
                </div>
                <div className="thumb__bar">
                  <button
                    className="check"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`Include ${c.title} in download`}
                    onClick={() => {
                      const s = new Set(included);
                      if (on) s.delete(c.id);
                      else s.add(c.id);
                      track("pack_card_toggled", { card_id: c.id, included: !on });
                      setIncluded(s);
                    }}
                  >
                    {on && <Check width={14} height={14} />}
                  </button>
                  <span style={{ flex: 1 }}>{c.title}</span>
                  <button className="icon-btn" style={{ width: 32, height: 32, background: "rgba(244,239,230,.06)" }} onClick={() => onDownloadOne(c)} aria-label={`Download ${c.title}`} disabled={busy}>
                    <Download width={14} height={14} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

        {hidden.length > 0 && (
          <>
            <h3 style={{ margin: "56px 0 0", fontSize: 18 }}>Cards we left out</h3>
            <p style={{ color: "var(--cream-3)", fontSize: 14, margin: "6px 0 0" }}>We only show a card when your file has enough data for it.</p>
            <div className="hidden-list" style={{ marginTop: 16 }}>
              {hidden.map((h) => (
                <div className="hidden-item" key={h.id}>
                  <strong>{h.title}</strong>
                  {h.reason}
                </div>
              ))}
            </div>
          </>
        )}

        <p style={{ color: "var(--cream-3)", fontSize: 13, marginTop: 56, maxWidth: 680 }}>
          Images are 1080×1920 PNGs made on this device. Messages, emails, phone numbers and other personal details are never included. Hidden usernames show only the first letter.
        </p>
      </div>

      <AnimatePresence>
        {method && (
          <>
            <motion.div className="drawer-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMethod(false)} />
            <motion.aside
              className="drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Methodology"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 className="panel__title">How we got these</h3>
                <button className="icon-btn" onClick={() => setMethod(false)} aria-label="Close">
                  <Close width={17} height={17} />
                </button>
              </div>
              <h2 className="display">
                Every number, <span className="serif">explained.</span>
              </h2>
              <p style={{ color: "var(--cream-2)", fontSize: 14 }}>
                {formatDayKey(w.startKey, { year: true })} to {formatDayKey(w.endKey, { year: true })} · {w.settings.timeZone.replace(/_/g, " ")} time. Counted = straight from your file. Estimated = worked out from times. Playful = just for fun.
              </p>
              {w.metrics.map((m) => (
                <div className="metric" key={m.key}>
                  <div className="metric__top">
                    <span className="metric__label">{m.label}</span>
                    <span className="metric__value">{m.display}</span>
                  </div>
                  <p>{m.calculation}</p>
                  {m.coverageNote && <p className="note">{m.coverageNote}</p>}
                  <div className="metric__src">
                    <KindBadge kind={m.kind} />
                    {m.sourceCategories.map((s) => (
                      <span className="tag" key={s} style={{ fontSize: 11 }}>
                        {CATEGORY_BY_KEY[s]?.label ?? s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              <div className="metric">
                <span className="metric__label">Sources</span>
                <p>
                  {parsed.sources.map((s) => s.name).join(", ")} · {parsed.stats.recognizedFiles} data files read ·{" "}
                  {parsed.stats.skippedSensitiveFiles} sensitive files left unopened.
                </p>
                <p style={{ fontFamily: "var(--f-code)", fontSize: 11.5 }}>
                  {PARSER_VERSION} · {SESSION_RULE_VERSION} · {PERSONALITY_RULE_VERSION}
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
