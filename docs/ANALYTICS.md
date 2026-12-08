# Analytics (PostHog)

Set up in `src/lib/analytics.ts`, started from `src/app/layout.tsx`.

## Privacy rules

- Nothing from the Instagram file is ever sent: no usernames, captions, messages or exact counts. Sizes and counts go out as ranges (for example `1000-4999`).
- Autocapture, session replay, heatmaps, surveys and error capture are off. Page text and attributes are masked.
- No cookies. PostHog keeps an anonymous id in localStorage.
- Local runs (`localhost`) send nothing unless the URL has `?ph_debug`, which also logs every event to the console.
- Events go through `/ingest` on our own domain (`vercel.json`), so ad blockers don't drop them.

Recommended PostHog project settings: turn on **Discard client IP data**.

## Events

Every event after an upload carries `is_demo` (true for the demo data), so real users and demo users can be split.

| Event | When | Properties |
|---|---|---|
| `$pageview` / `$pageleave` | Any page load or route change (`/`, `/export`) | automatic: URL, referrer, device |
| `stage_viewed` | The app moves between screens | `stage`: landing, processing, coverage, story, overview |
| `section_viewed` | A landing section reaches the middle of the screen | `section`: upload, chapters, promise |
| `cta_clicked` | Any main button or link | `cta`, `location` (see below) |
| `export_guide_device_selected` | Taps iPhone / Android / Web in the guide | `device` |
| `reminder_added` | Taps a calendar reminder button | `calendar` (google, ics), `location` (guide, export_page) |
| `export_step_viewed` | A step on `/export` reaches the middle of the screen | `step` (1 to 9), `of` |
| `upload_started` | A file is dropped, picked, or the demo starts | `method` (drop, picker, demo), `file_count`, `size_mb` |
| `upload_succeeded` | The file was read | `method`, `seconds`, `kinds_found`, `kinds_missing`, `kinds_found_count`, `missing_tip_shown`, `has_watch_history`, `watch_days`, `activity`, `years_available`, `messages_present`, `username_detected` |
| `upload_failed` | The file couldn't be read | `method`, `seconds`, `reason` (html_format, not_zip, too_large, encrypted, truncated, not_instagram, no_activity, no_data_files, crash, other) |
| `setting_changed` | On the "Here's what we found" screen | `setting` (period, timezone, username, count_dms, session_gap), `value` |
| `wrapped_generated` | Taps "Unwrap my 2026" | `period`, `cards_shown`, `cards_hidden`, `personality`, `dms_counted`, `timezone_changed` |
| `story_card_viewed` | Each card shown in the story | `card_id`, `index`, `total`, `first_view` |
| `story_completed` | Reaches the last card | `total`, `cards_seen` |
| `story_closed` | Leaves the story | `last_card`, `last_index`, `furthest_index`, `total`, `cards_seen`, `completed` |
| `card_interacted` | Taps something inside a card | `card_id`, `element` (month_bar, circle_tab_public, circle_tab_private) |
| `share_clicked` | Taps "Share this card" | `card_id`, `index` |
| `card_shared` | Share finished | `card_id`, `outcome` (shared, downloaded, cancelled), `from`, `usernames_hidden` |
| `card_share_failed` | The image couldn't be made | `card_id` |
| `story_reopened` | Opens the story again from the overview | `card_id`, `index` |
| `card_downloaded` | Downloads one card from the overview | `card_id`, `usernames_hidden` |
| `download_all_clicked` | Taps "Download N images" | `count` |
| `pack_downloaded` | The ZIP of images was saved | `count`, `of_available`, `card_ids`, `usernames_hidden` |
| `pack_download_failed` | The ZIP couldn't be made | `count` |
| `pack_card_toggled` | Ticks or unticks a card for the download | `card_id`, `included` |
| `usernames_toggled` | Hide usernames switch | `hidden` |
| `reduced_motion_toggled` | Reduce motion switch | `on` |
| `methodology_opened` | Opens "How we calculated this" | |
| `settings_reopened` | Goes back to edit settings | |
| `start_over_clicked` | "Start over" on the data check screen | `from` |
| `data_deleted` | "Delete my data" | |

`cta_clicked` values:

| `location` | `cta` |
|---|---|
| nav | how_to_export, what_you_get, our_promise, get_my_wrapped |
| hero | upload_my_export, try_demo |
| upload | choose_file, try_demo |
| guide | see_screenshots |
| missing_tip | see_how |
| export_page / export_page_nav | i_have_my_zip, get_my_wrapped |
| export_page_top | already_have_zip |

## Dashboards to build in PostHog

1. **Main funnel** (Funnels, by unique users): `$pageview` on `/` → `upload_started` (method ≠ demo) → `upload_succeeded` → `wrapped_generated` → `story_completed` → `card_shared` or `pack_downloaded`.
2. **Export guide drop-off**: `$pageview` on `/export` → `export_step_viewed` step 1, 4, 8, 9 → `cta_clicked` (cta = i_have_my_zip) → `upload_started`. Also a trend of `export_step_viewed` broken down by `step`.
3. **Reminders**: `reminder_added` by `calendar`; visits with `utm_source=reminder` (people who came back from the calendar event).
4. **Came back with a file**: users with `$pageview /export` who later did `upload_succeeded` (Funnels, conversion window 7 days, since Meta takes time to prepare the file).
5. **Upload problems**: `upload_failed` broken down by `reason`.
6. **Missing data**: `upload_succeeded` where `missing_tip_shown` = true, broken down by `kinds_missing`.
7. **Story engagement**: `story_closed` broken down by `furthest_index`; `story_card_viewed` broken down by `card_id`.
8. **Sharing**: `card_shared` by `card_id` and `outcome`; average `count` on `pack_downloaded`.
9. **Demo vs real**: any of the above broken down by `is_demo`.
10. **Traffic sources**: `$pageview` broken down by referring domain or UTM (use links like `?utm_source=instagram&utm_medium=story` in your story link sticker).
