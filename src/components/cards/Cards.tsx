"use client";

import { animate, motion, useReducedMotion, type Variants } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { WrappedData } from "@/lib/analysis/wrapped";
import type { CardId } from "@/lib/story/cards";
import { INTERACTION_WEIGHTS, DOOMSCROLL_RULE, APP_TIME_RULE } from "@/lib/config/rules";
import { MONTHS_LONG, MONTHS_SHORT, formatDayKey, formatDuration, formatHour } from "@/lib/analysis/time";
import { Bookmark, Calendar, Clock as ClockIcon, Comment, Flame, Heart, Moon, Reel, StoryRing, Info, Send, Sparkle, Users } from "../icons";
import { SITE_HOST } from "@/lib/config/site";
import { setCircleTab, useCircleTab } from "./circleTab";
import "./cards.css";

export interface CardProps {
  w: WrappedData;
  /** The card is on screen: play its entrance. */
  active: boolean;
  /** Render the final state with no motion (thumbnails, image export). */
  still?: boolean;
  /** Username formatter, applies redaction when enabled. */
  name: (u: string) => string;
}

const EASE = [0.23, 1, 0.32, 1] as const;
const fmt = (n: number) => n.toLocaleString("en-US");

// ───────────────────────── motion primitives ─────────────────────────

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.15 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 14, filter: "blur(8px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.7, ease: EASE } },
};

const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 1.2, ease: EASE } },
};

const growY = (i: number): Variants => ({
  hidden: { scaleY: 0 },
  show: { scaleY: 1, transition: { duration: 0.9, ease: EASE, delay: 0.35 + i * 0.045 } },
});

const growX = (i: number): Variants => ({
  hidden: { scaleX: 0 },
  show: { scaleX: 1, transition: { duration: 1.1, ease: EASE, delay: 0.5 + i * 0.08 } },
});

function Shell({
  className,
  active,
  still,
  children,
  art,
  style,
}: {
  className: string;
  active: boolean;
  still?: boolean;
  children: ReactNode;
  art?: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <motion.div
      className={`card ${className} ${still ? "is-still" : ""}`}
      style={style}
      initial={still ? false : "hidden"}
      animate={active || still ? "show" : "hidden"}
      variants={stagger}
    >
      {art}
      <motion.div className="card__inner" variants={stagger}>
        {children}
      </motion.div>
    </motion.div>
  );
}

function Head({ left, right }: { left: string; right: string }) {
  return (
    <motion.div className="card__head" variants={fade}>
      <span>{left}</span>
      <span>{right}</span>
    </motion.div>
  );
}

function Foot({ children }: { children?: ReactNode }) {
  return (
    <motion.div className="card__foot" variants={fade}>
      <p>{children}</p>
      <span className="card__mark">
        <i />
        {SITE_HOST}
      </span>
    </motion.div>
  );
}

/**
 * One line of display type that shrinks (never grows) until it fits the
 * width of its container. Works in the scaled viewer and in image export,
 * because offsetWidth/scrollWidth ignore CSS transforms.
 */
function FitLine({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "";
      const avail = el.parentElement?.clientWidth ?? el.clientWidth;
      const need = el.scrollWidth;
      if (need > avail && need > 0) {
        const base = parseFloat(getComputedStyle(el).fontSize);
        el.style.fontSize = `${Math.floor(base * (avail / need) * 0.98)}px`;
      }
    };
    fit();
    void document.fonts?.ready.then(fit);
  }, [children]);
  return (
    <span ref={ref} className={className} style={{ display: "block", whiteSpace: "nowrap", width: "max-content", maxWidth: "none", ...style }}>
      {children}
    </span>
  );
}

/**
 * Font size (px) at which a formatted number fits `width`. Funnel Display's
 * tabular digits are ~0.56em wide and its comma ~0.28em at weight 700.
 */
function fitNumber(text: string, width: number, max: number) {
  let em = 0;
  for (const ch of text) em += /[0-9]/.test(ch) ? 0.56 : ch === "," || ch === "." ? 0.28 : 0.6;
  return Math.min(max, Math.floor(width / Math.max(em, 0.1)));
}

