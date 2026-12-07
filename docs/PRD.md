# Instagram Wrapped --- Product Definition

**Working name:** Instagram Wrapped\
**Document type:** Product Requirements Document (PRD)\
**Version:** 1.1\
**Status:** MVP in build (see §21 for implementation status)\
**Platform:** Responsive web application\
**Primary experience:** Upload an Instagram data export and receive a
personalized, shareable annual recap.

------------------------------------------------------------------------

## 1. Product overview

Instagram Wrapped turns a person's Instagram account export into a
visual, story-like recap of their activity, interests, connections, and
habits.

The product is inspired by the emotional, personalized storytelling of
Spotify Wrapped. Instead of relying on continuous API access, the first
version uses the user's own Instagram information export (typically a
ZIP containing JSON and media files) as its primary data source.

The experience should help users answer questions such as:

-   What did I do most on Instagram this year?
-   Which accounts did I interact with most?
-   What kinds of content did I save or engage with?
-   When was I most active?
-   How often did I watch Reels, if watch-history records are present?
-   Do my timestamps suggest late-night browsing or long sequences of
    activity?
-   What does my Instagram activity say about my digital habits?

The product must distinguish **measured facts**, **derived estimates**,
and **playful interpretations**. It must never present estimated
scrolling duration as actual screen time.

### Product promise

**Your year on Instagram, told through your own data.**

### Core principles

1.  **Privacy first:** Process the export locally in the browser where
    practical; do not collect private messages or unrelated sensitive
    data by default.
2.  **Evidence-led storytelling:** Every statistic must be traceable to
    a field or a clearly documented calculation.
3.  **Honest estimates:** Clearly label approximations and avoid
    claiming to know exact screen time.
4.  **Shareable by design:** Turn insights into visually compelling
    cards suitable for social sharing.
5.  **Graceful degradation:** The experience should still work when some
    export categories are missing.

------------------------------------------------------------------------

## 2. Problem statement

Instagram provides users with access to downloadable account
information, but that information is difficult for most people to
interpret. It is spread across multiple files and formats, and it does
not naturally tell a cohesive story.

Users may be curious about their habits---such as the creators they
engage with, the content they save, or their late-night activity---but
they do not have an accessible way to turn their export into an
understandable and entertaining recap.

Instagram Wrapped makes that data approachable through automated
parsing, calculations, visualizations, and narrative cards.

------------------------------------------------------------------------

## 3. Goals and non-goals

### Goals

-   Allow users to upload an Instagram data export.
-   Inspect the archive and identify supported data categories.
-   Parse relevant JSON records and normalize timestamps and account
    identifiers.
-   Generate an annual recap, with an option to analyze all available
    history.
-   Surface activity patterns, interaction summaries, and content
    preferences where supported.
-   Detect Reel-watch records if present in the export.
-   Estimate viewing-session patterns from timestamp sequences, without
    misrepresenting them as actual watch duration.
-   Generate downloadable and shareable story cards.
-   Explain data coverage and limitations to users.

### Non-goals for the MVP

-   Automatically accessing private Instagram activity through an
    unofficial API.
-   Scraping Instagram or automating logged-in browser sessions.
-   Claiming access to every Reel a user has watched.
-   Calculating exact total screen time or exact Reel watch duration
    from view timestamps alone.
-   Identifying profile visitors or people secretly viewing a user's
    profile.
-   Inferring mental-health conditions, addiction, or other sensitive
    traits.
-   Sending messages, following/unfollowing accounts, liking posts, or
    taking actions on Instagram.
-   Selling, sharing, or using uploaded account data for advertising.

------------------------------------------------------------------------

## 4. Target users

### Primary audience

Instagram users who are curious about their digital habits and enjoy
personalized annual recaps.

### Secondary audience

-   Creators who want a personal recap of their content and
    interactions.
-   Heavy Instagram users interested in their Reels and browsing
    patterns.
-   People who enjoy sharing personalized statistics on Stories.
-   Design-conscious users attracted to polished, playful data
    storytelling.

### User needs

-   I want to understand my Instagram activity without manually
    reviewing hundreds of files.
-   I want to see which creators and content I interacted with most.
-   I want to know whether my activity is concentrated at night or
    during certain months.
