"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";
import type { AnalysisSettings, ParsedExport, PeriodSelection } from "@/lib/types";
import { availableYears } from "@/lib/analysis/wrapped";
import { formatDayKey, formatHour, listTimeZones, makeLocalizer } from "@/lib/analysis/time";
import { CARD_THRESHOLDS } from "@/lib/config/rules";
import { Arrow, ArrowLeft, CATEGORY_ICON, Check, Chevron, Info } from "./icons";
import { Logo, Switch } from "./ui";

const EASE = [0.23, 1, 0.32, 1] as const;
const fmt = (n: number) => n.toLocaleString("en-US");

export function Coverage({
  parsed,
  settings,
  onChange,
  onLoadDms,
  onGenerate,
  onReset,
}: {
  parsed: ParsedExport;
  settings: AnalysisSettings;
  onChange: (s: AnalysisSettings) => void;
  onLoadDms: (onProgress?: (done: number, total: number) => void) => Promise<number>;
  onGenerate: () => void;
  onReset: () => void;
}) {
  const local = useMemo(() => makeLocalizer(settings.timeZone), [settings.timeZone]);
  const years = useMemo(() => availableYears(parsed, settings.timeZone), [parsed, settings.timeZone]);
  const zones = useMemo(() => listTimeZones(), []);
  const first = parsed.firstTimestamp ? local(parsed.firstTimestamp).dayKey : null;
  const last = parsed.lastTimestamp ? local(parsed.lastTimestamp).dayKey : null;
  const [customStart, setCustomStart] = useState(first ?? "");
  const [customEnd, setCustomEnd] = useState(last ?? "");
  const [dmState, setDmState] = useState<{ busy: boolean; done: number; total: number; error?: string }>({ busy: false, done: 0, total: 0 });
  const toggleDms = async (on: boolean) => {
    if (!on) return onChange({ ...settings, includeDms: false });
    if (!parsed.dms) {
      setDmState({ busy: true, done: 0, total: 0 });
      try {
        await onLoadDms((done, total) => setDmState({ busy: true, done, total }));
        setDmState({ busy: false, done: 0, total: 0 });
      } catch {
        setDmState({ busy: false, done: 0, total: 0, error: "Couldn’t read the chats in this export." });
        return;
      }
    }
    onChange({ ...settings, includeDms: true });
  };

  const found = parsed.coverage.filter((c) => c.found);
  const missing = parsed.coverage.filter((c) => !c.found);
  const watch = parsed.coverage.find((c) => c.key === "watch_videos")!;
  const watchDays =
    watch.firstTimestamp && watch.lastTimestamp ? Math.round((watch.lastTimestamp - watch.firstTimestamp) / 86_400_000) + 1 : 0;

  const setPeriod = (period: PeriodSelection) => onChange({ ...settings, period });
  const p = settings.period;
  const periodEvents =
    p.kind === "year" ? years.find((y) => y.year === p.year)?.events ?? 0 : p.kind === "all" ? parsed.events.length : null;

  return (
    <div className="stage">
      <nav className="nav nav--scrolled">
        <Logo />
        <button className="btn btn--ghost btn--sm" onClick={onReset}>
          <ArrowLeft width={14} height={14} /> Start over
        </button>
      </nav>
      <div className="cov">
        <motion.h1 className="display cov__title" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE }}>
          Here’s what <span className="serif">we found.</span>
        </motion.h1>
        <motion.div className="cov__meta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          {first && last && (
            <span className="pill">
              <span className="dot" /> {formatDayKey(first, { year: true })} → {formatDayKey(last, { year: true })}
            </span>
          )}
          <span className="pill">{fmt(parsed.events.length)} timestamped records</span>
          <span className="pill">
            {found.length} of {parsed.coverage.length} categories
          </span>
          <span className="pill">{fmt(parsed.stats.recognizedFiles)} files read</span>
          {parsed.stats.mediaFilesIgnored > 0 && <span className="pill">{fmt(parsed.stats.mediaFilesIgnored)} {parsed.stats.mediaFilesIgnored === 1 ? "media file" : "photos & videos"} skipped</span>}
          {parsed.stats.messagesPresent && <span className="pill">{settings.includeDms ? "Messages counted, not read" : "Messages found — left sealed"}</span>}
        </motion.div>

        <div className="cov__grid">
          <div>
            <div className="cats">
              {[...found, ...missing].map((c, i) => {
                const Icon = CATEGORY_ICON[c.key];
                return (
                <motion.div
                  key={c.key}
                  className={`cat ${c.found ? "" : "cat--missing"}`}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: EASE, delay: 0.1 + Math.min(i, 8) * 0.035 }}
                >
                  <div className="cat__top">
                    <span className="cat__label">
                      {Icon && (
                        <span className="cat__icon">
                          <Icon width={16} height={16} />
                        </span>
                      )}
                      {c.label}
                    </span>
                    {c.found ? (
                      <span className="status status--ok">
                        <Check width={12} height={12} /> Found
                      </span>
                    ) : (
                      <span className="status status--no">Not in export</span>
                    )}
                  </div>
                  <span className="cat__range">{c.description}</span>
                  <span className="cat__count">{c.found ? fmt(c.events) : "Not available in this export"}</span>
                  {c.found && c.firstTimestamp && c.lastTimestamp && (
                    <span className="cat__range">
                      {formatDayKey(local(c.firstTimestamp).dayKey, { year: true })} – {formatDayKey(local(c.lastTimestamp).dayKey, { year: true })}
                      {c.duplicates ? ` · ${fmt(c.duplicates)} duplicates removed` : ""}
                    </span>
                  )}
                </motion.div>
                );
              })}
            </div>
            {missing.length > 0 && (
              <p style={{ color: "var(--cream-3)", fontSize: 13.5, marginTop: 14 }}>
                A missing category means it wasn’t in this export — not that you had no activity of that kind. Request “All available information” to include it.
              </p>
            )}
          </div>

          <div className="side">
            <motion.div
              className={`box ${watch.found ? "box--reels" : ""}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE, delay: 0.2 }}
            >
              <span className={`status ${watch.found ? "status--ok" : "status--no"}`}>{watch.found ? "● Watch history detected" : "○ No watch history"}</span>
              <h3 style={{ marginTop: 10 }}>{watch.found ? `${fmt(watch.events)} watch records across ${watchDays} days` : "Reels chapters will be skipped"}</h3>
              <p>
                {watch.found
                  ? watchDays < CARD_THRESHOLDS.fullYearWatchCoverageDays
                    ? "Instagram only included a recent window, so Reels cards will be labelled “Recent Reels activity” and never projected across the year."
                    : "Coverage looks long enough for a full-period Reels report."
                  : "Your export doesn’t include video watch history. Everything else works as normal."}
              </p>
            </motion.div>

            <motion.div className="box" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.3 }}>
              <h3>Choose your recap</h3>
              <div className="field">
                <span className="label">Period</span>
                <div className="chips">
                  {years.slice(0, 6).map((y) => (
                    <button key={y.year} className="chip" aria-pressed={p.kind === "year" && p.year === y.year} onClick={() => setPeriod({ kind: "year", year: y.year })}>
                      {y.year}
                    </button>
                  ))}
                  <button className="chip" aria-pressed={p.kind === "all"} onClick={() => setPeriod({ kind: "all" })}>
                    All time
                  </button>
                  <button
                    className="chip"
                    aria-pressed={p.kind === "custom"}
                    onClick={() => setPeriod({ kind: "custom", start: customStart || first || "2024-01-01", end: customEnd || last || "2024-12-31" })}
                  >
                    Custom
                  </button>
                </div>
              </div>
              {p.kind === "custom" && (
                <div className="field">
                  <span className="label">From — to</span>
                  <div className="row2">
                    <input
                      className="input"
                      type="date"
                      value={customStart}
                      min={first ?? undefined}
                      max={customEnd || undefined}
                      onChange={(e) => {
                        setCustomStart(e.target.value);
                        if (e.target.value) setPeriod({ kind: "custom", start: e.target.value, end: customEnd });
                      }}
                    />
                    <input
                      className="input"
                      type="date"
                      value={customEnd}
                      min={customStart || undefined}
                      max={last ?? undefined}
                      onChange={(e) => {
                        setCustomEnd(e.target.value);
                        if (e.target.value) setPeriod({ kind: "custom", start: customStart, end: e.target.value });
                      }}
                    />
                  </div>
                </div>
              )}
              <div className="field">
                <label htmlFor="tz">Timezone</label>
                <select id="tz" className="select" value={settings.timeZone} onChange={(e) => onChange({ ...settings, timeZone: e.target.value })}>
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {z.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: 12.5, color: "var(--cream-3)", display: "flex", gap: 6 }}>
                  <Info width={14} height={14} style={{ flexShrink: 0, marginTop: 2 }} />
                  Instagram stores times in UTC. We assumed your browser’s timezone — change it if you spent the year elsewhere.
                </span>
              </div>
              <div className="field">
                <label htmlFor="me">Your username</label>
                <input
                  id="me"
                  className="input"
                  placeholder="yourname"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={settings.ownUsername ?? ""}
                  onChange={(e) => {
                    const v = e.target.value.trim().replace(/^@/, "").toLowerCase();
                    onChange({ ...settings, ownUsername: v || null });
                  }}
                />
                <span className="field__hint">
                  <Info width={14} height={14} />
                  {parsed.ownerGuess && parsed.ownerGuess === settings.ownUsername
                    ? "Read from your archive’s name. Your own account is left out of every ranking."
                    : "Your own account is left out of every ranking."}
                </span>
              </div>
              {parsed.stats.messagesPresent && (
                <div className="field">
                  <Switch on={settings.includeDms} onChange={(v) => void toggleDms(v)}>
                    Count DMs in your inner circle
                  </Switch>
                  <span className="field__hint">
                    <Info width={14} height={14} />
                    {dmState.busy
                      ? `Counting chats… ${dmState.total ? `${dmState.done} of ${dmState.total}` : ""}`
                      : dmState.error ??
                        (settings.includeDms && parsed.dms
                          ? `${parsed.dms.length.toLocaleString("en-US")} messages counted from 1:1 chats. Only counts and dates are kept, never what was said.`
                          : "Off by default. When on, we count messages per 1:1 chat on this device — never reading or keeping what was said.")}
                  </span>
                </div>
              )}
              <details className="adv field">
                <summary>
                  Advanced estimate settings <Chevron width={16} height={16} />
                </summary>
                <div className="field">
                  <label htmlFor="gap">Session gap · {settings.sessionGapMinutes} min</label>
                  <input
                    id="gap"
                    className="range"
                    type="range"
                    min={1}
                    max={30}
                    value={settings.sessionGapMinutes}
                    onChange={(e) => onChange({ ...settings, sessionGapMinutes: Number(e.target.value) })}
                  />
                  <span style={{ fontSize: 12.5, color: "var(--cream-3)" }}>
                    Watch records closer together than this are grouped into one viewing session.
                  </span>
                </div>
                <div className="field">
                  <span className="label">Late night window</span>
                  <div className="row2">
                    <select
                      className="select"
                      value={settings.lateNightStartHour}
                      onChange={(e) => onChange({ ...settings, lateNightStartHour: Number(e.target.value) })}
                      aria-label="Late night starts"
                    >
                      {Array.from({ length: 24 }, (_, h) => (
                        <option key={h} value={h}>
                          {formatHour(h)}
                        </option>
                      ))}
                    </select>
                    <select
                      className="select"
                      value={settings.lateNightEndHour}
                      onChange={(e) => onChange({ ...settings, lateNightEndHour: Number(e.target.value) })}
                      aria-label="Late night ends"
                    >
                      {Array.from({ length: 24 }, (_, h) => (
                        <option key={h} value={h}>
                          {formatHour(h)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </details>
            </motion.div>

            {parsed.warnings.length > 0 && (
              <motion.div className="box box--warn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
                <h3>Heads up</h3>
                <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                  {parsed.warnings.slice(0, 6).map((w, i) => (
                    <li key={i}>
                      {w.file ? <code style={{ fontSize: 11.5 }}>{w.file.split("/").slice(-2).join("/")}</code> : null} {w.message}
                    </li>
                  ))}
                  {parsed.warnings.length > 6 && <li>…and {parsed.warnings.length - 6} more</li>}
                </ul>
              </motion.div>
            )}
          </div>
        </div>

        <motion.div className="cta-bar" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}>
          <span className="cta-bar__text">
            {periodEvents !== null ? (
              <>
                <strong>{fmt(periodEvents)}</strong> records in{" "}
                <strong>{p.kind === "year" ? p.year : "your whole history"}</strong>, ready to unwrap.
              </>
            ) : (
              <>Custom range selected.</>
            )}
          </span>
          <button className="btn btn--lime" onClick={onGenerate}>
            Unwrap my {p.kind === "year" ? p.year : "story"} <Arrow />
          </button>
        </motion.div>
      </div>
    </div>
  );
}