function CountUp({
  value,
  active,
  still,
  format = fmt,
  duration = 1.8,
}: {
  value: number;
  active: boolean;
  still?: boolean;
  format?: (n: number) => string;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  const instant = still || reduce;
  const [v, setV] = useState(instant ? value : 0);
  useEffect(() => {
    if (instant) {
      setV(value);
      return;
    }
    if (!active) {
      setV(0);
      return;
    }
    const c = animate(0, value, { duration, ease: EASE, delay: 0.25, onUpdate: (x) => setV(x) });
    return () => c.stop();
  }, [active, instant, value, duration]);
  return <span className="c-num">{format(Math.round(v))}</span>;
}

// ───────────────────────── art ─────────────────────────

function Rings({ color, style }: { color: string; style?: CSSProperties }) {
  return (
    <svg className="c-art" viewBox="0 0 400 400" style={style} aria-hidden>
      <g className="spin-slow">
        {[40, 80, 120, 160, 195].map((r, i) => (
          <circle
            key={r}
            cx="200"
            cy="200"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={i % 2 ? 1 : 1.5}
            strokeDasharray={i % 2 ? "2 8" : i === 4 ? "60 14" : undefined}
            opacity={0.55 - i * 0.07}
          />
        ))}
      </g>
    </svg>
  );
}

function Burst({ color, rays = 28, style }: { color: string; rays?: number; style?: CSSProperties }) {
  return (
    <svg className="c-art" viewBox="-100 -100 200 200" style={style} aria-hidden>
      <g className="spin-rev">
        {Array.from({ length: rays }, (_, i) => (
          <rect key={i} x="-1.6" y="-98" width="3.2" height={i % 2 ? 46 : 66} rx="1.6" fill={color} transform={`rotate(${(360 / rays) * i})`} />
        ))}
      </g>
    </svg>
  );
}

function Blobs({ colors }: { colors: [string, string, string] }) {
  return (
    <>
      <div className="cover__orb float-y" style={{ width: 280, height: 280, left: -90, top: -40, background: colors[0], opacity: 0.75 }} />
      <div className="cover__orb float-y" style={{ width: 240, height: 240, right: -100, top: 160, background: colors[1], opacity: 0.6, animationDelay: "-3s" }} />
      <div className="cover__orb float-y" style={{ width: 200, height: 200, left: 40, bottom: 40, background: colors[2], opacity: 0.35, animationDelay: "-5s" }} />
    </>
  );
}

// ───────────────────────── cards ─────────────────────────

function Cover({ w, active, still }: CardProps) {
  const short = w.settings.period.kind === "year";
  return (
    <Shell
      className="card--cover"
      active={active}
      still={still}
      art={
        <>
          <Blobs colors={["#6c4dff", "#ff4d2e", "#ff8bd1"]} />
          <Rings color="#f4efe6" style={{ width: 520, height: 520, right: -230, top: -140 }} />
        </>
      }
    >
      <Head left="Instagram Wrapped" right={w.periodLabel} />
      <motion.h1 className="c-display cover__title" variants={rise} style={{ fontSize: short ? 104 : 80 }}>
        {short ? (
          <>
            Your
            <br />
            {w.periodLabel},
          </>
        ) : (
          <>
            Your
            <br />
            Insta&shy;gram,
          </>
        )}
        <FitLine className="c-serif">developed.</FitLine>
      </motion.h1>
      <motion.p className="cover__sub" variants={rise}>
        Your likes, saves, favourite accounts and late-night scrolling, all from your own data.
      </motion.p>
      <div style={{ height: 34 }} />
      <Foot>Made on your device. Nothing was uploaded.</Foot>
    </Shell>
  );
}

function BigNumber({ w, active, still }: CardProps) {
  const rows: { label: string; v: number | null; Icon: typeof Heart }[] = [
    { label: "Likes", v: w.counts.likes, Icon: Heart },
    { label: "Story reactions & replies", v: w.counts.storyInteractions, Icon: StoryRing },
    { label: "Saves", v: w.counts.saves, Icon: Bookmark },
    { label: "Likes on comments", v: w.counts.commentLikes, Icon: Heart },
    { label: "Comments", v: w.counts.comments, Icon: Comment },
  ];
  const max = Math.max(1, ...rows.map((r) => r.v ?? 0));
  const size = fitNumber(fmt(w.totalInteractions), 296, 170);
  return (
    <Shell
      className="card--big"
      active={active}
      still={still}
      art={<Burst color="#170804" style={{ width: 460, height: 460, right: -250, top: -170, opacity: 0.1 }} />}
    >
      <Head left="01 · The big number" right={w.periodLabel} />
      <motion.div className="c-label" variants={rise} style={{ marginTop: 30, color: "#170804" }}>
        This {w.settings.period.kind === "year" ? "year" : "time"} you racked up
      </motion.div>
      <motion.div className="c-display big__num" variants={rise} style={{ "--size": `${size}px` } as CSSProperties}>
        <CountUp value={w.totalInteractions} active={active} still={still} />
      </motion.div>
      <motion.div className="c-serif big__caption" variants={rise}>
        likes, saves & more.
      </motion.div>
      <div className="breakdown">
        {rows.map((r, i) => (
          <motion.div className="breakdown__row" key={r.label} variants={rise}>
            <span className="breakdown__l">
              <r.Icon width={17} height={17} className="breakdown__i" />
              {r.label}
            </span>
            {r.v === null ? <span className="na">Not in your file</span> : <span className="v">{fmt(r.v)}</span>}
            {r.v !== null && (
              <div className="breakdown__bar">
                <motion.div variants={growX(i)} style={{ width: `${(r.v / max) * 100}%` }} />
              </div>
            )}
          </motion.div>
        ))}
      </div>
      <Foot>Every like, comment, save and story reaction in your Instagram file.</Foot>
    </Shell>
  );
}

function Heatmap({ w, active, still }: { w: WrappedData; active: boolean; still?: boolean }) {
  if (!w.heatmap) return null;
  const start = new Date(w.heatmap.startKey + "T00:00:00Z").getUTCDay();
  const max = Math.max(1, ...w.heatmap.days.map((d) => d.count));
  const cols = Math.ceil((w.heatmap.days.length + start) / 7);
  const cell = 5;
  const gap = 0.9;
  const width = cols * (cell + gap);
  return (
    <motion.svg
      className="heat"
      viewBox={`0 0 ${width} ${7 * (cell + gap)}`}
      width="100%"
      variants={fade}
      role="img"
      aria-label="Daily activity heatmap"
    >
      {w.heatmap.days.map((d, i) => {
        const idx = i + start;
        const x = Math.floor(idx / 7) * (cell + gap);
        const y = (idx % 7) * (cell + gap);
        const t = d.count / max;
        const op = d.count === 0 ? 0.07 : 0.22 + Math.sqrt(t) * 0.78;
        return (
          <rect key={d.key} x={x} y={y} width={cell} height={cell} rx={1.2} fill={d.count === 0 ? "#14110d" : "#2f2bff"} opacity={still || active ? op : 0} style={{ transition: still ? undefined : `opacity .6s ${0.6 + (x / width) * 0.9}s` }}>
            <title>{`${formatDayKey(d.key)}: ${d.count} interactions`}</title>
          </rect>
        );
      })}
    </motion.svg>
  );
}

function Year({ w, active, still }: CardProps) {
  const b = w.timeline.buckets;
  const max = Math.max(1, ...b.map((x) => x.count));
  const peakIdx = b.reduce((best, x, i) => (x.count > b[best].count ? i : best), 0);
  const peak = w.peaks.month;
  const [sel, setSel] = useState<number | null>(null);
  const shown = sel ?? peakIdx;
  const cur = b[shown];
  const isMonth = w.timeline.unit === "month";
  const curName = isMonth ? MONTHS_LONG[Number(cur.key.slice(5, 7)) - 1] : cur.key;
  const parts = (
    [
      [Heart, cur.parts.likes, "posts liked"],
      [StoryRing, cur.parts.story, "story reactions"],
      [Heart, cur.parts.commentLikes, "comments liked"],
      [Comment, cur.parts.comments, "comments written"],
      [Bookmark, cur.parts.saves, "posts saved"],
    ] as const
  ).filter(([, v]) => v > 0);
  const partial = w.partialCoverage[0];
  return (
    <Shell className="card--year" active={active} still={still}>
      <Head left="02 · Your year in activity" right={w.periodLabel} />
      <motion.h2 className="c-display year__title" variants={rise}>
        {isMonth && peak ? (
          <>
            {peak.label.split(" ")[0]}
            <br />
            <span className="c-serif">ran the show.</span>
          </>
        ) : (
          <>
            Year by
            <br />
            <span className="c-serif">year.</span>
          </>
        )}
      </motion.h2>
      <motion.div className="year__readout" variants={rise} aria-live="polite">
        <div className="year__readout-head">
          <strong>{curName}</strong>
          <span>{fmt(cur.count)} things you did</span>
        </div>
        <div className="year__parts">
          {parts.length ? (
            parts.map(([Icon, v, l]) => (
              <span key={l}>
                <Icon width={13} height={13} /> <b>{fmt(v)}</b> {l}
              </span>
            ))
          ) : (
            <span>No recorded activity</span>
          )}
        </div>
      </motion.div>
      <div className="months" role="group" aria-label={`Interactions per ${isMonth ? "month" : "year"}. Tap a bar for details.`}>
        {b.map((x, i) => (
          <button
            type="button"
            className={`months__col ${i === shown ? "is-sel" : ""}`}
            key={x.key}
            data-tap="month_bar"
            aria-pressed={i === shown}
            aria-label={`${isMonth ? MONTHS_LONG[Number(x.key.slice(5, 7)) - 1] : x.key}: ${fmt(x.count)}`}
            onClick={() => setSel(i)}
            tabIndex={still ? -1 : 0}
          >
            <span className="months__track">
              <motion.span
                className={`months__bar ${i === peakIdx ? "months__bar--peak" : ""}`}
                style={{ height: `${(x.count / max) * 100}%` }}
                variants={growY(i)}
              />
            </span>
            <span className="months__lbl">{isMonth ? MONTHS_SHORT[Number(x.key.slice(5, 7)) - 1][0] : x.label}</span>
          </button>
        ))}
      </div>
      <Heatmap w={w} active={active} still={still} />
      <div className="stats3">
        <motion.div className="stat" variants={rise}>
          <Calendar className="stat__i" width={18} height={18} />
          <div className="stat__v">{fmt(w.activeDays)}</div>
          <div className="stat__l">days you were on</div>
        </motion.div>
        <motion.div className="stat" variants={rise}>
          <Flame className="stat__i" width={18} height={18} />
          <div className="stat__v">{w.longestStreak}</div>
          <div className="stat__l">days in a row, your best streak</div>
        </motion.div>
        <motion.div className="stat" variants={rise}>
          <Users className="stat__i" width={18} height={18} />
          <div className="stat__v">{fmt(w.distinctAccounts)}</div>
          <div className="stat__l">accounts you reacted to</div>
        </motion.div>
      </div>
      <Foot>
        {partial
          ? `Your file only has ${partial.label.toLowerCase()} from ${formatDayKey(partial.sinceKey)} on, so the months after that look busier.`
          : `Taller bar, busier month. Times shown in ${w.settings.timeZone.replace(/_/g, " ")}.`}
      </Foot>
    </Shell>
  );
}

function Creators({ w, active, still, name }: CardProps) {
  const chosen = useCircleTab();
  const hasPublic = w.topCreators.length > 0;
  const showTabs = w.messagesPresent && hasPublic;
  const tab = !hasPublic ? "private" : showTabs ? chosen : "public";
  const chats = w.chats;
  return (
    <Shell
      className={`card--creators ${showTabs ? "has-tabs" : ""}`}
      active={active}
      still={still}
      art={<Rings color="#ffcf6b" style={{ width: 420, height: 420, right: -210, top: -150 }} />}
    >
      <Head left="03 · Inner circle" right={w.periodLabel} />
      <motion.h2 className="c-display creators__title" variants={rise}>
        Your inner
        <br />
        <span className="c-serif">circle.</span>
      </motion.h2>
      {showTabs && (
        <motion.div className="ctabs" role="tablist" aria-label="Which list" variants={rise}>
          {(["public", "private"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className={`ctabs__tab ${tab === t ? "is-on" : ""}`}
              data-tap={`circle_tab_${t}`}
              onClick={() => setCircleTab(t)}
              tabIndex={still ? -1 : 0}
            >
              {t === "public" ? "Public" : "Private"}
              <small>{t === "public" ? "likes, comments" : "chats"}</small>
            </button>
          ))}
        </motion.div>
      )}
      {tab === "public" ? (
        <div className="ranks" key="public">
          <div className="ranks__list" data-scroll>
            {w.topCreators.map((c, i) => (
              <motion.div className={`rank ${i === 0 ? "rank--first" : ""}`} key={c.username} variants={rise}>
                <span className="rank__n">{i + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="rank__name">@{name(c.username)}</div>
                  <div className="rank__meta">
                    {c.likes > 0 && (
                      <span title="Likes">
                        <Heart width={13} height={13} /> {fmt(c.likes)}
                      </span>
                    )}
                    {c.comments > 0 && (
                      <span title="Comments">
                        <Comment width={13} height={13} /> {fmt(c.comments)}
                      </span>
                    )}
                    {c.saves > 0 && (
                      <span title="Saves">
                        <Bookmark width={13} height={13} /> {fmt(c.saves)}
                      </span>
                    )}
                    {c.story > 0 && (
                      <span title="Story reactions">
                        <StoryRing width={13} height={13} /> {fmt(c.story)}
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ) : chats && chats.people.length ? (
        <div className="ranks ranks--chats" key="private">
          <motion.div className="chats__sum" variants={rise}>
            <b>{fmt(chats.totalMessages)}</b> messages with <b>{fmt(chats.peopleCount)}</b> {chats.peopleCount === 1 ? "person" : "people"}
          </motion.div>
          <div className="ranks__list" data-scroll>
            {chats.people.map((p, i) => (
              <motion.div className={`rank ${i === 0 ? "rank--first" : ""}`} key={`${p.name}-${i}`} variants={rise}>
                <span className="rank__n">{i + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="rank__name">{name(p.name)}</div>
                  <div className="rank__meta">
                    <span title="Messages">
                      <Send width={13} height={13} /> {fmt(p.messages)}
                    </span>
                    <span title="Days you chatted">
                      <Calendar width={13} height={13} /> {fmt(p.days)} {p.days === 1 ? "day" : "days"}
                    </span>
                    {p.shares > 0 && (
                      <span title="Posts and Reels shared">
                        <Reel width={13} height={13} /> {fmt(p.shares)}
                      </span>
                    )}
                    {p.sent !== null && p.messages > 0 && (
                      <span title="Messages you sent">{Math.round((p.sent / p.messages) * 100)}% from you</span>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ) : (
        <motion.div className="chats__empty" variants={rise} key="empty">
          <Send width={22} height={22} />
          <p>
            {chats
              ? "No one-on-one chats in this period."
              : "Chats aren’t counted yet. Go back to the data screen and turn on Count my chats."}
          </p>
        </motion.div>
      )}
      <Foot>
        {tab === "public"
          ? `Points: like ${INTERACTION_WEIGHTS.like}, story reaction ${INTERACTION_WEIGHTS.story_interaction}, save ${INTERACTION_WEIGHTS.save}, comment ${INTERACTION_WEIGHTS.comment}. Our scoring, not Instagram’s.`
          : "From your one-on-one chats, most messages first. We never read what was said."}
      </Foot>
    </Shell>
  );
}

function Saved({ w, active, still, name }: CardProps) {
  const s = w.saved!;
  const hoursPer = s.count ? (w.daysInPeriod * 24) / s.count : 0;
  const every =
    hoursPer < 1 ? `${Math.round(hoursPer * 60)} minutes` : hoursPer < 48 ? `${Math.round(hoursPer)} hours` : `${Math.round(hoursPer / 24)} days`;
  return (
    <Shell
      className="card--saved"
      active={active}
      still={still}
      art={<Burst color="#11140a" rays={18} style={{ width: 380, height: 380, right: -170, bottom: 60, opacity: 0.1 }} />}
    >
      <Head left="04 · Your saved-content era" right={w.periodLabel} />
      <motion.div className="c-label" variants={rise} style={{ marginTop: 30, color: "#11140a" }}>
        You saved
      </motion.div>
      <motion.div className="c-display saved__num" variants={rise}>
        <CountUp value={s.count} active={active} still={still} />
      </motion.div>
      <motion.div className="c-serif saved__lead" variants={rise}>
        posts for later.
      </motion.div>
      <motion.p className="saved__aside" variants={rise}>
        That’s about one every {every}.
        {s.busiestMonth ? ` You saved the most in ${s.busiestMonth.label}.` : ""}
      </motion.p>
      <div className="saved__list">
        {s.topCreators.length > 0 && (
          <motion.div className="c-label" variants={rise} style={{ marginBottom: 6 }}>
            Most saved from
          </motion.div>
        )}
        {s.topCreators.map((c) => (
          <motion.div className="mini-row" key={c.username} variants={rise}>
            <span>@{name(c.username)}</span>
            <span>{fmt(c.count)} saves</span>
          </motion.div>
        ))}
        {s.oldestEver && (
          <motion.div className="mini-row" variants={rise}>
            <span>Your oldest save</span>
            <span>{formatDayKey(s.oldestEver.dayKey, { year: true })}</span>
          </motion.div>
        )}
      </div>
      <Foot>
        Only counts posts you still had saved when you downloaded your data.
        {s.identifiedShare < 0.9 ? ` ${Math.round((1 - s.identifiedShare) * 100)}% didn’t say who posted them.` : ""}
      </Foot>
    </Shell>
  );
}

const PERSONA_GLYPH: Record<string, string> = {
  "night-owl": "☾",
  collector: "✦",
  "social-butterfly": "✺",
  explorer: "✷",
  "reels-regular": "▶",
  "quiet-observer": "◉",
  "double-tapper": "♥",
};

function Personality({ w, active, still }: CardProps) {
  const p = w.personality.primary;
  const words = p.name.replace(/^The /, "").split(" ");
  const longest = Math.max(...words.map((x) => x.length));
  const size = longest > 9 ? 62 : longest > 7 ? 72 : 86;
  return (
    <Shell
      className="card--persona"
      active={active}
      still={still}
      art={
        <>
          <Burst color="#1d0716" rays={36} style={{ width: 520, height: 520, left: -80, top: -200, opacity: 0.12 }} />
          <motion.div
            className="c-art"
            variants={{ hidden: { scale: 0.4, rotate: -40, opacity: 0 }, show: { scale: 1, rotate: 0, opacity: 1, transition: { duration: 1.4, ease: EASE, delay: 0.2 } } }}
            style={{ right: 24, top: 52, fontSize: 118, lineHeight: 1, color: "#1d0716" }}
          >
            {PERSONA_GLYPH[p.key] ?? "✦"}
          </motion.div>
        </>
      }
    >
      <Head left="05 · Your Instagram personality" right={w.periodLabel} />
      <motion.div className="c-serif persona__you" variants={rise}>
        You’re
      </motion.div>
      <motion.h2 className="c-display persona__name" variants={rise} style={{ fontSize: size }}>
        <span style={{ fontSize: "0.45em", display: "block", letterSpacing: "-0.02em" }}>The</span>
        {words.map((word, i) => (
          <FitLine key={i}>{word}</FitLine>
        ))}
      </motion.h2>
      <motion.div className="persona__tag" variants={rise}>
        {p.tagline}
      </motion.div>
      <motion.div className="evidence" variants={rise}>
        <b>Why</b>
        {p.evidence}
      </motion.div>
      <Foot>Just for fun. It’s based on a few simple rules, not a real personality test.</Foot>
    </Shell>
  );
}

/**
 * A real 12-hour clock face: 12 at the top, 3 at the right. AM hours are the
 * inner ring, PM hours the outer ring, and the hand points at the peak hour.
 */
function Clock({ hours, active, still, peak }: { hours: number[]; active: boolean; still?: boolean; peak: number }) {
  const max = Math.max(1, ...hours);
  const size = 276;
  const c = size / 2;
  const bands = { am: [22, 64], pm: [74, 112] } as const;
  const show = active || still;
  const angle = (h: number) => (((h % 12) * 30 - 90) * Math.PI) / 180;
  const pt = (h: number, r: number) => [c + Math.cos(angle(h)) * r, c + Math.sin(angle(h)) * r] as const;
  const handEnd = pt(peak, (peak < 12 ? bands.am[0] : bands.pm[0]) - 6);
  return (
    <svg className="clock" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Activity by hour on a 12-hour clock. Peak at ${formatHour(peak)}.`}>
      <circle cx={c} cy={c} r={bands.pm[1] + 6} fill="none" stroke="rgba(255,243,224,.12)" />
      <circle cx={c} cy={c} r={(bands.am[1] + bands.pm[0]) / 2} fill="none" stroke="rgba(255,243,224,.08)" strokeDasharray="1.5 4" />
      {Array.from({ length: 60 }, (_, m) => {
        const a = ((m * 6 - 90) * Math.PI) / 180;
        const r1 = bands.pm[1] + 6;
        const r2 = r1 - (m % 5 === 0 ? 5 : 2.5);
        return <line key={m} x1={c + Math.cos(a) * r1} y1={c + Math.sin(a) * r1} x2={c + Math.cos(a) * r2} y2={c + Math.sin(a) * r2} stroke="rgba(255,243,224,.28)" strokeWidth={m % 5 === 0 ? 1.4 : 0.8} />;
      })}
      {hours.map((v, h) => {
        const [r0, r1] = h < 12 ? bands.am : bands.pm;
        const L = Math.max(3, (v / max) * (r1 - r0));
        const [x1, y1] = pt(h, r0);
        const [x2, y2] = pt(h, r0 + L);
        return (
          <motion.line
            key={h}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={h === peak ? "#ffb547" : h < 12 ? "rgba(255,181,71,.34)" : "rgba(255,181,71,.52)"}
            strokeWidth={h < 12 ? 6 : 9}
            strokeLinecap="round"
            initial={still ? false : { opacity: 0, scale: 0.3 }}
            animate={show ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.3 }}
            style={{ originX: `${c}px`, originY: `${c}px`, transformBox: "view-box" }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.35 + (h % 12) * 0.035 + (h < 12 ? 0 : 0.12) }}
          >
            <title>{`${formatHour(h)}: ${fmt(v)}`}</title>
          </motion.line>
        );
      })}
      {(
        [
          [0, "12"],
          [3, "3"],
          [6, "6"],
          [9, "9"],
        ] as const
      ).map(([h, l]) => {
        const [x, y] = pt(h, bands.pm[1] + 20);
        return (
          <text key={l} x={x} y={y + 3.5} textAnchor="middle" fill="rgba(255,243,224,.6)" fontSize="11" fontFamily="Funnel Sans Variable, sans-serif" fontWeight={600}>
            {l}
          </text>
        );
      })}
      <motion.line
        x1={c}
        y1={c}
        x2={handEnd[0]}
        y2={handEnd[1]}
        stroke="#fff3e0"
        strokeWidth={2.5}
        strokeLinecap="round"
        initial={still ? false : { pathLength: 0, opacity: 0 }}
        animate={show ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
        transition={{ duration: 0.7, ease: EASE, delay: 0.9 }}
      />
      <circle cx={c} cy={c} r={4} fill="#ffb547" />
    </svg>
  );
}

function Rhythm({ w, active, still }: CardProps) {
  const peak = w.peaks.hour ?? 0;
  const late = w.lateNightShare ?? 0;
  return (
    <Shell className="card--rhythm" active={active} still={still}>
      <Head left="06 · Your peak hour" right={w.periodLabel} />
      <motion.div className="c-serif rhythm__lead" variants={rise}>
        You were most alive at
      </motion.div>
      <motion.div className="c-display rhythm__peak" variants={rise}>
        {formatHour(peak)}
      </motion.div>
      <motion.div variants={fade}>
        <Clock hours={w.hours} active={active} still={still} peak={peak} />
        <div className="clock__legend">
          <span><i className="am" /> AM inner ring</span>
          <span><i className="pm" /> PM outer ring</span>
        </div>
      </motion.div>
      <div className="stats3" style={{ marginTop: 8 }}>
        <motion.div className="stat" variants={rise}>
          <Calendar className="stat__i" width={18} height={18} />
          <div className="stat__v">{w.peaks.weekday?.label.slice(0, 3) ?? "None"}</div>
          <div className="stat__l">busiest weekday</div>
        </motion.div>
        <motion.div className="stat" variants={rise}>
          <Moon className="stat__i" width={18} height={18} />
          <div className="stat__v">{Math.round(late * 100)}%</div>
          <div className="stat__l">late at night ({formatHour(w.settings.lateNightStartHour)} to {formatHour(w.settings.lateNightEndHour)})</div>
        </motion.div>
        <motion.div className="stat" variants={rise}>
          <ClockIcon className="stat__i" width={18} height={18} />
          <div className="stat__v">{w.weekendAvg ? (w.weekendAvg / Math.max(w.weekdayAvg, 0.01)).toFixed(1) : "0"}×</div>
          <div className="stat__l">weekends vs weekdays</div>
        </motion.div>
      </div>
      <Foot>Read it like a wall clock: 12 is at the top. Times shown in {w.settings.timeZone.replace(/_/g, " ")}.</Foot>
    </Shell>
  );
}

function Reels({ w, active, still, name }: CardProps) {
  const r = w.reels!;
  const monthly = r.byMonth.length >= 2;
  const series = monthly ? r.byMonth : r.byDay ?? r.byMonth;
  const sMax = Math.max(1, ...series.map((x) => x.count));
  const sPeak = series.reduce((best, x, i) => (x.count > series[best].count ? i : best), 0);
  return (
    <Shell
      className="card--reels"
      active={active}
      still={still}
      art={<Rings color="#fff6f9" style={{ width: 380, height: 380, right: -200, top: 140 }} />}
    >
      <Head left="07 · The Reels report" right={r.isRecentOnly ? "Recent" : w.periodLabel} />
      <motion.h2 className="c-display reels__title" variants={rise}>
        {r.isRecentOnly ? (
          <>
            Recent Reels
            <br />
            <span className="c-serif">activity.</span>
          </>
        ) : (
          <>
            Your year
            <br />
            <span className="c-serif">in Reels.</span>
          </>
        )}
      </motion.h2>
      <motion.span className="cov-pill" variants={rise}>
        ● {formatDayKey(r.coverageStart)} to {formatDayKey(r.coverageEnd)} · {r.coverageDays} days of history
      </motion.span>
      <motion.div className="c-display reels__num" variants={rise}>
        <CountUp value={r.events} active={active} still={still} />
      </motion.div>
      <motion.div className="c-serif" variants={rise} style={{ fontSize: 22, lineHeight: 1 }}>
        Reels and videos you watched
      </motion.div>
      <motion.div className="wk__head" variants={rise}>
        <span>{monthly ? "Month by month" : "Day by day"}</span>
        <span>{monthly ? `${fmt(Math.round(r.events / r.byMonth.length))} a month on average` : `${fmt(Math.round(r.events / Math.max(1, r.coverageDays)))} a day on average`}</span>
      </motion.div>
      <div className="wk" style={{ gridTemplateColumns: `repeat(${series.length}, 1fr)`, gap: series.length > 16 ? 2 : 5 }}>
        {series.map((x, i) => (
          <div className="wk__col" key={x.key} title={`${x.label}: ${fmt(x.count)}`}>
            <motion.div className={`wk__bar ${i === sPeak ? "wk__bar--peak" : ""}`} style={{ height: `${(x.count / sMax) * 100}%` }} variants={growY(Math.min(i, 12))} />
            <span className="wk__lbl">
              {monthly
                ? series.length <= 12 || i % Math.ceil(series.length / 8) === 0
                  ? MONTHS_SHORT[Number(x.key.slice(5, 7)) - 1]
                  : ""
                : i === 0 || i === series.length - 1
                  ? x.label.replace(/^(\w{3})\w*/, "$1")
                  : ""}
            </span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 12 }}>
        <motion.div className="mini-row" variants={rise}>
          <span>Your biggest Reels day</span>
          <span>
            {r.peakDay.label} · {fmt(r.peakDay.count)}
          </span>
        </motion.div>
        {r.topAuthors[0] && (
          <motion.div className="mini-row" variants={rise}>
            <span>You watched the most from</span>
            <span>@{name(r.topAuthors[0].username)}</span>
          </motion.div>
        )}
      </div>
      <Foot>
        From the watch history in your Instagram file. It can miss some Reels, and rewatches count again.
        {r.isRecentOnly ? " Only covers the dates above." : ""}
      </Foot>
    </Shell>
  );
}

function Doomscroll({ w, active, still }: CardProps) {
  const r = w.reels!;
  const s = r.sessions!;
  const mins = Math.round(r.estimatedSeconds / 60);
  const days = r.coverageDays;
  const perDay = Math.round(mins / Math.max(1, r.coverageDays));
  return (
    <Shell
      className="card--doom"
      active={active}
      still={still}
      art={
        <>
          {[18, 300].map((left, k) => (
            <div className="ticker" key={left} style={{ left }}>
              <div className="ticker__track" style={{ animationDuration: `${5 + k * 2}s` }}>
                {Array.from({ length: 16 }, (_, i) => (
                  <div key={i} style={{ opacity: 0.4 + ((i * 37) % 60) / 100 }} />
                ))}
              </div>
            </div>
          ))}
        </>
      }
    >
      <Head left="08 · The doomscroll report" right="Estimate" />
      <motion.h2 className="c-display doom__title" variants={rise}>
        {r.isRecentOnly ? (
          <>
            Last {days} {days === 1 ? "day" : "days"}
            <br />
            <span className="c-serif">on Reels.</span>
          </>
        ) : (
          <>
            Time on
            <br />
            <span className="c-serif">Reels.</span>
          </>
        )}
      </motion.h2>
      <motion.div className="c-display doom__span" variants={rise} style={{ fontSize: fitNumber(`${fmt(mins)}`, 200, r.isRecentOnly ? 56 : 84) }}>
        {fmt(mins)}
        <span className="doom__unit">min</span>
      </motion.div>
      <motion.p className="doom__span-note" variants={rise}>
        ≈ {formatDuration(r.estimatedSeconds)} · about {fmt(perDay)} min a day
        {r.isRecentOnly ? "" : ` (${formatDayKey(r.coverageStart)} to ${formatDayKey(r.coverageEnd)})`}
      </motion.p>
      {r.projectedYearMinutes !== null && (
        <motion.div className="doom__year" variants={rise}>
          <div className="doom__year-v">
            ≈ {fmt(r.projectedYearMinutes)} <small>min a year</small>
          </div>
          <div className="doom__year-l">if every day was like your last {days}. A guess, not a real count.</div>
          <div className="doom__why">
            <Info width={13} height={13} />
            <span>
              <b>Why only {days} {days === 1 ? "day" : "days"}?</b> Instagram only gave us your watch history from{" "}
              {formatDayKey(r.coverageStart)} to {formatDayKey(r.coverageEnd)}. That’s their limit, not ours.
            </span>
          </div>
        </motion.div>
      )}
      <motion.div className="doom__grid-head" variants={rise}>
        {r.isRecentOnly ? `From the same ${days} ${days === 1 ? "day" : "days"}` : "Your sessions"}
      </motion.div>
      <motion.div className="doom__grid" variants={rise}>
        <div className="doom__cell">
          <Flame className="stat__i" width={16} height={16} />
          <div className="stat__v">{formatDuration(s.longestBySpan.spanSeconds)}</div>
          <div className="stat__l">longest binge</div>
        </div>
        <div className="doom__cell">
          <Reel className="stat__i" width={16} height={16} />
          <div className="stat__v">{fmt(s.longestByEvents.eventCount)}</div>
          <div className="stat__l">Reels in one go</div>
        </div>
        <div className="doom__cell">
          <Moon className="stat__i" width={16} height={16} />
          <div className="stat__v">{fmt(s.afterMidnight)}</div>
          <div className="stat__l">late-night scrolls</div>
        </div>
        <div className="doom__cell">
          <ClockIcon className="stat__i" width={16} height={16} />
          <div className="stat__v">
            {fmt(s.doomscrolls)}
            <small> / {fmt(s.count)}</small>
          </div>
          <div className="stat__l">doomscrolls</div>
        </div>
      </motion.div>
      <Foot>
        A guess based on when each Reel started. Doomscroll = {DOOMSCROLL_RULE.minEvents}+ Reels or {DOOMSCROLL_RULE.minSpanMinutes}+ min without a break.
      </Foot>
    </Shell>
  );
}

function AppTime({ w, active, still }: CardProps) {
  const t = w.appTime!;
  const mins = Math.round(t.seconds / 60);
  const big = fmt(mins);
  const months = w.timeline.unit === "month" ? w.timeline.buckets.map((b) => ({ key: b.key, count: t.byMonth.find((m) => m.key === b.key)?.count ?? 0 })) : t.byMonth;
  const max = Math.max(1, ...months.map((m) => m.count));
  const peak = months.reduce((best, x, i) => (x.count > months[best].count ? i : best), 0);
  const perActive = Math.round(mins / Math.max(1, t.activeDays));
  return (
    <Shell className="card--apptime" active={active} still={still} art={<Rings color="#2a1206" style={{ width: 420, height: 420, right: -220, top: -170, opacity: 0.5 }} />}>
      <Head left="09 · Time on Instagram" right="Estimate" />
      <motion.div className="c-serif apptime__pre" variants={rise}>
        You spent at least
      </motion.div>
      <motion.div className="c-display apptime__num" variants={rise} style={{ fontSize: fitNumber(big, 190, 112) }}>
        {big}
        <span className="apptime__unit">min</span>
      </motion.div>
      <motion.p className="apptime__note" variants={rise}>
        on Instagram, across {fmt(t.sessions)} sessions on {fmt(t.activeDays)} days.
      </motion.p>
      <div className="wk apptime__bars" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)`, gap: months.length > 16 ? 2 : 4 }}>
        {months.map((x, i) => (
          <div className="wk__col" key={x.key} title={`${x.key}: ${fmt(x.count)} min`}>
            <motion.div className={`wk__bar ${i === peak ? "wk__bar--peak" : ""}`} style={{ height: `${(x.count / max) * 100}%` }} variants={growY(Math.min(i, 12))} />
            <span className="wk__lbl">{months.length <= 12 ? MONTHS_SHORT[Number(x.key.slice(5, 7)) - 1].slice(0, 1) : ""}</span>
          </div>
        ))}
      </div>
      <motion.div className="stats3" variants={rise}>
        <div className="stat">
          <div className="stat__v">{fmt(perActive)} min</div>
          <div className="stat__l">a day, on days you showed up</div>
        </div>
        <div className="stat">
          <div className="stat__v">{fmt(Math.round(t.longest.spanSeconds / 60))} min</div>
          <div className="stat__l">longest session</div>
        </div>
        <div className="stat">
          <div className="stat__v">{fmt(Math.round(t.sessions / Math.max(1, t.activeDays)))}</div>
          <div className="stat__l">times a day you opened it</div>
        </div>
      </motion.div>
      <motion.div className="apptime__why" variants={rise}>
        <Info width={13} height={13} />
        <span>
          <b>Why “at least”?</b> Instagram doesn’t export screen time, so we add up sessions from everything that left a timestamp.
          {t.richFrom && t.richPerDay !== null && t.sparsePerDay !== null
            ? ` From ${formatDayKey(t.richFrom)} your export also logs every Reel you watched, and you average ${fmt(t.richPerDay)} min a day. Before that, only likes, comments and saves were logged, which shows up as ${fmt(t.sparsePerDay)} min a day. Your real year is likely higher.`
            : " Scrolling without tapping leaves no trace, so your real number is higher."}
        </span>
      </motion.div>
      <Foot>A new session starts after {APP_TIME_RULE.gapMinutes} quiet minutes.</Foot>
    </Shell>
  );
}

const VERB: Record<string, string> = {
  like: "You liked a post from",
  comment: "You commented on a post by",
  save: "You saved a post from",
  story_interaction: "You reacted to a story by",
  comment_like: "You liked a comment by",
};

function Memories({ w, active, still, name }: CardProps) {
  const items: { when: string; what: string }[] = [];
  const say = (m: NonNullable<WrappedData["first"]>) =>
    m.username ? `${VERB[m.eventType] ?? "Activity with"} @${name(m.username)}` : (VERB[m.eventType] ?? "Your first recorded activity").replace(/ (from|by|on a post by)$/, "");
  if (w.first) items.push({ when: `First thing you did · ${w.first.label}`, what: say(w.first) });
  if (w.follows?.firstInPeriod?.username)
    items.push({ when: `First follow · ${w.follows.firstInPeriod.label.split(" · ")[0]}`, what: `You followed @${name(w.follows.firstInPeriod.username)}` });
  if (w.peaks.day) items.push({ when: `Biggest day · ${w.peaks.day.label}`, what: `${fmt(w.peaks.day.count)} likes, saves and comments in one day` });
  if (w.saved?.oldestEver)
    items.push({ when: `Oldest save · ${formatDayKey(w.saved.oldestEver.dayKey, { year: true })}`, what: "Still sitting in your collection" });
  if (w.last) items.push({ when: `Latest thing you did · ${w.last.label}`, what: say(w.last) });
  return (
    <Shell className="card--memories" active={active} still={still}>
      <Head left="10 · Digital memories" right={w.periodLabel} />
      <motion.h2 className="c-display mem__title" variants={rise}>
        The bits
        <br />
        <span className="c-serif">in between.</span>
      </motion.h2>
      <div className="timeline">
        {items.slice(0, 5).map((it) => (
          <motion.div className="tl" key={it.when} variants={rise}>
            <div className="tl__when">{it.when}</div>
            <div className="tl__what">{it.what}</div>
          </motion.div>
        ))}
      </div>
      <Foot>Your first and latest activity in {w.periodLabel}, in your time zone.</Foot>
    </Shell>
  );
}

function Barcode({ seed }: { seed: string }) {
  const bars = useMemo(() => {
    let h = 2166136261;
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return Array.from({ length: 64 }, (_, i) => {
      h = Math.imul(h ^ i, 16777619);
      return 1 + (Math.abs(h) % 3);
    });
  }, [seed]);
  return (
    <div className="barcode" aria-hidden>
      {bars.map((wdt, i) => (
        <span key={i} style={{ width: wdt, opacity: i % 7 === 3 ? 0 : 1 }} />
      ))}
    </div>
  );
}

function Summary({ w, active, still, name }: CardProps) {
  const rows: [string, string, typeof Heart?][] = [];
  if (w.counts.likes !== null) rows.push(["Likes", fmt(w.counts.likes), Heart]);
  if (w.counts.comments !== null) rows.push(["Comments", fmt(w.counts.comments), Comment]);
  if (w.counts.saves !== null) rows.push(["Saves", fmt(w.counts.saves), Bookmark]);
  if (w.counts.storyInteractions !== null) rows.push(["Story reactions", fmt(w.counts.storyInteractions), StoryRing]);
  if (w.topCreators[0]) rows.push(["Top creator", `@${name(w.topCreators[0].username)}`, Users]);
  if (w.peaks.month) rows.push(["Busiest month", w.peaks.month.label, Calendar]);
  if (w.peaks.hour !== null) rows.push(["Peak hour", formatHour(w.peaks.hour), ClockIcon]);
  if (w.appTime && w.appTime.sessions >= APP_TIME_RULE.minSessions)
    rows.push(["Time on Instagram", `${fmt(Math.round(w.appTime.seconds / 60))}+ min`, ClockIcon]);
  if (w.reels && w.reels.events >= 20) rows.push([w.reels.isRecentOnly ? "Recent Reels" : "Reels watched", fmt(w.reels.events), Reel]);
  rows.push(["Personality", w.personality.primary.name.replace(/^The /, ""), Sparkle]);
  return (
    <Shell
      className="card--summary"
      active={active}
      still={still}
      art={<Blobs colors={["#6c4dff", "#ff2e7e", "#ffcf6b"]} />}
    >
      <Head left="That’s a wrap" right={w.periodLabel} />
      <motion.div
        className="receipt"
        variants={{ hidden: { y: -380, opacity: 0 }, show: { y: 0, opacity: 1, transition: { duration: 1.3, ease: EASE, delay: 0.2 } } }}
      >
        <div className="receipt__brand">
          Insta <span className="c-serif">wrapped</span>
          <br />
          {w.periodLabel}
        </div>
        <div className="receipt__meta">
          <span>{w.settings.timeZone.split("/").pop()?.replace(/_/g, " ")}</span>
          <span>{fmt(w.activeDays)} days on the app</span>
        </div>
        <div className="receipt__rule" />
        {rows.map(([k, v, Icon]) => (
          <div className="receipt__row" key={k}>
            <span className="k">
              {Icon && <Icon width={13} height={13} className="receipt__i" />}
              {k}
            </span>
            <span className="dots" />
            <span className="v">{v}</span>
          </div>
        ))}
        <div className="receipt__rule" />
        <div className="receipt__total">
          <span>TOTAL ACTIVITY</span>
          <span className="v">{fmt(w.totalInteractions)}</span>
        </div>
        <Barcode seed={`${w.totalInteractions}-${w.periodLabel}`} />
        <div className="receipt__thanks">THANK YOU FOR SCROLLING · KEEP THIS RECEIPT</div>
      </motion.div>
      <Foot>Your data never left this device.</Foot>
    </Shell>
  );
}

export const CARD_COMPONENTS: Record<CardId, (p: CardProps) => ReactNode> = {
  cover: Cover,
  "big-number": BigNumber,
  year: Year,
  creators: Creators,
  saved: Saved,
  personality: Personality,
  rhythm: Rhythm,
  reels: Reels,
  doomscroll: Doomscroll,
  "app-time": AppTime,
  memories: Memories,
  summary: Summary,
};

/** Ambient colour behind the viewer for each card. */
export const CARD_AMBIENT: Record<CardId, string> = {
  cover: "radial-gradient(circle at 30% 30%, #6c4dff, transparent 60%), radial-gradient(circle at 70% 70%, #ff4d2e, transparent 60%)",
  "big-number": "radial-gradient(circle at 50% 50%, #ff4d2e, transparent 65%)",
  year: "radial-gradient(circle at 50% 50%, #2f2bff, transparent 60%)",
  creators: "radial-gradient(circle at 50% 50%, #2f2bff, transparent 65%)",
  saved: "radial-gradient(circle at 50% 50%, #9ab82a, transparent 60%)",
  personality: "radial-gradient(circle at 50% 50%, #ff8bd1, transparent 60%)",
  rhythm: "radial-gradient(circle at 50% 50%, #b86b00, transparent 60%)",
  reels: "radial-gradient(circle at 50% 50%, #ff2e7e, transparent 60%)",
  doomscroll: "radial-gradient(circle at 50% 50%, #5a7a00, transparent 60%)",
  "app-time": "radial-gradient(circle at 50% 50%, #ff8a4c, transparent 60%)",
  memories: "radial-gradient(circle at 50% 50%, #c2410c, transparent 60%)",
  summary: "radial-gradient(circle at 30% 30%, #6c4dff, transparent 60%), radial-gradient(circle at 70% 70%, #ff2e7e, transparent 60%)",
};

export function StoryCard({ id, ...props }: CardProps & { id: CardId }) {
  const C = CARD_COMPONENTS[id];
  return <C {...props} />;
}
