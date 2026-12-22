// Picks today's puzzle. Everyone who plays the same genre + level on the same
// day must get the same artist, without a server. The only shared input is
// the date.
//
// The day changes at midnight in New York for everyone: use easternDay(date)
// from clock.js, which returns that day as "YYYY-MM-DD" (e.g. "2026-12-09").

// Day one of the game: puzzle "no. 001".
export const LAUNCH = "2026-12-08";

import { easternDay } from "./clock.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// "2026-12-08" -> days since 1970-01-01. Date.UTC has no time zones and no
// daylight saving, so every day is exactly DAY_MS long and the division is
// always a whole number.
function dayNumber(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

// 1 on LAUNCH, 2 the day after, ... Counted in New York days, so a player in
// Tokyo and one in Los Angeles see the same number. Never below 1, in case
// someone's clock is set before launch.
export function puzzleNumber(date) {
  return Math.max(1, dayNumber(easternDay(date)) - dayNumber(LAUNCH) + 1);
}

// How many puzzles out of 100 are English-speaking artists.
const ENGLISH_PERCENT = 90;

// Is day `day` (0 = launch day) an English-speaking day? The daily puzzle
// then comes from the English list, otherwise from everyone else. It must
// depend only on `day` (and `key`), so everyone gets the same answer.
// Unlimited mode calls it with a random day, so the same mix applies there.
export function englishDay(day, key) {
  // 0-99, scrambled but the same for everyone. `key` is hashed too, so the
  // genres don't all have their other days on the same date.
  return hash(`${key}#english#${day}`) % 100 < ENGLISH_PERCENT;
}

// lists = { en: [...ids], other: [...ids] } for one genre + level.
// Falls back to the other list when the chosen one is empty.
export function dailyArtist(lists, key, date) {
  const day = puzzleNumber(date) - 1;
  const pick = englishDay(day, key) ? lists.en : lists.other;
  const pool = pick.length ? pick : lists.en.length ? lists.en : lists.other;
  return walk(pool, key, day);
}

// Walks the pool in a fixed, scrambled order that is different for each
// pool:
//
//   index = (a * day + b) mod n
//
// With `a` sharing no factor with n (gcd = 1), this visits every index once
// before any repeats, so an artist comes back only after the whole pool has
// been played (thousands of days), never on back-to-back days. `a` and `b`
// come from a hash of the key, so "pop|radio" and "rock|radio" don't step
// in sync. Rebuilding pool.json changes n and so reshuffles future days.
function walk(pool, key, day) {
  const n = pool.length;
  if (n <= 1) return pool[0];
  const h = hash(key);
  let a = 1 + (h % (n - 1));
  while (gcd(a, n) !== 1) a = (a % (n - 1)) + 1;
  const b = hash(key + "#offset") % n;
  // a * day stays far below 2^53 (a < ~100k, day < ~100k), so no overflow
  return pool[(a * day + b) % n];
}

// FNV-1a: a tiny, well-known string hash. Math.imul keeps the multiply in
// 32-bit integers; >>> 0 makes the result unsigned.
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function gcd(x, y) {
  while (y) [x, y] = [y, x % y];
  return x;
}
