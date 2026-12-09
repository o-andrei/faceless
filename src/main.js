import "./style.css";
import artists from "../data/artists.json";
import { mountCovers } from "./covers.js";
import { puzzleNumber, dailyArtist } from "./daily.js";
import { renderHome } from "./screens/home.js";

const board = document.querySelector("#board");
const screenEl = document.querySelector("#screen");

// All app state in one place. Screens get what they need as arguments and
// report back through callbacks, so they never touch each other directly.
const state = {
  level: "deep cut",
};

function show(name, node) {
  board.className = `game-board board-${name}`;
  screenEl.replaceChildren(node);
}

function goHome() {
  show(
    "home",
    renderHome({
      level: state.level,
      onLevel: (level) => {
        state.level = level;
        goHome();
      },
      onPlay: () => {
        const artist = dailyArtist(artists, state.level, new Date());
        // The guessing screen arrives in the next step.
        console.log("today's artist:", artist?.name);
      },
    }),
  );
}

const number = puzzleNumber(new Date());
document.querySelector("#issue").textContent = `no. ${String(number).padStart(3, "0")}`;
document.querySelector("#logo").addEventListener("click", goHome);

mountCovers(document.querySelector("#covers"));
goHome();
