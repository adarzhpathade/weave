"use client";

import { useEffect, useState } from "react";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function formatTimeLeft(ms: number): { main: string; suffix: string; label: string } {
  if (ms <= 0) {
    return { main: "Due now", suffix: "", label: "Due now" };
  }

  const days = Math.floor(ms / DAY);
  const hours = Math.floor(ms / HOUR) % 24;
  const minutes = Math.floor(ms / MINUTE) % 60;

  if (days >= 1) {
    const main = hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    const dayText = `${days} ${days === 1 ? "day" : "days"}`;
    const hourText = hours > 0 ? ` ${hours} ${hours === 1 ? "hour" : "hours"}` : "";
    return { main, suffix: "left", label: `${dayText}${hourText} left` };
  }

  if (hours >= 1) {
    const hourText = `${hours} ${hours === 1 ? "hour" : "hours"}`;
    const minText = minutes > 0 ? ` ${minutes} ${minutes === 1 ? "minute" : "minutes"}` : "";
    return { main: `${hours}h ${minutes}m`, suffix: "left", label: `${hourText}${minText} left` };
  }

  const safeMins = Math.max(1, minutes);
  return {
    main: `${safeMins}m`,
    suffix: "left",
    label: `${safeMins} ${safeMins === 1 ? "minute" : "minutes"} left`,
  };
}

/**
 * Calm countdown without seconds: starts from `serverNow` so the first paint
 * matches the server render, then ticks once per minute on the device clock.
 */
export function Countdown({ target, serverNow }: { target: Date; serverNow: Date }) {
  const [now, setNow] = useState(() => serverNow.getTime());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, MINUTE);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);

  const { main, suffix, label } = formatTimeLeft(target.getTime() - now);

  return (
    <div role="timer" aria-label={label} className="flex items-baseline gap-2">
      <span aria-hidden="true" className="font-display text-h2 font-extrabold tracking-count tabular-nums">
        {main}
      </span>
      {suffix ? (
        <span aria-hidden="true" className="text-small font-semibold text-on-night/65">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
