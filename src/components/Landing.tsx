"use client";

import { AnimatePresence, motion, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { EXPORT_GUIDES, EXPORT_GUIDE_UPDATED, NOT_NEEDED, RECOMMENDED_CATEGORIES, type Platform } from "@/lib/config/exportGuide";
import { Android, Apple, Arrow, Globe, Lock, Phone, Sparkle } from "./icons";
import { track } from "@/lib/analytics";
import { TrackSeen } from "./analytics/TrackSeen";
import { KindBadge, Logo } from "./ui";
import { ShaderField } from "./ShaderField";
import { RemindMe } from "./RemindMe";
import { IN_APP_HINT, inAppBrowser } from "@/lib/inApp";

const EASE = [0.23, 1, 0.32, 1] as const;

export interface LandingProps {
  onFiles: (files: File[], method: "drop" | "picker") => void;
  onDemo: () => void;
  error: { message: string; hint?: string } | null;
  notice: string | null;
}

export function Landing({ onFiles, onDemo, error, notice }: LandingProps) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 20);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (error) document.querySelector(".drop")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  return (
    <>
      <nav className={`nav ${scrolled ? "nav--scrolled" : ""}`}>
        <a href="#top" style={{ textDecoration: "none" }} aria-label="Insta Wrapped home">
          <Logo />
        </a>
        <div className="nav__links">
          <a href="/export" onClick={() => track("cta_clicked", { cta: "how_to_export", location: "nav" })}>How to export</a>
          <a href="#chapters" onClick={() => track("cta_clicked", { cta: "what_you_get", location: "nav" })}>What you get</a>
          <a href="#honest" onClick={() => track("cta_clicked", { cta: "our_promise", location: "nav" })}>Our promise</a>
          <a className="btn btn--sm" href="#upload" onClick={() => track("cta_clicked", { cta: "get_my_wrapped", location: "nav" })}>
            Get my Wrapped <Arrow width={14} height={14} />
          </a>
        </div>
      </nav>
      <TrackSeen selector="[data-track-section]" event="section_viewed" />
      <main id="top">
        <Hero onDemo={onDemo} />
        <Marquee />
        <UploadSection onFiles={onFiles} onDemo={onDemo} error={error} notice={notice} />
        <Chapters />
        <Honesty />
        <Footer />
      </main>
    </>
  );
}

// ───────────────────────── hero ─────────────────────────

function Hero({ onDemo }: { onDemo: () => void }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 });
  const sy = useSpring(my, { stiffness: 60, damping: 18 });
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const stageY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const titleY = useTransform(scrollYProgress, [0, 1], [0, -60]);

  return (
    <section
      className="hero"
      ref={ref}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
    >
      <div className="hero__glow" aria-hidden>
        <ShaderField palette={{ a: "#7a2412", b: "#ff5a2e", c: "#ffb547", base: "#15110e" }} intensity={0.95} />
        <div className="hero__fade" />
      </div>
      <motion.div className="hero__copy" style={{ y: titleY }}>
        <motion.span className="pill" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
          <span className="dot" /> 2026 recaps are live · 100% on-device
        </motion.span>
        <h1 className="display hero__title">
          {["Your", "Instagram", "year,"].map((word, i) => (
            <span className="line" key={word}>
              <motion.span
                initial={{ opacity: 0, filter: "blur(14px)", y: 12 }}
                animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.09 }}
              >
                {word}
              </motion.span>
            </span>
          ))}
          <span className="line">
            <motion.span
              className="serif"
              initial={{ opacity: 0, filter: "blur(18px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              transition={{ duration: 1.6, ease: [0.4, 0, 0.2, 1], delay: 0.55 }}
            >
              developed.
            </motion.span>
          </span>
        </h1>
        <motion.p className="hero__lede" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE, delay: 0.55 }}>
          Your likes, saves, comments, favourite accounts and late-night scrolling, turned into a recap of your year. Made from the data file Instagram gives you, right here in your browser.
        </motion.p>
        <motion.div className="hero__ctas" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE, delay: 0.65 }}>
          <a className="btn" href="#upload" onClick={() => track("cta_clicked", { cta: "upload_my_export", location: "hero" })}>
            Upload my export <Arrow />
          </a>
          <button
            className="btn btn--ghost"
            onClick={() => {
              track("cta_clicked", { cta: "try_demo", location: "hero" });
              onDemo();
            }}
          >
            <Sparkle width={14} height={14} /> Try the demo
          </button>
        </motion.div>
        <motion.div className="hero__trust" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.85 }}>
          <span className="pill">
            <Lock width={13} height={13} /> No login needed
          </span>
          <span className="pill">Chats never read</span>
          <span className="pill">Nothing stored</span>
        </motion.div>
      </motion.div>
      <motion.div className="hero__stage" style={{ y: stageY }} aria-hidden>
        <FloatCard sx={sx} sy={sy} depth={1.4} delay={0.5} style={{ left: "4%", top: "14%", rotate: -11, zIndex: 1 }}>
          <PreviewBig />
        </FloatCard>
        <FloatCard sx={sx} sy={sy} depth={2.4} delay={0.65} style={{ left: "32%", top: "2%", rotate: 4, zIndex: 3 }}>
          <PreviewPersona />
        </FloatCard>
        <FloatCard sx={sx} sy={sy} depth={1.8} delay={0.8} style={{ left: "52%", top: "30%", rotate: 13, zIndex: 2 }}>
          <PreviewClock />
        </FloatCard>
      </motion.div>
    </section>
  );
}

