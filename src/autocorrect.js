// Turns what the player typed into a real artist, forgiving small typos:
// "radioheda" -> Radiohead, "billy eilish" -> Billie Eilish.
//
// 1. Ask Deezer's search (it already tolerates some typos, and the result
//    is usually cached from the autocomplete).
// 2. Keep the candidates whose name is "close enough" to the typed text.
// 3. Of those, take the most popular, unless an exact match is reasonably
//    popular too: "Billy Eilish" (a small artist) loses to Billie Eilish,
//    but typing "Blur" exactly is never corrected to something bigger.

import { searchArtists } from "./deezer.js";

// Lowercase, drop accents, punctuation, spaces and a leading "the".
export const fold = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^\p{L}\p{N}]/gu, "");

// Edit distance counting insert, delete, substitute and swapping two
// neighbouring letters as one edit each ("imapla" -> "impala" is 1).
// Classic dynamic programming: d[i][j] = edits to turn a[0..i) into b[0..j).
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

// "Close enough": about one typo per four letters, at least one.
const allowed = (s) => Math.max(1, Math.floor(s.length / 4));

// An exact match keeps its spelling if it has at least this share of the
// fans of the most popular close candidate.
const EXACT_SHARE = 0.1;

export async function autocorrect(text) {
  const typed = fold(text);
  if (!typed) return null;
  const found = await searchArtists(text, 10);
  const close = found.filter((a) => distance(typed, fold(a.name)) <= allowed(typed));
  if (!close.length) return null;
  const top = close.reduce((best, a) => (a.fans > best.fans ? a : best));
  const exact = close.find((a) => fold(a.name) === typed);
  return exact && exact.fans >= top.fans * EXACT_SHARE ? exact : top;
}
