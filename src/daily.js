// Picks today's puzzle. Everyone who plays the same genre + level on the same
// day must get the same artist, without a server. The only shared input is
// the date.

// Day one of the game: puzzle "no. 001".
export const LAUNCH = "2026-12-08";

// TODO(human): implement these two functions.
//
// puzzleNumber(date)
//   date: a JavaScript Date (usually `new Date()`).
//   Return the puzzle number as an integer: 1 on LAUNCH, 2 the day after, ...
//
// dailyArtist(pool, key, date)
//   pool: the artists of one genre + level, already filtered, in the same
//         order for everyone (the order of data/artists.json).
//   key:  a string naming that pool, like "hip hop|underground". Use it so
//         each pool gets its own order, instead of all pools stepping in sync.
//   Return one artist from `pool`. Same pool + date must always give the
//   same artist. Try to avoid repeating an artist on back-to-back days.

export function puzzleNumber(date) {
  return 1; // placeholder, replace
}

export function dailyArtist(pool, key, date) {
  return pool[0]; // placeholder, replace
}
