import type { CountdownState } from "../types/flight";

// Target: Jan 1, 2027 00:00:00 local time (matches user request spec)
const TARGET_TIMESTAMP = new Date("2027-01-01T00:00:00").getTime();

export function isPreview2027Enabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("preview2027") === "1";
  } catch {
    return false;
  }
}

export function isNewYear2027Reached(now = Date.now()): boolean {
  return isPreview2027Enabled() || now >= TARGET_TIMESTAMP;
}

function pad(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

export function getCountdownTo2027(now = Date.now(), forceArrived = false): CountdownState {
  const arrived = forceArrived || isNewYear2027Reached(now);

  if (arrived) {
    return {
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
      isLive: true,
      shortLabel: "ARRIVED • 2027",
      fullLabel: "TOUCHDOWN • JAN 1, 2027",
    };
  }

  const diff = TARGET_TIMESTAMP - now;
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days: pad(days),
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
    isLive: false,
    shortLabel: `${pad(days)}d:${pad(hours)}h:${pad(minutes)}m`,
    fullLabel: `${pad(days)}D ${pad(hours)}H ${pad(minutes)}M ${pad(seconds)}S`,
  };
}
