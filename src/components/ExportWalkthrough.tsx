import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Arrow, ArrowLeft, Check, Lock } from "@/components/icons";
import { Logo } from "@/components/ui";
import { EXPORT_GUIDE_UPDATED, NOT_NEEDED } from "@/lib/config/exportGuide";
import "./exportWalkthrough.css";
import { TrackSeen } from "./analytics/TrackSeen";
import { TrackClick } from "./analytics/TrackClick";
import { RemindMe } from "./RemindMe";

/** A highlight on a screenshot, in percent of the cropped 1080×2290 image. */
interface Mark {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  /** Where the label sits: above the box (default), under it, or inside on the right. */
  at?: "above" | "below" | "inside";
}

type Screen =
  | { kind: "shot"; src: string; alt: string; marks: Mark[] }
  | { kind: "mock"; render: () => ReactNode; alt: string };

interface Step {
  title: string;
  body: ReactNode;
  screen: Screen;
}

const shot = (name: string, alt: string, marks: Mark[]): Screen => ({
  kind: "shot",
  src: `/export-guide/${name}.webp`,
  alt,
  marks,
});

const ROW = { x: 3.4, w: 93.2 };

const STEPS: Step[] = [
  {
    title: "Open your profile, tap the menu",
    body: (
      <>
        Go to your profile tab and tap the <Menu /> menu in the top-right corner.
      </>
    ),
    screen: { kind: "mock", render: () => <ProfileMock />, alt: "Instagram profile with the menu icon in the top-right highlighted" },
  },
  {
    title: "Tap Meta Account",
    body: "It sits right at the top of Settings and activity, under Your account.",
    screen: shot("android-1-settings", "Settings and activity with Meta Account highlighted", [
      { ...ROW, y: 16.6, h: 7.2, label: "Meta Account", at: "below" },
    ]),
  },
  {
    title: "Tap Your information and permissions",
    body: "Scroll a little if you need to. It’s in the list under Login and security.",
    screen: shot("android-2-meta-account", "Meta Account screen with Your information and permissions highlighted", [
      { ...ROW, y: 48.4, h: 5.7 },
    ]),
  },
  {
    title: "Tap Export your information",
    body: "The first option in the second group.",
    screen: shot("android-3-your-information", "Your information and permissions with Export your information highlighted", [
      { ...ROW, y: 23.5, h: 5.4 },
    ]),
  },
  {
    title: "Tap Create export",
    body: "The big blue button. Any exports you made before show up under Available downloads.",
    screen: shot("android-4-export-your-information", "Export your information with the Create export button highlighted", [
      { ...ROW, y: 19.1, h: 5.1 },
    ]),
  },
  {
    title: "Choose the account you want",
    body: "Pick the Instagram account you want a Wrapped for, then tap Next.",
    screen: { kind: "mock", render: () => <AccountMock />, alt: "Choose account screen with an Instagram account selected" },
  },
  {
    title: "Choose Export to device",
    body: (
      <>
        Meta asks where the file should go. Pick <b>Export to device</b>, not an external service.
      </>
    ),
    screen: { kind: "mock", render: () => <DestinationMock />, alt: "Choose where to export, with Export to device selected" },
  },
  {
    title: "Set the format to JSON, then Start export",
    body: (
      <>
        This is the step that matters. Format is <b>HTML</b> by default and we can only read <b>JSON</b>. Set Date range to{" "}
        <b>Last year</b> (or All time) and Media quality to <b>Low</b> so the file stays small, then tap Start export.
      </>
    ),
    screen: shot("android-5-confirm-export", "Confirm your export with Date range, Format, Media quality and Start export highlighted", [
      { ...ROW, y: 50.6, h: 6.3, label: "Last year", at: "inside" },
      { ...ROW, y: 57.2, h: 6.5, label: "Change to JSON", at: "inside" },
      { ...ROW, y: 64.0, h: 6.7, label: "Low", at: "inside" },
      { ...ROW, y: 91.6, h: 4.0, label: "Then tap" },
    ]),
  },
  {
    title: "Download it when it’s ready",
    body: "Meta sends a notification, usually within minutes to a few days. Come back to Export your information and tap Download. You have four days before it expires. Then drop the ZIP on Insta Wrapped, still zipped.",
    screen: shot("android-4-export-your-information", "Available downloads with the Download button highlighted", [
      { x: 10.4, y: 56.3, w: 41.6, h: 4.2, label: "Download", at: "below" },
    ]),
  },
];

