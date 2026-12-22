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
//   hint 1  start   Spotify monthly listeners (build-time snapshot), else
//                   Spotify followers, else Deezer fans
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
    a.monthlyListeners != null
      ? { key: "listeners", label: "monthly listeners", value: formatListeners(a.monthlyListeners) }
      : a.followers != null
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
// How many (n = number of letters in the name):
//   step 1: the first letter, plus one more if the name has 8+ letters
//   step 2: about a third of the letters, at least one more than step 1,
//           and at least 2 left hidden (only 1 for names of 3 letters or less)
//   e.g. "Radiohead" (9): 2 then 3.  "Kendrick Lamar" (13): 2 then 4.
//
// Which ones, in this order:
//   1. the very first letter of the name
//   2. then, one at a time, the hidden letter farthest from any shown letter,
//      so the reveals spread out instead of bunching up. Ties go left.
//   3. the first letters of the other words come last: initials are what
//      make a name click ("K_ _ _  L_ _ _"), so they stay hidden longest.
// No randomness: the same name and step always give the same letters.

const isLetter = (c) => /[\p{L}\p{N}]/u.test(c);

export function letterCount(n, step) {
  if (step < 1 || n === 0) return 0;
  const first = n >= 8 ? 2 : 1;
  if (step === 1) return Math.min(first, n - 1) || 1;
  const keepHidden = n <= 3 ? 1 : 2;
  const third = Math.max(first + 1, Math.round(n / 3));
  return Math.max(1, Math.min(third, n - keepHidden));
}

export function revealLetters(name, step) {
  const chars = [...name];
  const letters = chars.flatMap((c, i) => (isLetter(c) ? [i] : []));
  const count = letterCount(letters.length, step);
  const shown = new Set(revealOrder(chars, letters).slice(0, count));
  return chars.map((char, i) => ({ char, shown: !isLetter(char) || shown.has(i) }));
}

function revealOrder(chars, letters) {
  if (!letters.length) return [];
  const isInitial = (i) => i > letters[0] && !isLetter(chars[i - 1]);
  const order = [letters[0]];
  const rest = letters.slice(1).filter((i) => !isInitial(i));
  while (rest.length) {
    let best = 0;
    let bestDist = -1;
    rest.forEach((i, k) => {
      const dist = Math.min(...order.map((j) => Math.abs(i - j)));
      if (dist > bestDist) [best, bestDist] = [k, dist];
    });
    order.push(rest.splice(best, 1)[0]);
  }
  return [...order, ...letters.filter(isInitial)];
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
