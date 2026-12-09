// Picks today's puzzle. Everyone who plays the same genre + level on the same
// day must get the same artist, without a server. The only shared input is
// the date.
//
// The day changes at midnight in New York for everyone: use easternDay(date)
// from clock.js, which returns that day as "YYYY-MM-DD" (e.g. "2026-12-09").

// Day one of the game: puzzle "no. 001".
export const LAUNCH = "2026-12-08";

// TODO(human): implement these two functions.
//
// puzzleNumber(date)
//   date: a JavaScript Date (usually `new Date()`).
//   Return the puzzle number as an integer: 1 on LAUNCH, 2 the day after, ...
//   Count days between easternDay(date) and LAUNCH, not local dates.
//
// dailyArtist(pool, key, date)
//   pool: Deezer artist ids (numbers) of one genre + level, sorted
//         ascending, the same for everyone (from public/pool.json).
//         Thousands of them, so there's no need to cycle through in order.
//   key:  a string naming that pool, like "hip hop|underground". Use it so
//         each pool gets its own order, instead of all pools stepping in sync.
//   Return one id from `pool`. Same pool + date must always give the
//   same artist. Try to avoid repeating an artist on back-to-back days.

export function puzzleNumber(date) {
  return 1; // placeholder, replace
}

export function dailyArtist(pool, key, date) {
  return pool[0]; // placeholder, replace
}