-   I want a fun, shareable summary of my year.
-   I want to know what data was used and what could not be calculated.

------------------------------------------------------------------------

## 5. Data source and onboarding

### Primary data source

The user downloads their information from Instagram / Meta Accounts
Center and uploads the resulting archive to the product.

The exact export flow and available categories may change. The product
should provide instructions that are easy to update rather than
hardcoding assumptions about Meta's interface.

**Decision (v1.1): no Meta / Instagram API.** App review for the
Instagram APIs is slow and the APIs don't expose the activity history a
recap needs. The user's own "Download your information" export is the
only data source, now and for the foreseeable roadmap.

### Platform-specific export guide

The upload screen shows the export steps beside the drop zone, with a
tab per platform (auto-selected from the visitor's device):

-   **iPhone (iOS app):** Profile → ☰ → Accounts Center → Your
    information and permissions → Download your information.
-   **Android app:** same path as iOS; the finished ZIP lands in the
    Downloads folder.
-   **Web (instagram.com or accountscenter.instagram.com):** More (☰) →
    Settings → Accounts Center → Your information and permissions →
    Download your information. Recommended for large accounts.

All three end with: Download to device → All time → JSON → Low media
quality → Create files. The copy lives in a single config file
(`src/lib/config/exportGuide.ts`) so it can be updated when Meta changes
the flow.

### Recommended export instructions

Ask users to request:

-   Format: JSON
-   Date range: All time, or the longest available range
-   Media quality: Any setting; JSON metadata is the priority
-   Information: All available information, or at minimum the categories
    listed below

Recommended categories to include, when available:

-   Likes
-   Comments
-   Saved posts
-   Followers and following
-   Posts, Reels, Stories, and other shared content
-   Story interactions and replies
-   Search history
-   Reels/video watch history, if offered in the export
-   Messages only if a future feature explicitly needs them; do not
    process them for the MVP

### Upload experience

1.  User lands on the product page.
2.  Product explains what the export is and what data may be analyzed.
3.  User selects or drops the Instagram ZIP archive.
4.  Product validates the archive and scans its file tree.
5.  Product shows detected categories and date coverage.
6.  User chooses a recap period: calendar year, custom range, or all
    available history.
7.  Product processes supported files.
8.  Product displays a coverage report before generating the recap.
9.  User generates their Wrapped.

### Upload validation

Validate:

-   File type and ZIP integrity.
-   Maximum archive size.
-   Presence of recognizable Instagram export structure.
-   Whether JSON files can be parsed.
-   Whether timestamps are present and interpretable.
-   Whether the export contains any supported activity records.

Show actionable errors for invalid archives, unsupported formats, empty
exports, or missing categories.

### Data coverage report

Before the recap is generated, show:

-   Date range detected.
-   Number of records parsed per category.
-   Categories found and not found.
-   Whether Reel/video watch history was detected.
-   Whether timestamps are available.
-   Any parsing warnings or gaps.

Never imply that an absent category means the user had no activity of
that type.

------------------------------------------------------------------------

## 6. Feature set

### 6.1 Your year in numbers

A high-level overview of activity records found in the selected period.

Potential metrics:

-   Likes given.
-   Comments made.
-   Posts saved.
-   Accounts followed during the period, only if follow timestamps are
    available.
-   Story replies or reactions, if represented in the export.
-   Reels/video watch records, if available.
-   Most active month.
-   Most active day of the week.
-   Most active hour.

Each metric must include a definition and the source category used.

### 6.2 Top creators and accounts

Rank accounts based on supported interaction records.

Possible rankings:

-   Most-liked creators.
-   Most-commented-on accounts.
-   Most-saved creators, if saved-item records include creator identity.
-   Most frequent accounts in available interaction history.
-   New follows during the selected period, if timestamped follow events
    exist.

Important limitations:

-   A saved post may not expose enough metadata to identify its creator.
-   A username in an export may be a historical username or may no
    longer resolve.
-   The product must not treat a current following list as a historical
    follow timeline.
-   "Most interacted with" must explain which interaction types
    contribute to the ranking.

### 6.3 Saved-content personality

Use available saved-post metadata to summarize recurring themes,
creators, or formats.

Potential insights:

-   Most-saved creators.
-   Most common available hashtags.
-   Common keywords in available captions or metadata.
-   Repeated content categories, only where classification has adequate
    evidence.

Do not claim to understand the user's interests if the export contains
only opaque post URLs or IDs. If classification requires an external
model, ask for explicit consent and disclose what content would be sent.

### 6.4 Activity calendar

Visualize activity over time.

Potential views:

-   Monthly activity chart.
-   Day-of-week distribution.
-   Hour-of-day distribution.
-   Calendar heatmap.
-   Weekday versus weekend comparison.
-   First and last recorded activity in the selected period.

Use the user's chosen timezone where known. If timezone cannot be
determined, state the timezone assumption and allow correction.

### 6.5 Digital memories

Possible highlights:

-   First recorded interaction in the period.
-   Last recorded interaction in the period.
-   Oldest saved item available in the export.
-   Most-commented own post, if comment counts and post associations are
    available.
-   Most-liked own post only if the export actually contains reliable
    received-like counts.

Do not fabricate popularity rankings from incomplete records.

### 6.6 Instagram personality

Create a playful archetype using transparent rules based on available
activity. Example archetypes:

-   The Collector --- saves a comparatively high share of recorded
    interactions.
-   The Social Butterfly --- comments and replies frequently.
-   The Night Owl --- a high proportion of timestamped activity occurs
    late at night.
-   The Explorer --- interacts with a broad range of accounts.
-   The Reels Regular --- has a high volume of recorded Reel-watch
    events.
-   The Quiet Observer --- has many passive/recorded viewing events
    relative to comments, where the data supports that distinction.

Personality labels are entertainment, not psychological assessments. Do
not infer addiction, loneliness, depression, or other mental-health
states.

------------------------------------------------------------------------

## 7. Reels and doomscrolling analysis

This is a potential differentiator, but also the feature with the
greatest data uncertainty.

### 7.1 What the product may be able to measure

If the user's export includes watch-history records with timestamps and
identifiable Reel/video entries, the product may calculate:

-   Number of recorded Reel/video watch events.
-   Recorded watch events by month.
-   Recorded watch events by day of week.
-   Recorded watch events by hour.
-   Most active Reel-watching day.
-   Longest sequence of closely spaced watch events.
-   Number of detected viewing sessions under a defined session rule.
-   Accounts or creators associated with watch records, if creator
    metadata is present.

The product must verify the actual export schema and record coverage
before promising any of these metrics.

### 7.2 What cannot be reliably measured from timestamps alone

A timestamped watch event does not reveal how long the user watched the
Reel. It may represent a watch, a view event, or an item in a history
list, depending on the export format.

Therefore, timestamps alone cannot reliably establish:

-   Exact total time spent watching Reels.
-   Exact average watch duration per Reel.
-   Whether a Reel was watched to completion.
-   Whether the user replayed a Reel.
-   Whether the app was foregrounded continuously.
-   Whether the user was actively watching or had left the app open.
-   Exact time spent doomscrolling.

Do not multiply the number of watched Reels by an assumed average Reel
duration and present the result as actual time spent.

### 7.3 Session detection

A session is a derived grouping of timestamped events, not a native
Instagram session.

Proposed MVP method:

1.  Sort eligible watch events chronologically.
2.  Start a new session at the first event.
3.  Continue the session when the gap between consecutive events is
    below a configurable threshold.
4.  End the session when the gap exceeds the threshold.
5.  Calculate event count and elapsed time between the first and last
    event.
6.  Label the elapsed time as **session span**, not watch time.

Suggested initial threshold: 5 minutes. This must be configurable and
validated against sample exports.

Potential session metrics:

-   Number of detected sessions.
-   Median events per session.
-   Longest session span.
-   Longest session by event count.
-   Sessions starting after midnight.
-   Share of watch events occurring in late-night hours.
-   Days with the highest recorded watch activity.

A session span includes gaps between recorded events and is not equal to
continuous viewing time.

### 7.4 Doomscrolling definition

For product storytelling, define a "doomscrolling session" as a session
with a high number of consecutive recorded watch events and/or a long
elapsed span, based on transparent thresholds.

Example rule for an initial experiment:

-   At least 10 recorded watch events in one detected session; or
-   Session span of at least 20 minutes, provided enough events are
    present.

These are product-defined heuristics, not clinical definitions. They
should be tested and tuned.

Potential cards:

-   "Your longest Reel session" --- event count and elapsed span.
-   "Your midnight rabbit hole" --- late-night watch-event count.
-   "The one-more-Reel streak" --- longest sequence of closely spaced
    events.
-   "Your peak scrolling day" --- day with the most recorded watch
    events.
-   "Your Reel-heavy month" --- month with the most recorded watch
    events.
-   "Your scrolling clock" --- distribution of watch events by hour.

All cards must include an explanatory label such as "based on recorded
watch-history events" and avoid claims about actual screen time.

### 7.5 Watch-history coverage warning

Instagram's in-app Reels Watch History may be limited to a recent
period, and downloadable exports may vary by account, region, selected
categories, and export version. The product must not assume a full-year
watch history exists.

If the export contains only recent history:

-   Show the actual detected coverage period.
-   Do not extrapolate the recent data to the whole year.
-   Label the section "Recent Reels activity" rather than "Your year in
    Reels".
-   Allow the rest of Wrapped to proceed normally.

If no watch-history data is found, hide Reels-specific cards and explain
why.

------------------------------------------------------------------------

## 8. Shareable Wrapped experience

The output should feel like a sequence of editorial story cards rather
than a dense analytics dashboard.

### Suggested story sequence

1.  **Cover:** "Your Instagram year, decoded."
2.  **The big number:** Total recorded interactions.
3.  **Your year in activity:** Monthly activity visualization.
4.  **Your top creators:** Accounts with the highest supported
    interaction counts.
5.  **Your saved-content era:** Saved-post highlights.
6.  **Your Instagram personality:** A playful archetype.
7.  **Your peak hour:** When recorded activity was highest.
8.  **The Reels report:** Only if suitable watch-history data exists.
9.  **The doomscroll report:** Session estimates with explicit caveats.
10. **Your digital memories:** First/last recorded interactions or other
    supported highlights.
11. **Closing card:** A summary and share prompt.

### Visual direction

-   Mobile-first, 9:16 story format.
-   Strong typography and large numerical callouts.
-   Distinct color themes for each chapter.
-   Motion and transitions should be lightweight and optional.
-   Charts should be simple and legible at phone size.
-   Provide a consistent card system for exporting images.
-   Offer a reduced-motion mode.
-   Avoid copying Spotify's exact visual identity, layouts, or branded
    assets.

**Design bar (v1.1):** the experience should feel as premium as the best
consumer recaps (Spotify Wrapped, CRED and similar) without copying any
of them. Concretely:

-   A custom WebGL shader field (domain-warped noise, film grain) behind
    the hero, processing screen and story viewer; its palette glides to
    each chapter's colours as the story advances. Falls back to CSS
    gradients without WebGL and freezes under reduced motion.
-   Editorial type system: condensed variable grotesk for numbers and
    headlines, italic serif for emotional accents, mono for metadata.
-   Choreographed card entrances (staggered blur-rise, count-up numbers,
    growing bars, radial clock), 3D card transitions, hold-to-pause,
    swipe and keyboard navigation.
-   Each chapter has its own colour world and generative art (rings,
    bursts, scrolling tickers), and the closing card is a "receipt".
-   Story controls sit outside the card, so exported images are clean
    1080×1920 PNGs.

### Sharing

Users should be able to:

-   Download individual story cards.
-   Download the complete recap as a set of images.
-   Download a PDF recap if supported.
-   Share a privacy-safe summary link only if they explicitly opt in.
-   Hide usernames or blur account identities before sharing.
    **(v1.1: on by default for every exported image; the on-screen
    story shows real names because it never leaves the device.)**
-   Exclude any individual card from the share pack.

Never include DMs, private message contents, email addresses, phone
numbers, or sensitive personal details in shareable cards.

------------------------------------------------------------------------

## 9. User journey

### Primary flow

1.  Landing page introduces the product and privacy promise.
2.  User reads export instructions.
3.  User uploads the ZIP archive.
4.  Product validates the file and scans the archive.
5.  Product displays detected data categories and coverage.
6.  User selects the year or date range.
7.  Product parses and normalizes the data.
8.  Product calculates metrics and confidence/coverage indicators.
9.  User previews the Wrapped.
10. User customizes privacy settings and card visibility.
11. User exports and shares their recap.
12. Product offers a clear option to delete the processed data and
    session.

### Empty and partial states

-   No supported files found.
-   Export is invalid or corrupted.
-   Some categories are missing.
-   Watch history is absent.
-   Watch history exists but has no usable timestamps.
-   Records exist only for a short date range.
-   User has too little activity for a meaningful ranking.
-   Some usernames or post metadata are unavailable.

The product should never show a zero for missing data. Use "Not
available in this export" instead.

------------------------------------------------------------------------

## 10. Functional requirements

### Upload and parsing

-   Accept Instagram ZIP exports.
-   Validate ZIP contents and file size.
-   Identify supported JSON files using schema/content detection, not
    only filenames.
-   Support multiple export folder structures.
-   Handle malformed JSON gracefully.
-   Normalize timestamps into a consistent internal representation.
-   Preserve source-file and record references for traceability.
-   Deduplicate records where the export contains overlapping entries.
-   Avoid loading unnecessary media files into memory.

### Analysis

-   Support selectable date ranges.
-   Calculate counts only from records within the selected range.
-   Group activity by day, week, month, weekday, and hour.
-   Rank creators only when identity metadata is available.
-   Detect watch sessions only from eligible timestamped watch records.
-   Record metric provenance and coverage.
-   Distinguish unavailable data from zero activity.

### Story generation

-   Generate cards from a defined metric schema.
-   Hide unsupported cards.
-   Allow users to remove cards.
-   Allow username redaction.
-   Export images at story-friendly dimensions.
-   Include caveats on estimates and incomplete coverage.

### Privacy controls

-   Explain what is processed before upload.
-   Process locally where feasible.
-   Do not transmit the archive to a server by default.
-   Do not parse message content in the MVP.
-   Do not retain raw exports after processing.
-   Provide an explicit delete/reset action.
-   Do not use uploaded data for model training or advertising.
-   If server processing or third-party AI analysis is introduced,
    require explicit opt-in and explain the data flow.

------------------------------------------------------------------------

## 11. Data model and processing architecture

### Suggested normalized entities

**ActivityEvent**

-   `id`
-   `source_file`
-   `event_type`
-   `timestamp_utc`
-   `timestamp_local`
-   `actor_username` (nullable)
-   `target_username` (nullable)
-   `content_id` (nullable)
-   `content_url` (nullable)
-   `metadata`
-   `parse_confidence`
-   `date_coverage_group`

**WatchEvent**

-   `id`
-   `source_file`
-   `timestamp_utc`
-   `timestamp_local`
-   `creator_username` (nullable)
-   `content_id` (nullable)
-   `content_url` (nullable)
-   `metadata`
-   `is_valid_for_session_analysis`

**DetectedSession**

-   `id`
-   `start_timestamp`
-   `end_timestamp`
-   `event_count`
-   `session_span_seconds`
-   `gap_threshold_seconds`
-   `session_rule_version`

**MetricResult**

-   `metric_key`
-   `value`
-   `period_start`
-   `period_end`
-   `source_categories`
-   `calculation_method`
-   `coverage_note`
-   `confidence_level`

### Processing pipeline

1.  ZIP inspection.
2.  File classification.
3.  JSON parsing.
4.  Schema normalization.
5.  Timestamp normalization.
6.  Record validation.
7.  Deduplication.
8.  Date-range filtering.
9.  Metric calculation.
10. Session detection.
11. Story-card selection.
12. Image export.

### Recommended architecture

For the MVP, use client-side processing to minimize privacy risk:

-   Frontend: Next.js / React.
-   Parsing: browser ZIP library and JSON processing.
-   Visualization: lightweight charting library.
-   Image generation: browser canvas or a DOM-to-image approach.
-   Persistence: none by default; keep results in the current browser
    session.

If the product later needs accounts, saved reports, or server-side
processing, introduce a backend and database only after a privacy and
security review.

------------------------------------------------------------------------

## 12. Metric definitions

Every metric should have a documented formula.

  -----------------------------------------------------------------------
  Metric                  Definition              Caveat
  ----------------------- ----------------------- -----------------------
  Likes given             Count of valid like     Depends on export
                          records in selected     coverage
                          period                  

  Comments made           Count of valid comment  Deleted or unavailable
                          records                 records may be absent

  Saved posts             Count of valid          Creator may not be
                          saved-item records      identifiable

  Most active month       Month with the most     Depends on included
                          selected activity       event types
                          events                  

  Peak activity hour      Hour with the most      Timezone must be
                          timestamped events      disclosed

  Top creator             Creator with the most   Define interaction
                          qualifying interactions weights

  Watch-event count       Count of valid          Not necessarily unique
                          watch-history records   Reels or completed
                                                  views

  Detected session count  Number of groups under  Derived estimate
                          the configured gap rule 

  Session span            Difference between      Not actual watch
                          first and last event    duration
                          timestamps in a session 

  Late-night share        Watch events in         Depends on timezone and
                          configured late-night   coverage
                          window divided by all   
                          eligible watch events   

  Longest watch sequence  Highest event count in  Not proof of continuous
                          one detected session    viewing
  -----------------------------------------------------------------------

### Interaction weighting

If a combined "top creator" score is used, make the weights visible and
configurable. For example:

-   Like: 1 point.
-   Comment: 3 points.
-   Save: 2 points.
-   Other interactions: only if their semantics are clear.

These are product choices, not Instagram-defined values. Prefer showing
individual counts alongside any composite score.

------------------------------------------------------------------------

## 13. Privacy, security, and compliance

Instagram exports may contain highly sensitive personal information,
including private communications and details about other people.

Requirements:

-   Minimize data collection.
-   Do not parse DMs for the MVP.
-   Do not expose private data in analytics or logs.
-   Do not upload the full ZIP unless necessary and explicitly
    disclosed.
-   Do not send data to third-party AI services without clear opt-in.
-   Use secure transport and storage if server processing is introduced.
-   Set short retention periods and document them.
-   Provide a deletion mechanism.
-   Avoid collecting account passwords or asking users to share session
    cookies.
-   Do not scrape Instagram or bypass platform access controls.
-   Review Meta's current terms and applicable privacy laws before
    launch.

A user uploading an export does not grant permission to publish
information about other people. Share cards must be privacy-safe by
default.

------------------------------------------------------------------------

## 14. Analytics and success metrics

### Product funnel

-   Landing-page to export-instruction conversion.
-   Export upload completion rate.
-   Valid export rate.
-   Parsing success rate.
-   Percentage of users with each supported data category.
-   Wrapped generation completion rate.
-   Story-card download rate.
-   Share action rate.

### Quality metrics

-   Percentage of metrics with traceable source records.
-   Parsing error rate by export structure.
-   Incorrect or duplicate record rate.
-   Percentage of watch-history exports with usable timestamps.
-   User-reported metric accuracy.
-   Percentage of cards hidden due to insufficient data.

### North-star metric

**Completed Wrapped exports per valid uploaded archive.**

Do not collect raw Instagram activity for product analytics. Use
aggregated, privacy-preserving event telemetry.

------------------------------------------------------------------------

## 15. MVP scope and prioritization

### P0 --- Required for first release

-   Upload and validate Instagram ZIP.
-   Parse JSON files and detect supported categories.
-   Display data coverage and missing-category states.
-   Select year/date range.
-   Calculate likes, comments, saves, and basic activity trends where
    present.
-   Generate top-creator rankings where identity metadata exists.
-   Create a sequence of shareable story cards.
-   Provide privacy-safe export and delete/reset controls.
-   Explain limitations directly in the product.

### P1 --- High-value follow-up

-   Reels/watch-history parser after schema validation.
-   Watch-event timeline and hourly distribution.
-   Configurable session detection.
-   Doomscroll session cards with clear estimate labels.
-   Personality archetypes.
-   More customization and card themes.
-   PDF export.

### P2 --- Later exploration

-   Content-topic classification from available captions or metadata,
    with consent if external processing is involved.
-   Creator and content-format insights.
-   Comparison with a user's own prior years when multiple exports are
    supplied.
-   Optional account system for saving multiple reports.
-   Privacy-preserving aggregate benchmarks, only with explicit consent
    and adequate sample sizes.

------------------------------------------------------------------------

## 16. Risks and assumptions

### Major risks

1.  **Export variability:** Instagram's archive structure and available
    categories can change.
2.  **Incomplete watch history:** Reels watch records may be absent,
    limited, or inconsistent.
3.  **Ambiguous semantics:** A watch-history entry may not mean a
    completed view.
4.  **Timezone ambiguity:** Timestamps may not clearly encode the user's
    local timezone.
5.  **Identity resolution:** Usernames and content metadata may be
    missing or outdated.
6.  **Privacy concerns:** Exports can include information users did not
    intend to analyze.
7.  **Misleading storytelling:** Playful cards may overstate what the
    data proves.

### Mitigations

-   Build a schema-inspection and coverage layer before analytics.
-   Test with multiple real exports from different accounts and export
    dates.
-   Version parsers by observed export schema.
-   Store metric definitions and parser versions with results.
-   Clearly label estimates and date coverage.
-   Hide cards that do not meet minimum data requirements.
-   Default to local processing and privacy-safe sharing.

### Key assumption to validate

The MVP assumes that a useful portion of users' exports contains enough
timestamped interaction data to generate an entertaining recap. This
must be validated with real sample archives before committing to a full
feature set.

------------------------------------------------------------------------

## 17. Discovery and validation plan

Before implementation:

1.  Obtain 5--10 voluntarily supplied, anonymized Instagram exports from
    different account types and export dates.
2.  Ask contributors to remove or exclude private message data.
3.  Inventory filenames, JSON structures, timestamp formats, and record
    counts.
4.  Determine which metrics can be calculated consistently.
5.  Specifically inspect whether watch-history files exist, what each
    record means, and how far back timestamps go.
6.  Build a parser proof of concept.
7.  Compare calculated counts with any corresponding in-app Instagram
    data available to the contributor.
8.  Test whether users understand the difference between watch-event
    count, session span, and actual screen time.
9.  Revise the MVP scope based on observed data coverage.

### Go/no-go criteria for Reels Wrapped

Proceed with the Reels feature only if sample exports demonstrate:

-   A recognizable and repeatable watch-history structure.
-   Usable timestamps.
-   Sufficient records for meaningful patterns.
-   Clear enough semantics to describe the events accurately.

If these conditions are not met, launch the core Instagram Wrapped first
and treat Reels analysis as an optional experimental module.

------------------------------------------------------------------------

## 18. Open questions

-   Which export structures and categories are consistently available
    across account types and regions?
-   Does watch history appear in downloadable archives, and what is its
    actual coverage?
-   Are watch records unique per Reel, or can repeated views create
    multiple records?
-   Can creator identity be reliably associated with saved and watched
    content?
-   Should the first release support only a calendar-year recap or any
    custom date range?
-   Should users be able to compare multiple years?
-   Is local-only processing sufficient for the desired sharing and
    persistence experience?
-   Which story-card sequence produces the strongest completion and
    sharing rates?

------------------------------------------------------------------------

## 19. Product positioning and sample copy

### Hero

**Your Instagram year, decoded.**

All the likes, saves, comments, creators, and late-night rabbit
holes---turned into a recap of your year.

### Supporting copy

Upload your Instagram data export and discover the patterns behind your
year. Your activity, your highlights, your story.

### Privacy reassurance

Your export can contain private information. We only process the
categories needed for your recap, and the first version is designed to
analyze your data in your browser without storing your archive on our
servers.

Only use this claim if the implementation actually processes data
locally.

### Reels disclaimer

Reels insights are based on watch-history records included in your
export. They may not represent every Reel you watched, and session
duration is an estimate based on timestamps---not actual screen time.

------------------------------------------------------------------------

## 20. Definition of done

The MVP is ready for release when:

-   A valid supported export can be uploaded and parsed.
-   Unsupported or missing categories are handled without misleading
    zero values.
-   Every displayed statistic has a documented calculation and source.
-   The user can see the detected date coverage.
-   Reels cards appear only when watch-history data passes validation.
-   Session span is never described as actual watch duration.
-   Share cards do not expose private messages or sensitive information.
-   Users can export their cards and clear their data.
-   The experience works on common mobile screen sizes.
-   The parser has been tested against multiple real, voluntarily
    supplied exports.
-   Privacy and platform-policy reviews are complete.

------------------------------------------------------------------------

**Product thesis:** Instagram Wrapped should not pretend to know
everything a user did on Instagram. It should turn the data Instagram
actually provides into a delightful, transparent, and privacy-conscious
story about the user's digital year.

------------------------------------------------------------------------

## 21. Implementation status (v1.1)

Built as a static Next.js site (`output: "export"`): no server exists
that could receive data, which is what lets the privacy copy make its
"processed in your browser" claim truthfully (§19).

### Shipped

-   **Ingest:** random-access ZIP reader that reads only the archive
    index and the JSON entries, never photos or videos; ZIP64; multiple
    ZIP parts at once; loose JSON files. Message, personal-information
    and login folders are never decompressed.
-   **Parsing:** content-based detection (top-level keys and record
    field signatures, with path hints as a fallback). Supports the
    `string_list_data`, `string_map_data`, `media[]` and 2024+
    `label_values` shapes; repairs Latin-1 mojibake; normalises
    seconds and milliseconds; removes exact duplicates across overlapping
    archives.
-   **Validation and errors:** not a ZIP, truncated download, encrypted,
    HTML-format export, not an Instagram export, no timestamped
    activity, malformed JSON (warned and skipped).
-   **Coverage report:** per-category counts, date ranges and duplicates
    removed; found / not-in-export states; watch-history detection with
    a coverage-window warning; parse warnings.
-   **Settings:** year, all time or a custom range; timezone (defaults to
    the browser's, changeable); session gap; late-night window.
-   **Metrics, all with provenance (`MetricResult`):** counts, monthly or
    yearly timeline, calendar heatmap, weekday/hour distributions,
    streaks, top creators (weighted, weights shown), saved-content
    insights, follows, Reels report (labelled "Recent Reels activity"
    when coverage is under 300 days), gap-based sessions and doomscroll
    heuristics, archetypes.
-   **Story:** 11 cards, each hidden with a stated reason when evidence
    is insufficient; share sheet / PNG download per card; ZIP of the
    selected cards; methodology drawer; delete/reset.
-   **Demo mode:** a deterministic synthetic export, run through the real
    pipeline.
-   **Tests:** ZIP reader, extraction, sessions and end-to-end pipeline
    (privacy, dedupe, null-not-zero, card gating).

### Not yet built

-   PDF export (P1).
-   Privacy-preserving funnel telemetry (§14). Nothing is collected
    today.
-   Validation against 5–10 real exports (§17). The parser is built
    from documented export shapes and synthetic fixtures; real exports
    are the next gate, particularly for watch-history semantics.
-   A Web Worker for parsing very large exports. Parsing currently yields
    to the UI between files.

### v1.2 changes (December 2026)
- **Own account excluded.** The account name is read from the archive name (`instagram-<username>-<date>-…`) and can be edited on the coverage screen. It is left out of creator, saved and Reels rankings and out of "different accounts".
- **Chat counts (on by default, can be switched off).** Only `messages/inbox/*/message_N.json` files for 1:1 chats are read. The app keeps the chat's folder, the other person's display name, and per message the time, who sent it and whether it was a shared post or Reel. Message text is discarded immediately. Chats feed the Private tab of the inner circle card and do not change the Public ranking.
- **Year chart.** Bars are to scale, and tapping a month shows its likes, story reactions, comments and saves. If an interaction type only starts partway through the period (Instagram often exports only recent story interactions), the card says so, because that inflates recent months.
- **Peak hour.** This is shown on a real 12-hour clock face, with AM hours on the inner ring and PM hours on the outer ring.
- **Estimated Reels time.** This is the sum of session spans plus one typical gap per session (at most 45 s; 20 s for single-record sessions). It covers only the watch history Instagram exported and is labelled as an estimate. The Reels chart is shown by month when the history spans more than one month, otherwise by day.
