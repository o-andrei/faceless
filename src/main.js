import "./style.css";
import artists from "../data/artists.json";
import names from "../data/names.json";
import { mountCovers } from "./covers.js";
import { puzzleNumber, dailyArtist } from "./daily.js";
import { newGame, guess, skip, status } from "./guess.js";
import { loadDay, saveDay, getStats, recordResult } from "./stats.js";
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
};

// The artists of the chosen genre + level, and a name for that pool.
const pool = () => artists.filter((a) => a.genre === state.genre && a.level === state.level);
const poolKey = () => `${state.genre}|${state.level}`;

function show(name, node) {
  board.className = `game-board board-${name}`;
  screenEl.replaceChildren(node);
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

function playToday() {
  state.mode = "daily";
  state.number = puzzleNumber(new Date());
  const artist = dailyArtist(pool(), poolKey(), new Date());
  // resume (or re-show) today's puzzle if it was already started
  state.game = newGame(artist, loadDay(state.number, poolKey()) ?? []);
  next();
}

function playUnlimited() {
  state.mode = "unlimited";
  const options = pool().filter((a) => a.id !== state.game?.artist.id);
  state.game = newGame(options[Math.floor(Math.random() * options.length)]);
  next();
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
        names,
        onGuess: (text) => {
          state.game = guess(state.game, text);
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

document.querySelector("#issue").textContent = `no. ${String(state.number).padStart(3, "0")}`;
document.querySelector("#logo").addEventListener("click", goHome);

mountCovers(document.querySelector("#covers"));
goHome();
