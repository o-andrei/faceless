// Game rules, with no DOM code, so this file can be tested from Node.
//
// A game is just { artist, guesses }. `artist` is the live puzzle from
// puzzle.js; each guess is
//   { kind: "wrong" | "skip" | "correct", text, id }
// where id is the Deezer id of the artist picked from the suggestions.
// Everything else (hints, letters, photo blur, won/lost) is computed from it.
// That makes saving a game trivial: store the guesses, recompute the rest.
//
// What each miss unlocks. 6 guesses means at most 5 misses while playing,
// so there are exactly 6 hints, one per guess:
//   hint 1  start   Spotify followers (Deezer fans if Spotify is unavailable)
//   hint 2  miss 1  debut year (first release)
//   hint 3  miss 2  fans also play (3 names)
//   hint 4  miss 3  top songs (3 most popular, with covers and snippets)
//   hint 5  miss 4  letters, step 1
//   hint 6  miss 5  letters, step 2   <- also your last guess
// The artist photo starts blurred and gets a little sharper with every miss.

export const MAX_GUESSES = 6;
const HINT_COUNT = 4;
export const LETTER_STEPS = 2;
export const TOTAL_HINTS = HINT_COUNT + LETTER_STEPS;

// How many of the TOTAL_HINTS are on screen right now (1 at the start).
export function hintsUsed(game) {
  return Math.min(TOTAL_HINTS, 1 + misses(game));
}

export function newGame(artist, guesses = []) {
  return { artist, guesses: [...guesses] };
}

export function misses(game) {
  return game.guesses.filter((g) => g.kind !== "correct").length;
}

export function status(game) {
  if (game.guesses.some((g) => g.kind === "correct")) return "won";
  if (game.guesses.length >= MAX_GUESSES) return "lost";
  return "playing";
}

// A guess picked from the suggestions has a Deezer id: compare ids, so two
// different artists with the same name can't be confused. A typed name with
// no id falls back to name matching.
export function guess(game, text, id = null) {
  if (status(game) !== "playing") return game;
  const correct = id != null ? id === game.artist.id : isMatch(text, game.artist.name);
  return {
    ...game,
    guesses: [...game.guesses, { kind: correct ? "correct" : "wrong", text: text.trim(), id }],
  };
}

export function skip(game) {
  if (status(game) !== "playing") return game;
  return { ...game, guesses: [...game.guesses, { kind: "skip", text: "", id: null }] };
}

export function visibleHints(game) {
  const a = game.artist;
  const all = [
    a.followers != null
      ? { key: "listeners", label: "spotify followers", value: formatListeners(a.followers) }
      : { key: "listeners", label: "deezer fans", value: formatListeners(a.fans) },
    { key: "debut", label: "first release", value: a.debut ? String(a.debut) : "—" },
    { key: "similar", label: "fans also play", value: a.related.join(" · ") || "—" },
    { key: "songs", label: "top songs", songs: a.songs },
  ];
  return all.slice(0, Math.min(HINT_COUNT, 1 + misses(game)));
}

// Photo blur in px for the current number of misses: very blurry at first.
const BLUR = [26, 20, 15, 11, 7, 4];
export function photoBlur(game) {
  return BLUR[Math.min(misses(game), BLUR.length - 1)];
}

// null until every other hint is out, then letter step 1, 2.
export function letterSlots(game) {
  const step = misses(game) - (HINT_COUNT - 1);
  if (step < 1) return null;
  return revealLetters(game.artist.name, Math.min(step, LETTER_STEPS));
}

export function formatListeners(n) {
  if (n >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}K`;
  return String(n);
}

// ---------------------------------------------------------------------------
// Letter reveal.
//
// Returns one slot per character: { char, shown }. Spaces and punctuation are
// always shown; they are part of the name's shape, not a secret.
//
// How many: a share of the name's letters per step (30%, then 50%), at least
// one, and never all of them, so there is always something left to guess.
//
// Which ones, in this order:
//   1. the first letter of every word ("T_ _ _ _  T_ _  C_ _ _ _ _ _")
//   2. then, one at a time, the hidden letter farthest from any shown letter,
//      so the reveals spread out instead of bunching up. Ties go left.
// No randomness: the same name and step always give the same letters.

const SHARE = [0.3, 0.5];
const isLetter = (c) => /[\p{L}\p{N}]/u.test(c);

export function revealLetters(name, step) {
  const chars = [...name];
  const letters = chars.flatMap((c, i) => (isLetter(c) ? [i] : []));
  const n = letters.length;
  const count =
    step < 1
      ? 0
      : Math.min(n - 1, Math.max(1, Math.round(n * SHARE[Math.min(step, SHARE.length) - 1])));
  const shown = new Set(revealOrder(chars, letters).slice(0, count));
  return chars.map((char, i) => ({ char, shown: !isLetter(char) || shown.has(i) }));
}

function revealOrder(chars, letters) {
  const order = letters.filter((i) => i === 0 || !isLetter(chars[i - 1]));
  const rest = letters.filter((i) => !order.includes(i));
  while (rest.length) {
    let best = 0;
    let bestDist = -1;
    rest.forEach((i, k) => {
      const dist = Math.min(...order.map((j) => Math.abs(i - j)));
      if (dist > bestDist) [best, bestDist] = [k, dist];
    });
    order.push(rest.splice(best, 1)[0]);
  }
  return order;
}

// ---------------------------------------------------------------------------
// PLACEHOLDER (yours to write): name matching.
// Rule: ignore case, spaces, punctuation and "the".
//   isMatch("the weeknd", "The Weeknd") -> true
//   isMatch("fontaines dc", "Fontaines D.C.") -> true
// For now it only ignores case and outer spaces.
export function isMatch(input, answer) {
  return input.trim().toLowerCase() === answer.toLowerCase();
}
