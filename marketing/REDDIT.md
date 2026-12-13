# Reddit posts

Link everywhere: `https://insta-wrappped.vercel.app/?utm_source=reddit`

## Before each post

- Read the sub's rules and pinned posts. Use the flair they ask for.
- Comment in the sub for a day or two first.
- One post a day. Stay in the thread for the first hour and reply to everything, especially privacy questions.
- Write a fresh post for each sub. Don't crosspost or paste the same text.
- To attach an image: pick **Images & Video** as the post type, attach the image, and put the link in the body. A **Link** post can't take an image (it shows the site's preview image instead).
- If someone reports a bug or confusion, fix it and reply "fixed it, thanks".

## Schedule

| When | Subreddit | Image | Status |
|---|---|---|---|
| Day 1 | [r/SideProject](https://www.reddit.com/r/SideProject/) | `producthunt/gallery-2.png` | Posted |
| Day 2 | [r/developersIndia](https://www.reddit.com/r/developersIndia/) | `producthunt/gallery-4.png` | |
| Day 3 | [r/nosurf](https://www.reddit.com/r/nosurf/) | doomscroll or time card (demo) | |
| Day 3 or 4 | [r/IndiaTech](https://www.reddit.com/r/IndiaTech/) | `producthunt/gallery-1.png` | |
| A Saturday | [r/webdev](https://www.reddit.com/r/webdev/) | `producthunt/gallery-4.png` | Showoff Saturday thread only |
| Optional | [r/InternetIsBeautiful](https://www.reddit.com/r/InternetIsBeautiful/) | link post | Strict rules, read them first |

---

## 1. r/SideProject

**Title:** I built an Instagram Wrapped that runs entirely in your browser (nothing gets uploaded)

```
Instagram never made a Wrapped, so I built one.

You download your data from Instagram (free, Meta gives it to everyone), drop the ZIP in, and get 12 story cards: likes, busiest month, inner circle, saved posts, peak hour, Reels watched, doomscroll sessions, time on Instagram and a personality.

The part I cared about most: there's no server. The ZIP is read in your browser (only the small JSON files, never photos or videos). Chats are only counted, never read.

Harder than expected:
- Instagram doesn't export watch time, so it's estimated from when each Reel was opened
- Instagram only keeps a few weeks of Reels history, so the cards say that honestly

Demo if you don't want to export: insta-wrappped.vercel.app

Feedback welcome, especially on what felt confusing.
```

## 2. r/developersIndia

Check their flair and showcase rules first.

**Title:** Built an Instagram Wrapped that parses multi-GB data exports entirely client-side

```
Weekend project that got out of hand. Instagram's data export can be several GB because of photos and videos, but the actual activity data is small JSON files.

So the app reads the ZIP's index, skips all media, and only inflates the JSON entries, all in the browser. No backend at all, so there's nothing to leak. It even keeps working in airplane mode once the page has loaded.

Then it dedupes events, fixes Instagram's broken emoji encoding, groups activity into sessions, and renders 12 shareable cards.

Stack: Next.js static export, fflate, motion. Try it (demo included): insta-wrappped.vercel.app

Happy to answer questions about the parsing.
```

## 3. r/nosurf

**Title:** I made a free tool that shows how much you actually scroll Instagram, from your own data

```
Instagram's own screen time only shows this week. Your data export has much more: every Reel you opened, every like, with the time. I built a free page that turns it into numbers: Reels watched, doomscroll sessions, how late you scroll.

Runs in your browser, nothing gets uploaded. Seeing my own late-night number is what made me cut back.

insta-wrappped.vercel.app
```

## 4. r/IndiaTech

**Title:** Made a free Instagram Wrapped, no login, your data never leaves your phone

```
Spotify Wrapped season got me thinking, so I built one for Instagram. Export your data from Instagram (free), drop the ZIP in, get 12 story cards. All processing happens in your browser.

insta-wrappped.vercel.app. Tell me your doomscroll number 😅
```

## 5. r/webdev (Showoff Saturday thread only)

**Comment in the weekly thread:**

```
Insta Wrapped: a Spotify-Wrapped-style recap for Instagram, built from the data export Instagram gives every user.

Fully client-side: it reads only the JSON entries out of a multi-GB ZIP (random-access, media skipped), so nothing is uploaded and it works offline after load. Cards are rendered with html-to-image at 1080×1920 for sharing.

insta-wrappped.vercel.app (there's a demo with sample data)
```

## 6. r/InternetIsBeautiful (optional)

Their rules are strict: the title must describe the site, no "I made". Read the sidebar first.

**Title:** A free Instagram Wrapped that reads your Instagram data export in your browser, nothing uploaded

**Link:** `https://insta-wrappped.vercel.app/?utm_source=reddit`

---

## Replies to common questions

**"Is my data safe? / What do you do with it?"**
> Nothing leaves your phone. The ZIP is read inside your browser, there's no server that receives it. You can check: load the page, turn on airplane mode, then drop your file. It still works.

**"Why do I need to export? Can't I just log in?"**
> Instagram doesn't let any app read your likes, saves or watch history through login. The data export is the only way, and it means you never give anyone your password.

**"The time number seems off."**
> Instagram doesn't export screen time, so it's an estimate from the timestamps in your file, and it only counts moments that left a trace. That's why the card says "at least".

**"My Reels card only shows a few weeks."**
> Instagram only keeps a few weeks of Reels watch history in the export, so that card covers those dates and says so.
