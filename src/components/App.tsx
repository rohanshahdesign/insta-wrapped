"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countDirectMessages, ingestFiles, IngestError, type IngestProgress } from "@/lib/ingest";
import { availableYears, buildWrapped } from "@/lib/analysis/wrapped";
import { browserTimeZone } from "@/lib/analysis/time";
import { selectCards, type CardId, type CardMeta } from "@/lib/story/cards";
import { downloadBlob, redactUsername, shareOrDownload, zipPngs } from "@/lib/story/exportImages";
import { DEFAULT_LATE_NIGHT, DEFAULT_SESSION_GAP_MINUTES } from "@/lib/config/rules";
import { buildSampleZip } from "@/lib/demo/sampleExport";
import type { AnalysisSettings, ParsedExport } from "@/lib/types";
import { Landing } from "./Landing";
import { Processing } from "./Processing";
import { Coverage } from "./Coverage";
import { StoryViewer } from "./story/StoryViewer";
import { Overview } from "./story/Overview";
import { useCardExporter } from "./story/useCardExporter";
import { Grain, Toast } from "./ui";
import { bucket, setContext, track, uploadErrorReason } from "@/lib/analytics";
import { MISSING_TIPS } from "@/lib/ingest/categories";

type Stage = "landing" | "processing" | "coverage" | "story" | "overview";

const EASE = [0.23, 1, 0.32, 1] as const;

