"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { downloadIcs, googleCalendarUrl } from "@/lib/reminder";
import { Calendar, Check, Download } from "./icons";

/** "Request today, come back tomorrow" card with calendar reminder buttons. */
export function RemindMe({ location, compact = false }: { location: string; compact?: boolean }) {
  const [done, setDone] = useState<null | "google" | "ics">(null);
  return (
    <div className={`remind ${compact ? "remind--compact" : ""}`}>
      <div className="remind__text">
        <strong>Request it now, come back tomorrow.</strong>
        <span>
          Asking for your file is free and takes a minute. Meta then takes a few minutes to a few days to get it ready. Set a reminder so
          you don’t forget.
        </span>
      </div>
      <div className="remind__btns">
        <a
          className="btn btn--sm remind__btn"
          href={googleCalendarUrl()}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            setDone("google");
            track("reminder_added", { calendar: "google", location });
          }}
        >
          {done === "google" ? <Check width={15} height={15} /> : <Calendar width={15} height={15} />} Google Calendar
        </a>
        <button
          type="button"
          className="btn btn--sm btn--ghost remind__btn"
          onClick={() => {
            if (!downloadIcs()) return;
            setDone("ics");
            track("reminder_added", { calendar: "ics", location });
          }}
        >
          {done === "ics" ? <Check width={15} height={15} /> : <Download width={15} height={15} />} Apple / Outlook
        </button>
      </div>
      {done && <span className="remind__ok">Reminder set for tomorrow at 7 PM. You can move it in your calendar.</span>}
    </div>
  );
}
