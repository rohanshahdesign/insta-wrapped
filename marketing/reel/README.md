# Promo reel

A 24-second 1080x1920 animated reel built from the Insta Wrapped cards.

1. Download your cards from the app (Download all), name them `c01.png` to `c12.png` in story order, and put them in `marketing/reel/cards/`.
2. Copy the fonts: `mkdir -p fonts && cp ../../node_modules/@fontsource-variable/funnel-{display,sans}/files/*-latin-wght-normal.woff2 fonts/`
3. Preview: open `reel.html?play` in a browser.
4. Render: `node render.cjs`, then
   `ffmpeg -framerate 30 -i frames/%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 17 -movflags +faststart insta-wrapped-reel.mp4`

Captions and timing live in `SEG` and `SHOW` at the top of the script in `reel.html`.
`cards/`, `fonts/`, `frames/` and the mp4 are not committed (they hold your personal stats).
