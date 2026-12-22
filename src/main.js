import "./style.css";
import { h } from "./dom.js";
import { mountCovers, tile } from "./covers.js";
import { puzzleNumber, dailyArtist, englishDay } from "./daily.js";
import { newGame, guess, skip, status } from "./guess.js";
import { loadDay, saveDay, getStats, recordResult } from "./stats.js";
import { loadPool } from "./pool.js";
import { loadPuzzle } from "./puzzle.js";
import { stopSnippet } from "./snippet.js";
import { renderHome } from "./screens/home.js";
import { renderGame } from "./screens/game.js";
import { renderResult } from "./screens/result.js";

const board = document.querySelector("#board");
const screenEl = document.querySelector("#screen");

// All app state in one place. Screens get what they need as arguments and
// report back through callbacks, so they never touch each other directly.
const state = {
  genre: "indie",
  level: "deep cut",
  mode: "daily", // or "unlimited"
  number: puzzleNumber(new Date()),
  game: null,
  round: 0, // unlimited games played since opening the app
};

// The ids of the chosen genre + level, split into English-speaking and
// everyone else, and a name for that pool.
const lists = async () => {
  const { all, en } = await loadPool();
  const english = en[state.genre]?.[state.level] ?? [];
  const isEn = new Set(english);
  const other = (all[state.genre]?.[state.level] ?? []).filter((id) => !isEn.has(id));
  return { en: english, other };
};
const poolKey = () => `${state.genre}|${state.level}`;

function show(name, node) {
  stopSnippet();
  board.className = `game-board board-${name}`;
  screenEl.replaceChildren(node);
  showMode(name !== "home");
}

// The line in the header says which mode you're in: "daily" with today's
// number, or "unlimited" with the round. Quiet text, not a badge.
const modeEl = document.querySelector("#mode");
const issueEl = document.querySelector("#issue");
function showMode(visible) {
  modeEl.hidden = !visible;
  issueEl.hidden = visible; // the banner already carries the number
  if (!visible) return;
  const daily = state.mode === "daily";
  modeEl.replaceChildren(
    h("strong", {}, daily ? "daily" : "unlimited"),
    h("span", {}, daily ? `no. ${String(state.number).padStart(3, "0")}` : `round ${state.round}`),
  );
}

function goHome() {
  show(
    "home",
    renderHome({
      genre: state.genre,
      level: state.level,
      onGenre: (genre) => {
        state.genre = genre;
        goHome();
      },
      onLevel: (level) => {
        state.level = level;
        goHome();
      },
      onPlay: playToday,
      onUnlimited: playUnlimited,
    }),
  );
}

// Everything about a puzzle comes from the network, so starting one shows a
// spinning cover tile first, and a retry button if Deezer can't be reached.
// `token` makes sure a slow, stale load can't replace a newer screen.
let token = 0;
async function start(pickId, guesses = () => []) {
  const mine = ++token;
  show("game", h("section", { class: "loading", "aria-busy": "true" }, tile("disc")));
  try {
    const id = await pickId();
    const artist = await loadPuzzle(id);
    if (mine !== token) return;
    state.game = newGame(artist, guesses());
    next();
  } catch (err) {
    if (mine !== token) return;
    console.error(err);
    show(
      "game",
      h(
        "section",
        { class: "loading" },
        h("button", { type: "button", class: "text-action", onclick: () => start(pickId, guesses) }, "retry"),
      ),
    );
  }
}

function playToday() {
  state.mode = "daily";
  state.number = puzzleNumber(new Date());
  const number = state.number;
  const key = poolKey();
  start(
    async () => dailyArtist(await lists(), key, new Date()),
    // resume (or re-show) today's puzzle if it was already started
    () => loadDay(number, key) ?? [],
  );
}

function playUnlimited() {
  state.mode = "unlimited";
  state.round++;
  const current = state.game?.artist.id;
  start(async () => {
    const { en, other } = await lists();
    const pick = englishDay(Math.floor(Math.random() * 1e6), poolKey()) ? en : other;
    const ids = pick.length ? pick : en.length ? en : other;
    let id;
    do id = ids[Math.floor(Math.random() * ids.length)];
    while (id === current && ids.length > 1);
    return id;
  });
}

// After every change: save, then show the game or the result.
function next() {
  const { game, mode, number, genre, level } = state;
  if (mode === "daily") saveDay(number, poolKey(), game.guesses);

  if (status(game) === "playing") {
    show(
      "game",
      renderGame({
        game,
        genre,
        level,
        onGuess: (text, id) => {
          state.game = guess(state.game, text, id);
          next();
        },
        onSkip: () => {
          state.game = skip(state.game);
          next();
        },
      }),
    );
    return;
  }

  const stats =
    mode === "daily"
      ? recordResult(poolKey(), number, status(game) === "won")
      : getStats(poolKey());
  show(
    "result",
    renderResult({ game, genre, level, number, mode, stats, onUnlimited: playUnlimited }),
  );
}

issueEl.textContent = `no. ${String(state.number).padStart(3, "0")}`;
document.querySelector("#logo").addEventListener("click", () => {
  token++; // cancel a puzzle that is still loading
  goHome();
});

mountCovers(document.querySelector("#covers"));
loadPool().catch(() => {}); // start downloading the pool while on the home screen
goHome();