export function App() {
  const [stage, setStage] = useState<Stage>("landing");
  const [progress, setProgress] = useState<IngestProgress | null>(null);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedExport | null>(null);
  const [settings, setSettings] = useState<AnalysisSettings | null>(null);
  const [storyStart, setStoryStart] = useState(0);
  const [hideNames, setHideNames] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [included, setIncluded] = useState<Set<CardId>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("rm", reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    track("stage_viewed", { stage });
  }, [stage]);

  const wrapped = useMemo(() => (parsed && settings ? buildWrapped(parsed, settings) : null), [parsed, settings]);
  const selection = useMemo(() => (wrapped ? selectCards(wrapped) : null), [wrapped]);

  useEffect(() => {
    if (selection) setIncluded(new Set(selection.shown.map((c) => c.id)));
  }, [selection]);

  const shareName = useCallback((u: string) => (hideNames ? redactUsername(u) : u), [hideNames]);
  const exporter = useCardExporter(wrapped, shareName);

  const filesRef = useRef<File[]>([]);
  const loadDms = useCallback(async (onProgress?: (done: number, total: number) => void) => {
    if (!parsed) return 0;
    const dms = parsed.dms ?? (await countDirectMessages(filesRef.current, onProgress));
    setParsed({ ...parsed, dms });
    return dms.length;
  }, [parsed]);

  // Each upload gets a run id. A file picked from a cloud app (Google Drive)
  // can block the first read until the whole file has downloaded; if the user
  // gives up and picks another file, the old run's late result is ignored.
  const runRef = useRef(0);
  const cancelProcessing = useCallback(() => {
    runRef.current++;
    track("upload_cancelled", { stage: "opening" });
    setProgress(null);
    setError(null);
    setNotice("Stopped. Pick the ZIP from your phone’s Downloads (not Google Drive) and it opens in seconds.");
    setStage("landing");
    window.scrollTo({ top: 0 });
  }, []);

  const handleFiles = useCallback(async (files: File[], method: "drop" | "picker" | "demo" = "picker") => {
    const run = ++runRef.current;
    filesRef.current = files;
    const isDemo = method === "demo";
    setContext({ is_demo: isDemo });
    const t0 = performance.now();
    const totalMb = files.reduce((a, f) => a + f.size, 0) / 1e6;
    track("upload_started", { method, file_count: files.length, size_mb: bucket(totalMb, [0, 10, 50, 200, 1000, 5000]) });
    setError(null);
    setNotice(null);
    setStage("processing");
    setProgress(null);
    window.scrollTo({ top: 0 });
    try {
      const result = await ingestFiles(files, (p) => {
        if (runRef.current === run) setProgress(p);
      });
      if (runRef.current !== run) return;
      const tz = browserTimeZone();
      const years = availableYears(result, tz);
      const nowYear = new Date().getFullYear();
      const year = years.find((y) => y.year === nowYear && y.events > 50)?.year ?? years[0]?.year ?? nowYear;
      setParsed(result);
      setSettings({
        period: years.length ? { kind: "year", year } : { kind: "all" },
        timeZone: tz,
        sessionGapMinutes: DEFAULT_SESSION_GAP_MINUTES,
        lateNightStartHour: DEFAULT_LATE_NIGHT.startHour,
        lateNightEndHour: DEFAULT_LATE_NIGHT.endHour,
        ownUsername: result.ownerGuess,
        includeDms: result.stats.messagesPresent,
      });
      setStage("coverage");
      window.scrollTo({ top: 0 });
      const found = result.coverage.filter((c) => c.found).map((c) => c.key);
      const missing = result.coverage.filter((c) => !c.found).map((c) => c.key);
      const watch = result.coverage.find((c) => c.key === "watch_videos");
      const watchDays =
        watch?.firstTimestamp && watch.lastTimestamp ? Math.round((watch.lastTimestamp - watch.firstTimestamp) / 86_400_000) + 1 : 0;
      track("upload_succeeded", {
        method,
        seconds: Math.round((performance.now() - t0) / 1000),
        kinds_found: found,
        kinds_missing: missing,
        kinds_found_count: found.length,
        missing_tip_shown: missing.some((k) => k in MISSING_TIPS),
        has_watch_history: !!watch?.found,
        watch_days: bucket(watchDays, [0, 7, 30, 60, 120, 365]),
        activity: bucket(result.events.length),
        years_available: years.length,
        messages_present: result.stats.messagesPresent,
        username_detected: !!result.ownerGuess,
      });
    } catch (e) {
      if (runRef.current !== run) return;
      track("upload_failed", {
        method,
        seconds: Math.round((performance.now() - t0) / 1000),
        reason: e instanceof IngestError ? uploadErrorReason(e.message, e.hint) : "crash",
      });
      setError(
        e instanceof IngestError
          ? { message: e.message, hint: e.hint }
          : e instanceof DOMException
            ? {
                message: "Your device couldn’t read this file.",
                hint: "This usually happens when the ZIP is picked from Google Drive or another cloud app. Download it to your phone first, then choose it from Downloads.",
              }
            : { message: "Something went wrong reading this file.", hint: "Try downloading the export again. Nothing was uploaded." },
      );
      setStage("landing");
    }
  }, []);

  const handleDemo = useCallback(() => {
    const zip = buildSampleZip({ year: 2026, utcOffsetHours: -new Date().getTimezoneOffset() / 60 });
    void handleFiles([new File([zip.buffer as ArrayBuffer], "instagram-you.demo-2026-12-06-sample.zip", { type: "application/zip" })], "demo");
  }, [handleFiles]);

  const reset = useCallback((message?: string) => {
    setParsed(null);
    setSettings(null);
    setProgress(null);
    setError(null);
    setNotice(message ?? null);
    setStage("landing");
    window.scrollTo({ top: 0 });
  }, []);

  const filename = (c: CardMeta) => `wrapped-${wrapped?.periodLabel.replace(/\W+/g, "-")}-${c.id}.png`;

  const shareCard = useCallback(
    async (c: CardMeta) => {
      try {
        const [res] = await exporter.exportCards([c.id]);
        const how = await shareOrDownload(res.blob, filename(c));
        track("card_shared", { card_id: c.id, outcome: how, from: "story", usernames_hidden: hideNames });
        if (how === "shared" || how === "downloaded") setToast(how === "shared" ? "Shared" : hideNames ? "Saved · usernames hidden" : "Saved to your downloads");
      } catch {
        track("card_share_failed", { card_id: c.id });
        setToast("Couldn’t render that card");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exporter, wrapped],
  );

  const downloadOne = useCallback(
    async (c: CardMeta) => {
      try {
        const [res] = await exporter.exportCards([c.id]);
        const how = downloadBlob(res.blob, filename(c));
        track("card_downloaded", { card_id: c.id, from: "overview", usernames_hidden: hideNames, outcome: how });
        if (how === "downloaded") setToast("Saved to your downloads");
      } catch {
        setToast("Couldn’t render that card");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exporter, wrapped],
  );

  const downloadAll = useCallback(async () => {
    if (!selection || !wrapped) return;
    const cards = selection.shown.filter((c) => included.has(c.id));
    try {
      const out = await exporter.exportCards(cards.map((c) => c.id));
      const zip = await zipPngs(out.map((o, i) => ({ name: `${String(i + 1).padStart(2, "0")}-${o.id}.png`, blob: o.blob })));
      const how = downloadBlob(zip, `instagram-wrapped-${wrapped.periodLabel.replace(/\W+/g, "-")}.zip`);
      track("pack_downloaded", {
        count: out.length,
        of_available: selection.shown.length,
        card_ids: out.map((o) => o.id),
        usernames_hidden: hideNames,
        outcome: how,
      });
      if (how === "downloaded") setToast(`${out.length} images saved`);
    } catch {
      track("pack_download_failed", { count: cards.length });
      setToast("Couldn’t render the images");
    }
  }, [exporter, included, selection, wrapped, hideNames]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <Grain />
      <AnimatePresence mode="wait">
        <motion.div
          key={stage === "story" ? "overview" : stage}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
        >
          {stage === "landing" && <Landing onFiles={handleFiles} onDemo={handleDemo} error={error} notice={notice} />}
          {stage === "processing" && <Processing progress={progress} files={filesRef.current} onCancel={cancelProcessing} />}
          {stage === "coverage" && parsed && settings && (
            <Coverage
              parsed={parsed}
              settings={settings}
              onChange={setSettings}
              onLoadDms={loadDms}
              onGenerate={() => {
                if (wrapped && selection) {
                  track("wrapped_generated", {
                    period: settings.period.kind,
                    cards_shown: selection.shown.length,
                    cards_hidden: selection.hidden.map((c) => c.id),
                    personality: wrapped.personality.primary.key,
                    dms_counted: wrapped.dmsCounted,
                    timezone_changed: settings.timeZone !== browserTimeZone(),
                  });
                }
                setStoryStart(0);
                setStage("story");
              }}
              onReset={() => {
                track("start_over_clicked", { from: "coverage" });
                reset();
              }}
            />
          )}
          {(stage === "overview" || stage === "story") && wrapped && selection && parsed && (
            <Overview
              w={wrapped}
              parsed={parsed}
              shown={selection.shown}
              hidden={selection.hidden}
              included={included}
              setIncluded={setIncluded}
              hideNames={hideNames}
              setHideNames={setHideNames}
              reducedMotion={reducedMotion}
              setReducedMotion={setReducedMotion}
              onOpen={(i) => {
                track("story_reopened", { card_id: selection.shown[i]?.id ?? "", index: i });
                setStoryStart(i);
                setStage("story");
              }}
              onDownloadOne={downloadOne}
              onDownloadAll={downloadAll}
              onEdit={() => {
                track("settings_reopened");
                setStage("coverage");
              }}
              onDelete={() => {
                track("data_deleted");
                reset("Your data has been cleared from this tab. Nothing was ever stored or uploaded.");
              }}
              busy={exporter.busy}
            />
          )}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {stage === "story" && wrapped && selection && (
          <StoryViewer
            key="viewer"
            w={wrapped}
            cards={selection.shown}
            startIndex={storyStart}
            name={(u) => u}
            onShare={shareCard}
            onClose={() => setStage("overview")}
          />
        )}
      </AnimatePresence>
      {exporter.stage}
      <Toast message={toast} />
    </MotionConfig>
  );
}