function FloatCard({
  children,
  sx,
  sy,
  depth,
  delay,
  style,
}: {
  children: React.ReactNode;
  sx: ReturnType<typeof useSpring>;
  sy: ReturnType<typeof useSpring>;
  depth: number;
  delay: number;
  style: { left: string; top: string; rotate: number; zIndex: number };
}) {
  const x = useTransform(sx, (v) => v * 40 * depth);
  const y = useTransform(sy, (v) => v * 30 * depth);
  const rotateY = useTransform(sx, (v) => v * 14);
  const rotateX = useTransform(sy, (v) => -v * 10);
  return (
    <motion.div
      className="float-card"
      style={{ left: style.left, top: style.top, zIndex: style.zIndex, x, y, rotateX, rotateY }}
      initial={{ opacity: 0, y: 120, rotate: style.rotate * 2, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, rotate: style.rotate, scale: 1 }}
      transition={{ duration: 1.5, ease: EASE, delay }}
    >
      <motion.div
        style={{ width: "100%", height: "100%" }}
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 6 + depth, repeat: Infinity, ease: "easeInOut" }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

const mini = { position: "absolute" as const, inset: 0, padding: 18, display: "flex", flexDirection: "column" as const };

function PreviewBig() {
  return (
    <div style={{ ...mini, background: "var(--vermilion)", color: "#170804" }}>
      <span className="mono" style={{ fontSize: 9, opacity: 0.7 }}>01 · The big number</span>
      <span className="mono" style={{ fontSize: 9, marginTop: 26 }}>This year you racked up</span>
      <span className="display" style={{ fontSize: 72, letterSpacing: "-0.055em", marginTop: 6 }}>5,284</span>
      <span className="serif" style={{ fontSize: 22 }}>likes, saves & more.</span>
      <div style={{ marginTop: "auto", display: "grid", gap: 7 }}>
        {[92, 40, 26, 14].map((w, i) => (
          <div key={i} style={{ height: 3, borderRadius: 3, background: "rgba(23,8,4,.15)" }}>
            <div style={{ width: `${w}%`, height: "100%", background: "#170804", borderRadius: 3 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function PreviewPersona() {
  return (
    <div style={{ ...mini, background: "#ffb3de", color: "#1d0716" }}>
      <span className="mono" style={{ fontSize: 9, opacity: 0.7 }}>05 · Personality</span>
      <div style={{ fontSize: 96, textAlign: "center", marginTop: 22, lineHeight: 1 }}>☾</div>
      <span className="serif" style={{ fontSize: 26, marginTop: "auto" }}>You’re</span>
      <span className="display" style={{ fontSize: 52, textTransform: "uppercase" }}>
        <span style={{ fontSize: "0.45em", display: "block" }}>The</span>Night Owl
      </span>
      <span className="serif" style={{ fontSize: 15, marginTop: 8 }}>Your feed comes alive after midnight.</span>
    </div>
  );
}

/** Server and browser trig can differ in the last digits, which breaks hydration; two decimals is plenty for an SVG. */
const r2 = (n: number) => Math.round(n * 100) / 100;

function PreviewClock() {
  const hours = [5, 4, 3, 1.5, 0.6, 0.3, 0.5, 1.5, 2.5, 2.5, 2.4, 2.6, 3.5, 3, 2.6, 2.8, 3.2, 3.8, 4.6, 5.6, 6.5, 7.4, 7.8, 6.6];
  return (
    <div style={{ ...mini, background: "var(--midnight)", color: "#fff3e0" }}>
      <span className="mono" style={{ fontSize: 9, opacity: 0.6 }}>06 · Peak hour</span>
      <span className="serif" style={{ fontSize: 18, marginTop: 20 }}>Most alive at</span>
      <span className="display" style={{ fontSize: 64, color: "var(--amber)" }}>10 PM</span>
      <svg viewBox="0 0 200 200" style={{ width: "88%", margin: "auto auto 0" }}>
        {hours.map((v, h) => {
          const a = ((h * 15 - 90) * Math.PI) / 180;
          const L = (v / 7.8) * 60;
          return (
            <line key={h} x1={r2(100 + Math.cos(a) * 34)} y1={r2(100 + Math.sin(a) * 34)} x2={r2(100 + Math.cos(a) * (34 + L))} y2={r2(100 + Math.sin(a) * (34 + L))} stroke={h === 22 ? "#ffb547" : "rgba(255,181,71,.38)"} strokeWidth={6} strokeLinecap="round" />
          );
        })}
      </svg>
    </div>
  );
}

// ───────────────────────── marquee ─────────────────────────

const TICKER = [
  ["Your top creators", "ranked"],
  ["The Night Owl", "or the Collector?"],
  ["Peak hour", "at 10 PM"],
  ["Your saved-content", "era"],
  ["The doomscroll", "report"],
  ["Digital", "memories"],
];

function Marquee() {
  const items = [...TICKER, ...TICKER];
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee__track">
        {items.map(([a, b], i) => (
          <span className="marquee__item" key={i}>
            <span>
              {a} <span className="serif">{b}</span>
            </span>
            <span className="marquee__star">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────── upload + guide ─────────────────────────

function UploadSection({ onFiles, onDemo, error, notice }: LandingProps) {
  return (
    <section className="section" id="upload" data-track-section="upload">
      <div className="section__head" id="how">
        <div>
          <h2 className="display section__title">
            Export it. <span className="serif">Drop it.</span>
          </h2>
        </div>
        <p className="section__lede">
          Already have your ZIP? Drop it in below. If not, ask Instagram for it now: it’s free and takes a minute. Come back when it’s ready. We never ask for your password.
        </p>
      </div>
      <div className="upload-grid">
        <Dropzone onFiles={onFiles} onDemo={onDemo} error={error} notice={notice} />
        <Guide />
      </div>
    </section>
  );
}

function Dropzone({ onFiles, onDemo, error, notice }: LandingProps) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  // Read after mount: the page is statically exported, so there's no user agent at build time.
  const [inApp, setInApp] = useState<string | null>(null);
  useEffect(() => setInApp(inAppBrowser()), []);

  // A file picked from Google Drive (or another cloud app) on a phone isn't
  // handed to the page until the whole file has downloaded, which can take
  // minutes for a 3 GB export. Meanwhile Chrome on Android won't open another
  // picker in this tab, even after a reload, so the way out is a fresh tab.
  //   fetching: back from the picker, no file yet, not cancelled
  //   waiting:  the user chose to keep waiting (quiet, button disabled)
  //   stuck:    Choose file was tapped but no picker opened
  //   opened:   a fresh tab was opened
  const pickerOpen = useRef(false);
  const pickerShown = useRef(false);
  const [pick, setPick] = useState<"idle" | "fetching" | "waiting" | "stuck" | "opened">("idle");
  const openPicker = () => {
    pickerOpen.current = true;
    pickerShown.current = false;
    if (pick !== "waiting") setPick("idle");
    // A picker hides or blurs the page. If neither happens, the browser didn't open one.
    setTimeout(() => {
      if (pickerOpen.current && !pickerShown.current && document.visibilityState === "visible") {
        pickerOpen.current = false;
        setPick("stuck");
        track("upload_picker_blocked");
      }
    }, 1500);
  };
  const openFresh = () => {
    track("upload_fresh_tab");
    window.open(window.location.href.split("#")[0], "_blank");
    setPick("opened");
  };
  useEffect(() => {
    const el = input.current;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onCancel = () => {
      pickerOpen.current = false;
      setPick("idle");
    };
    const onAway = () => {
      if (pickerOpen.current) pickerShown.current = true;
    };
    const onBack = () => {
      if (document.visibilityState !== "visible" || !pickerOpen.current || !pickerShown.current) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!pickerOpen.current) return;
        setPick((m) => (m === "waiting" ? m : "fetching"));
        track("upload_picker_pending");
      }, 1500);
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? onAway() : onBack());
    el?.addEventListener("cancel", onCancel);
    window.addEventListener("blur", onAway);
    window.addEventListener("focus", onBack);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      el?.removeEventListener("cancel", onCancel);
      window.removeEventListener("blur", onAway);
      window.removeEventListener("focus", onBack);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const take = (list: FileList | null, method: "drop" | "picker") => {
    pickerOpen.current = false;
    setPick("idle");
    if (list?.length) onFiles(Array.from(list), method);
  };

  return (
    <div
      className={`panel drop ${over ? "drop--active" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Upload your Instagram export ZIP"
      onClick={(e) => {
        // The label and the input open the picker themselves; don't open it twice.
        if ((e.target as HTMLElement).closest("label, input, button")) return;
        openPicker();
        input.current?.click();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPicker();
          input.current?.click();
        }
      }}
      onDragEnter={(e: DragEvent) => {
        e.preventDefault();
        depth.current++;
        setOver(true);
      }}
      onDragOver={(e: DragEvent) => e.preventDefault()}
      onDragLeave={() => {
        depth.current--;
        if (depth.current <= 0) setOver(false);
      }}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        depth.current = 0;
        setOver(false);
        take(e.dataTransfer.files, "drop");
      }}
    >
      <div className="drop__bg" />
      {/* Visually hidden, not display:none: some mobile browsers won't open a picker for a display:none input. */}
      <input
        ref={input}
        id="export-file"
        className="sr-only"
        type="file"
        accept=".zip,.json,application/zip,application/x-zip-compressed"
        multiple
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          take(e.target.files, "picker");
          e.target.value = "";
        }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h3 className="panel__title">Your export</h3>
        <span className="pill" style={{ height: 28, fontSize: 12 }}>
          <Lock width={12} height={12} /> Stays on this device
        </span>
      </div>
      <div>
        <div className="drop__icon" aria-hidden>
          <span className="drop__ring" />
          <span className="drop__ring" />
          <span className="drop__ring" />
          <div className="drop__zip">.ZIP</div>
        </div>
        <h3 className="display drop__title" style={{ marginTop: 26 }}>
          {over ? "Let go." : "Drop your ZIP"}
        </h3>
        <p className="drop__sub">
          The ZIP file from “Export your information”, set to JSON. Got more than one file? Drop them all at once.
        </p>
        <p className="drop__sub" style={{ marginTop: 8, opacity: 0.8 }}>
          On your phone, pick it from Downloads, not Google Drive or other cloud apps.
        </p>
        {pick === "fetching" && (
          <div className="guide__note" role="status" style={{ marginTop: 14 }} onClick={(e) => e.stopPropagation()}>
            <strong style={{ display: "block", color: "var(--cream)", marginBottom: 6 }}>Waiting for your file…</strong>
            If you picked it from Google Drive or another cloud app, your phone downloads the whole ZIP before handing it over. A big export
            can take minutes. Faster: download the ZIP to your phone first, then choose it from Downloads.
            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
              <button type="button" className="btn btn--sm" onClick={openFresh}>
                Choose another file
              </button>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => {
                  setPick("waiting");
                  track("upload_picker_wait");
                }}
              >
                Keep waiting
              </button>
            </div>
          </div>
        )}
        {pick === "stuck" && (
          <div className="guide__note" role="status" style={{ marginTop: 14 }} onClick={(e) => e.stopPropagation()}>
            <strong style={{ display: "block", color: "var(--cream)", marginBottom: 6 }}>The file picker didn’t open</strong>
            Your browser is probably still fetching an earlier file from Google Drive, and it won’t open another picker in this tab, even
            after a reload. Open the site in a fresh tab and choose the ZIP from Downloads.
            <div style={{ marginTop: 14 }}>
              <button type="button" className="btn btn--sm" onClick={openFresh}>
                Open in a new tab
              </button>
            </div>
          </div>
        )}
        {pick === "opened" && (
          <p className="guide__note" role="status" style={{ marginTop: 14 }} onClick={(e) => e.stopPropagation()}>
            Opened a fresh tab. Choose your ZIP there from Downloads. You can close this one.
          </p>
        )}
        {inApp && (
          <p className="guide__note" style={{ marginTop: 14 }} onClick={(e) => e.stopPropagation()}>
            You’re in {inApp}’s browser. If the file picker doesn’t open, or saving cards doesn’t work, {IN_APP_HINT.charAt(0).toLowerCase() + IN_APP_HINT.slice(1)}
          </p>
        )}
        <div className="drop__actions" style={{ marginTop: 22 }}>
          {pick === "waiting" ? (
            <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8 }} onClick={(e) => e.stopPropagation()}>
              <button type="button" className="btn" disabled aria-busy="true" style={{ opacity: 0.6, cursor: "progress" }}>
                Waiting for Google Drive…
              </button>
              <button type="button" onClick={openFresh} style={{ background: "none", border: 0, color: "var(--cream-2)", textDecoration: "underline", fontSize: 13, cursor: "pointer", padding: 0 }}>
                Use a different file instead
              </button>
            </span>
          ) : (
            <>
            {/* A native label opens the picker in every browser, with no script in between. */}
            <label
              htmlFor="export-file"
              className="btn"
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                openPicker();
                track("cta_clicked", { cta: "choose_file", location: "upload" });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  openPicker();
                  input.current?.click();
                }
              }}
            >
              Choose file <Arrow />
            </label>
            </>
          )}
          <button
            className="btn btn--ghost"
            onClick={(e) => {
              e.stopPropagation();
              track("cta_clicked", { cta: "try_demo", location: "upload" });
              onDemo();
            }}
          >
            Use demo data
          </button>
        </div>
      </div>
      <AnimatePresence mode="wait">
        {error ? (
          <motion.div key="err" className="error-box" role="alert" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onClick={(e) => e.stopPropagation()}>
            <strong>{error.message}</strong>
            {error.hint}
          </motion.div>
        ) : notice ? (
          <motion.div key="notice" className="guide__note" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {notice}
          </motion.div>
        ) : (
          <motion.div key="assure" className="drop__assurances" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="assure">
              <strong>Read in your browser</strong>
              We only open the small data files. Your photos and videos are skipped.
            </div>
            <div className="assure">
              <strong>Chats stay private</strong>
              We only count how many messages you swapped with each person. We never read or keep what was said, and you can switch it off.
            </div>
            <div className="assure">
              <strong>Gone when you leave</strong>
              No account, nothing saved, nothing sent anywhere.
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const PLATFORM_ICON: Record<Platform, typeof Apple> = { ios: Apple, android: Android, web: Globe };

function Guide() {
  const [platform, setPlatform] = useState<Platform>("ios");
  useEffect(() => {
    const ua = navigator.userAgent;
    if (/android/i.test(ua)) setPlatform("android");
    else if (/iphone|ipad|ipod/i.test(ua)) setPlatform("ios");
    else setPlatform("web");
  }, []);
  const g = EXPORT_GUIDES[platform];

  return (
    <div className="panel guide">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <h3 className="panel__title">How to get your export</h3>
        <span className="mono" style={{ color: "var(--cream-3)", fontSize: 12 }}>
          Updated {EXPORT_GUIDE_UPDATED}
        </span>
      </div>
      <a className="guide__visual" href="/export" onClick={() => track("cta_clicked", { cta: "see_screenshots", location: "guide" })}>
        <span className="guide__visual-ic">
          <Phone width={20} height={20} />
        </span>
        <span className="guide__visual-text">
          <strong>See every step with screenshots</strong>
          <span>Real Instagram screens, with what to tap highlighted</span>
        </span>
        <Arrow width={18} height={18} />
      </a>
      <div className="guide__tabs" role="tablist" aria-label="Your device">
        {(Object.keys(EXPORT_GUIDES) as Platform[]).map((p) => {
          const Icon = PLATFORM_ICON[p];
          return (
            <button key={p} role="tab" aria-selected={platform === p} className="guide__tab" onClick={() => {
              track("export_guide_device_selected", { device: p });
              setPlatform(p);
            }}>
              {platform === p && <motion.span layoutId="guide-tab" className="guide__tab-bg" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <Icon width={15} height={15} />
              {EXPORT_GUIDES[p].label}
            </button>
          );
        })}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={platform}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4, ease: EASE }}
          role="tabpanel"
        >
          <p style={{ margin: "0 0 14px", color: "var(--cream-2)", fontSize: 14.5 }}>{g.intro}</p>
          <ol className="guide__steps">
            {g.steps.map((s, i) => (
              <motion.li
                className="step"
                key={s.title}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, ease: EASE, delay: 0.05 + i * 0.06 }}
              >
                <span className="step__n">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h4>{s.title}</h4>
                  <p>{s.body}</p>
                  {s.path && (
                    <div className="crumbs">
                      {s.path.map((c, j) => (
                        <span key={c} style={{ display: "contents" }}>
                          {j > 0 && <span className="crumb-sep">→</span>}
                          <span className="crumb">{c}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </motion.li>
            ))}
          </ol>
          <div className="guide__note" style={{ marginTop: 10 }}>
            {g.outro}
          </div>
          <div style={{ marginTop: 16 }}>
            <RemindMe location="guide" />
          </div>

        </motion.div>
      </AnimatePresence>
      <div>
        <div className="mono" style={{ color: "var(--cream-3)" }}>
          Best categories to include
        </div>
        <div className="tags">
          {RECOMMENDED_CATEGORIES.map((c) => (
            <span className="tag" key={c}>
              {c}
            </span>
          ))}
        </div>
        <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--cream-3)" }}>Optional: {NOT_NEEDED}</p>
      </div>
    </div>
  );
}

// ───────────────────────── chapters ─────────────────────────

const CHAPTERS = [
  { n: "01", t: "The big number", d: "Every like, save, comment and story reaction, counted.", bg: "var(--vermilion)", fg: "#170804" },
  { n: "02", t: "Your year in activity", d: "Your busiest month, your best streak and every day of your year.", bg: "var(--paper)", fg: "#14110d" },
  { n: "03", t: "Your inner circle", d: "The accounts you showed the most love, and how we scored them.", bg: "var(--cobalt)", fg: "var(--cream)" },
  { n: "04", t: "Saved-content era", d: "What you kept for later, and who you kept it from.", bg: "var(--lime)", fg: "#11140a" },
  { n: "05", t: "Your personality", d: "Night Owl? Collector? A fun label from simple rules.", bg: "#ffb3de", fg: "#1d0716" },
  { n: "06", t: "Peak hour", d: "The time of day you’re most on Instagram, on a clock.", bg: "var(--midnight)", fg: "#fff3e0" },
  { n: "07", t: "The Reels report", d: "How many Reels you watched, if your file includes them.", bg: "var(--magenta)", fg: "#fff6f9" },
  { n: "08", t: "The doomscroll report", d: "Your longest binges and late-night scrolls, clearly marked as guesses.", bg: "#0b0b0d", fg: "var(--lime)" },
  { n: "09", t: "Time on Instagram", d: "At least how many minutes you spent on the app, worked out from your activity.", bg: "#ffb08a", fg: "#2a1206" },
];

function Chapters() {
  return (
    <section className="section" id="chapters" data-track-section="chapters" style={{ paddingTop: 0 }}>
      <div className="section__head">
        <div>
          <h2 className="display section__title">
            Twelve cards. <span className="serif">One you.</span>
          </h2>
        </div>
        <p className="section__lede">
          Tap through it like a Story, then save the cards as images to post. You can hide usernames and skip any card before you share.
        </p>
      </div>
      <div className="chapters">
        {CHAPTERS.map((c, i) => (
          <motion.div
            className="chapter"
            key={c.n}
            style={{ background: c.bg, color: c.fg, boxShadow: c.bg === "#0b0b0d" ? "inset 0 0 0 1px var(--line)" : undefined }}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.9, ease: EASE, delay: (i % 4) * 0.08 }}
          >
            <svg className="chapter__art" viewBox="-100 -100 200 200" aria-hidden>
              {Array.from({ length: 6 }, (_, k) => (
                <circle key={k} r={20 + k * 14} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeDasharray={k % 2 ? "3 6" : undefined} />
              ))}
            </svg>
            <span className="chapter__n">{c.n}</span>
            <div>
              <div className="chapter__t">{c.t}</div>
              <div className="chapter__d">{c.d}</div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

// ───────────────────────── honesty ─────────────────────────

function Honesty() {
  const cols = [
    {
      kind: "measured" as const,
      title: "Counted",
      body: "Straight from your file: likes, saves, comments. Every number comes from something Instagram gave you.",
      eg: "“4,102 likes given”",
    },
    {
      kind: "derived" as const,
      title: "Estimated",
      body: "Worked out from the times in your file, like how long you scrolled Reels. Always marked as a guess, with the method shown.",
      eg: "“At least 5,957 min on Instagram”",
    },
    {
      kind: "playful" as const,
      title: "Playful",
      body: "Fun labels from simple rules you can read. Just for fun, never a judgement about you.",
      eg: "“You’re The Night Owl”",
    },
  ];
  return (
    <section className="section" id="honest" data-track-section="promise" style={{ paddingTop: 0 }}>
      <div className="section__head">
        <div>
          <h2 className="display section__title">
            No made-up <span className="serif">numbers.</span>
          </h2>
        </div>
        <p className="section__lede">
          Instagram doesn’t give out your screen time, so anything about time is marked as a guess. If something isn’t in your file, we say so instead of showing zero.
        </p>
      </div>
      <div className="honesty">
        {cols.map((c, i) => (
          <motion.div
            className="honest"
            key={c.kind}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.9, ease: EASE, delay: i * 0.1 }}
          >
            <span className="honest__badge">
              <KindBadge kind={c.kind} />
            </span>
            <div className="honest__eg">{c.eg}</div>
            <h3>{c.title}</h3>
            <p>{c.body}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="display footer__big">
        developed<span className="serif">.</span>
      </div>
      <div className="footer__row">
        <span>Not affiliated with, endorsed by or connected to Instagram or Meta.</span>
        <span>Runs entirely in your browser · No cookies · Anonymous usage stats only, never your data</span>
      </div>
    </footer>
  );
}
