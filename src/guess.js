// Game rules, with no DOM code, so this file can be tested from Node.
//
// A game is just { artist, guesses }, where each guess is
//   { kind: "wrong" | "skip" | "correct", text }
// Everything else (hints shown, letters shown, won/lost) is computed from it.
// That makes saving a game trivial: store the guesses, recompute the rest.

export const MAX_GUESSES = 6;
const HINT_COUNT = 5;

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

export function guess(game, text) {
  if (status(game) !== "playing") return game;
  const kind = isMatch(text, game.artist.name) ? "correct" : "wrong";
  return { ...game, guesses: [...game.guesses, { kind, text: text.trim() }] };
}

export function skip(game) {
  if (status(game) !== "playing") return game;
  return { ...game, guesses: [...game.guesses, { kind: "skip", text: "" }] };
}

// Hints in order. One more is shown after every miss.
export function visibleHints(game) {
  const a = game.artist;
  const all = [
    { key: "listeners", label: "monthly listeners", value: formatListeners(a.monthlyListeners) },
    { key: "genre", label: "genre", value: a.genres.join(" / ") },
    { key: "country", label: "from", value: a.country },
    { key: "similar1", label: "fans also play", value: a.similar[0] },
    { key: "similar2", label: "and", value: a.similar.slice(1).join(" · ") },
  ];
  return all.slice(0, Math.min(HINT_COUNT, 1 + misses(game)));
}

// Letter slots appear once every hint is out; then one letter per extra miss.
export function letterSlots(game) {
  const shown = misses(game) - (HINT_COUNT - 1);
  if (shown < 0) return null;
  return revealLetters(game.artist.name, shown);
}

export function formatListeners(n) {
  if (n >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}K`;
  return String(n);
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

// PLACEHOLDER (yours to write): the letter reveal.
// Return one slot per character of `name`:
//   { char: "A", shown: true }  or  { char: "A", shown: false }
// Spaces and punctuation should always be shown. `count` is how many letters
// to reveal (0 on the first slot row, then 1, 2, ...). Which letters and in
// what order is your choice, but it must be the same every time.
// For now, no letters are ever revealed.
export function revealLetters(name, count) {
  return [...name].map((char) => ({ char, shown: !/[\p{L}\p{N}]/u.test(char) }));
}
