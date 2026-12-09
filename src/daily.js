// Picks today's puzzle. Everyone who plays on the same day and level must get
// the same artist, without a server. The only shared input is the date.

// Day one of the game: puzzle "no. 001".
export const LAUNCH = "2026-12-08";

// TODO(human): implement these two functions.
//
// puzzleNumber(date)
//   date: a JavaScript Date (usually `new Date()`).
//   Return the puzzle number as an integer: 1 on LAUNCH, 2 the day after, ...
//
// dailyArtist(artists, level, date)
//   artists: the array from data/artists.json
//   level:   "radio" | "deep cut" | "underground"
//   Return one artist object from that level. Same date + level must always
//   give the same artist. Try to avoid repeating an artist on back-to-back days.

export function puzzleNumber(date) {
  return 1; // placeholder, replace
}

export function dailyArtist(artists, level, date) {
  return artists.find((a) => a.level === level); // placeholder, replace
}
