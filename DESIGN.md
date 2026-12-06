# Design system: "Darkroom"

The export is undeveloped film; the app develops it into prints. The world is a warm darkroom: an umber ground lit by an amber safelight, with paper-like prints.

## Colour
- Ground `--ink #15110e`, raised `--ink-2 #1f1915`, `--ink-3 #2b241f`. Warm, never cool near-black.
- Paper / text `--cream #f2eadc`, with 72% and 50% tints for secondary and tertiary text.
- The one UI accent is safelight amber, `--lime #ffcf6b` (the token name is historical). Vermilion `#ff5a2e` is used only in the shader and art.
- Story cards keep their own palettes (prints). There is no gradient text anywhere.

## Type
- **Funnel Display** (variable, 300–800) is the display face: weight 700, tracking -0.02em, line-height 0.95. Emphasis is the same face at weight 300 (`.serif` / `.c-serif`), never an italic serif.
- **Funnel Sans** is used for body and UI labels, sentence case, tracking at most 0.04em, with tabular numerals for data.
- **Geist Mono** is used only for literal code or version strings (`--f-code`).
- Floors: 12px in the UI and 11px inside cards (cards export at 3×). No condensed widths and no tracking below -0.02em.

## Icons
`src/components/icons.tsx` holds one set: 24px grid, 1.8 stroke, round joins. Activity stats always carry their icon (Heart, Comment, Bookmark, StoryRing, UserPlus, Reel, Search…). `CATEGORY_ICON` maps export categories to icons.

## Motion
- Curves: `--ease-out cubic-bezier(.23,1,.32,1)`, `--ease-in-out cubic-bezier(.77,0,.175,1)`, `--ease-drawer`. No bounce.
- The signature moment is **develop**: headings resolve from `blur(14–18px)` and opacity 0 to sharp, like a print in the tray. Card content rises 14px out of an 8px blur.
- UI feedback: buttons `scale(.97)` on `:active` (160ms), chips `scale(.96)`. Hover effects are gated behind `(hover: hover) and (pointer: fine)`. UI transitions stay under 300ms, and transitions name their properties (never `all`).
- No kicker or eyebrow labels above headings.
