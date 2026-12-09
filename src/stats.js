// Everything stored in localStorage lives here.
//
// faceless:day:<number>:<pool>  -> the guesses of that daily puzzle
// faceless:stats:<pool>         -> { played, won, streak, best, lastNumber }
//
// <pool> is "genre|level", e.g. "hip hop|underground": every genre + level
// has its own daily, so it also has its own streak.
//
// localStorage can throw (private mode, storage full), so every access is
// wrapped: the game keeps working, it just won't remember.

const PREFIX = "faceless:";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore: storage unavailable
  }
}

export function loadDay(number, pool) {
  return read(`day:${number}:${pool}`, null);
}

export function saveDay(number, pool, guesses) {
  write(`day:${number}:${pool}`, guesses);
}

const EMPTY = { played: 0, won: 0, streak: 0, best: 0, lastNumber: null };

export function getStats(pool) {
  return { ...EMPTY, ...read(`stats:${pool}`, {}) };
}

// Call once when a daily puzzle ends. Calling it again for the same puzzle
// number does nothing, so a page refresh can't count a game twice.
export function recordResult(pool, number, won) {
  const s = getStats(pool);
  if (s.lastNumber === number) return s;

  const continues = s.lastNumber === number - 1;
  const streak = won ? (continues ? s.streak + 1 : 1) : 0;
  const next = {
    played: s.played + 1,
    won: s.won + (won ? 1 : 0),
    streak,
    best: Math.max(s.best, streak),
    lastNumber: number,
  };
  write(`stats:${pool}`, next);
  return next;
}

export function solvedPercent(s) {
  return s.played ? Math.round((100 * s.won) / s.played) : 0;
}
