// The daily puzzle changes at midnight in New York, the same moment for
// everyone wherever they are. Intl does the time-zone maths (including the
// switch between EST and EDT), so we never hard-code a -5 or -4 offset.

const ZONE = "America/New_York";

const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function nyParts(date) {
  const p = Object.fromEntries(parts.formatToParts(date).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}

// The calendar day in New York as "YYYY-MM-DD".
// At 23:30 in New York on Dec 8 it's already Dec 9 in London, but this
// still says "2026-12-08", so London and New York get the same puzzle.
export function easternDay(date = new Date()) {
  const { y, mo, d } = nyParts(date);
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// Seconds until the next New York midnight. (On the two days a year when
// clocks change, the day is 23 or 25 hours long; this is off by up to an
// hour on those days only, which is fine for a countdown.)
export function secondsToNextDay(date = new Date()) {
  const { h, mi, s } = nyParts(date);
  return 24 * 3600 - (h * 3600 + mi * 60 + s);
}
