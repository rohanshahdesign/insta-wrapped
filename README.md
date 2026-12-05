# Insta Wrapped

**Your Instagram year, decoded.** Upload your own Instagram data export and get an animated, shareable recap: likes, saves, top creators, peak hours, a Reels and doomscroll report, and a playful personality type.

- **No Meta API.** The only data source is the ZIP from Instagram's *Download your information*. The upload page explains how to get it on iPhone, Android and the web.
- **100% in the browser.** The site is a static export. Only JSON metadata is read from the ZIP; photos, videos and messages are never opened.
- **Honest numbers.** Every metric is labelled measured, derived or playful, carries its formula and source category, and missing data reads "not in this export", never zero.

Product spec: [`docs/PRD.md`](docs/PRD.md) (§21 tracks implementation status).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # parser, sessions and end-to-end pipeline tests
npm run build      # static site in ./out
npm run sample     # writes sample-export.zip, a synthetic export for manual testing
```

No export handy? Use **Try the demo** on the landing page. It generates a synthetic export and runs it through the real pipeline.

## How it works

```
src/lib/ingest     zip.ts (random-access ZIP reader) → categories.ts / extract.ts (schema detection) → index.ts (pipeline, dedupe, coverage)
src/lib/analysis   wrapped.ts (period filter, metrics + provenance), sessions.ts, personality.ts, time.ts (timezones)
src/lib/story      cards.ts (which cards show, and why not), exportImages.ts (1080×1920 PNGs, share sheet, ZIP)
src/lib/config     rules.ts (every threshold and weight), exportGuide.ts (export steps per platform)
src/components     Landing, Coverage, Processing, story/StoryViewer, story/Overview, cards/Cards, ShaderField (WebGL)
```

Tunable rules (session gap, doomscroll thresholds, creator weights, card minimums) all live in `src/lib/config/rules.ts`.

Not affiliated with Instagram or Meta.