export function ExportWalkthrough() {
  return (
    <div className="xw">
      <TrackSeen selector="[data-track-step]" event="export_step_viewed" />
      <nav className="nav nav--scrolled">
        <Link href="/" style={{ textDecoration: "none" }} aria-label="Insta Wrapped home">
          <Logo />
        </Link>
        <div className="nav__links">
          <TrackClick event="cta_clicked" props={{ cta: "get_my_wrapped", location: "export_page_nav" }}>
            <Link className="btn btn--sm" href="/#upload">
              Get my Wrapped <Arrow width={14} height={14} />
            </Link>
          </TrackClick>
        </div>
      </nav>

      <header className="xw__head">
        <Link className="xw__back" href="/">
          <ArrowLeft width={16} height={16} /> Back
        </Link>
        <span className="mono xw__eyebrow">How to export · Updated {EXPORT_GUIDE_UPDATED}</span>
        <h1 className="display xw__title">
          Get your Instagram data, <span className="serif">in nine taps.</span>
        </h1>
        <p className="xw__lede">
          Insta Wrapped runs on the file Instagram gives you, not your password. Here’s exactly where it lives in the app. Shown on
          Android; iPhone uses the same menus.
        </p>
        <ul className="xw__chips">
          <li>
            <Check width={14} height={14} /> Format: JSON
          </li>
          <li>
            <Check width={14} height={14} /> Export to device
          </li>
          <li>
            <Check width={14} height={14} /> Media quality: Low
          </li>
        </ul>
        <TrackClick event="cta_clicked" props={{ cta: "already_have_zip", location: "export_page_top" }}>
          <Link className="havezip" href="/#upload">
            Already have your ZIP? <b>Drop it in</b> <Arrow width={14} height={14} />
          </Link>
        </TrackClick>
      </header>

      <ol className="xw__steps">
        {STEPS.map((s, i) => (
          <Fragment key={s.title}>
            {i === STEPS.length - 1 && (
              <li className="xw__remind">
                <RemindMe location="export_page" />
              </li>
            )}
            <li className="xw__step" data-track-step={i + 1} data-track-of={STEPS.length}>
              <div className="xw__copy">
                <span className="xw__n">{String(i + 1).padStart(2, "0")}</span>
                <h2>{s.title}</h2>
                <p>{s.body}</p>
                {s.screen.kind === "mock" && <span className="xw__illus">Illustration</span>}
              </div>
              <Phone screen={s.screen} />
            </li>
          </Fragment>
        ))}
      </ol>

      <section className="xw__end">
        <div className="xw__note">
          <Lock width={18} height={18} />
          <p>
            Your screenshots here have names, emails and photos hidden. Your own export stays on your device too: we read it in your
            browser and never upload it. Optional: {NOT_NEEDED}
          </p>
        </div>
        <TrackClick event="cta_clicked" props={{ cta: "i_have_my_zip", location: "export_page" }}>
          <Link className="btn" href="/#upload">
            I have my ZIP <Arrow width={16} height={16} />
          </Link>
        </TrackClick>
      </section>
    </div>
  );
}

function Menu() {
  return (
    <svg className="xw__inline-ic" viewBox="0 0 24 24" width="16" height="16" aria-label="three lines">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Phone({ screen }: { screen: Screen }) {
  return (
    <figure className="xw__phone" aria-label={screen.alt}>
      <div className="xw__screen">
        {screen.kind === "shot" ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={screen.src} alt={screen.alt} loading="lazy" width={1080} height={2290} />
            {screen.marks.map((m, i) => (
              <span
                key={i}
                className="xw__mark"
                style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }}
              >
                {m.label && <span className={`xw__tag xw__tag--${m.at ?? "above"}`}>{m.label}</span>}
              </span>
            ))}
          </>
        ) : (
          screen.render()
        )}
      </div>
    </figure>
  );
}

// ───────────── illustrated screens for steps with no screenshot ─────────────

function Bar({ w, h = 10 }: { w: number | string; h?: number }) {
  return <span className="mk__bar" style={{ width: w, height: h }} />;
}

function ProfileMock() {
  return (
    <div className="mk">
      <div className="mk__top">
        <Bar w="38%" h={14} />
        <span className="mk__icons">
          <span className="mk__plus">+</span>
          <span className="mk__burger">
            <Menu />
            <span className="xw__tag xw__tag--below">Tap here</span>
          </span>
        </span>
      </div>
      <div className="mk__profile">
        <span className="mk__avatar" />
        <div className="mk__stats">
          {["posts", "followers", "following"].map((l) => (
            <span key={l}>
              <b>
                <Bar w={26} h={12} />
              </b>
              <small>{l}</small>
            </span>
          ))}
        </div>
      </div>
      <Bar w="44%" />
      <Bar w="70%" />
      <div className="mk__btns">
        <span>Edit profile</span>
        <span>Share profile</span>
      </div>
      <div className="mk__grid">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <div className="mk__tabbar">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} />
        ))}
        <span className="mk__me" />
      </div>
    </div>
  );
}

function AccountMock() {
  return (
    <div className="mk mk--sheet">
      <span className="mk__back">
        <ArrowLeft width={18} height={18} />
      </span>
      <h3>Choose account</h3>
      <p>Select the account you want to export information from.</p>
      <div className="mk__list">
        <div className="mk__row mk__row--on">
          <span className="mk__avatar mk__avatar--sm" />
          <span className="mk__rowtext">
            <Bar w="60%" />
            <small>Instagram</small>
          </span>
          <span className="mk__radio mk__radio--on">
            <Check width={12} height={12} />
          </span>
          <span className="xw__tag">Your account</span>
        </div>
        <div className="mk__row">
          <span className="mk__avatar mk__avatar--sm" />
          <span className="mk__rowtext">
            <Bar w="48%" />
            <small>Facebook</small>
          </span>
          <span className="mk__radio" />
        </div>
      </div>
      <span className="mk__cta">Next</span>
    </div>
  );
}

function DestinationMock() {
  return (
    <div className="mk mk--sheet">
      <span className="mk__back">
        <ArrowLeft width={18} height={18} />
      </span>
      <h3>Choose where to export</h3>
      <p>You can save a copy to your device or send it to another service.</p>
      <div className="mk__list">
        <div className="mk__row mk__row--on">
          <span className="mk__rowtext">
            <b>Export to device</b>
            <small>Save a copy of your information</small>
          </span>
          <span className="mk__radio mk__radio--on">
            <Check width={12} height={12} />
          </span>
          <span className="xw__tag">Pick this</span>
        </div>
        <div className="mk__row">
          <span className="mk__rowtext">
            <b>Export to external service</b>
            <small>Send it somewhere else</small>
          </span>
          <span className="mk__radio" />
        </div>
      </div>
      <span className="mk__cta">Next</span>
    </div>
  );
}
