import { h } from "../dom.js";
import { MAX_GUESSES, status } from "../guess.js";
import { solvedPercent } from "../stats.js";

const SHARE_MARK = { correct: "■", wrong: "□", skip: "–" };

export function renderResult({ game, level, number, mode, stats, onUnlimited }) {
  const won = status(game) === "won";
  const used = game.guesses.length;

  const shareBar = h(
    "div",
    { class: "share-bar", "aria-hidden": "true" },
    Array.from({ length: MAX_GUESSES }, (_, i) => h("i", { class: game.guesses[i]?.kind ?? null })),
  );

  const shareButton = h(
    "button",
    { type: "button", class: "primary-action", onclick: () => share() },
    h("span", { class: "share-label" }, "share"),
    h("span", { "aria-hidden": "true" }, "↗"),
  );

  async function share() {
    const title = mode === "daily" ? `faceless no. ${pad(number)}` : "faceless unlimited";
    const text = [
      `${title} · ${level}`,
      `${won ? used : "x"}/${MAX_GUESSES} ${game.guesses.map((g) => SHARE_MARK[g.kind]).join("")}`,
      location.origin + location.pathname,
    ].join("\n");
    const label = shareButton.querySelector(".share-label");
    try {
      await navigator.clipboard.writeText(text);
      label.textContent = "copied";
    } catch {
      label.textContent = "couldn't copy";
    }
    setTimeout(() => (label.textContent = "share"), 1400);
  }

  const countdown = h("span", { class: "micro countdown" });
  startCountdown(countdown);

  return h(
    "section",
    { class: "result-screen" },
    h("div", { class: "record", "aria-hidden": "true" }, h("span")),
    h(
      "div",
      { class: "result-copy" },
      h("span", { class: "micro" }, won ? `got it in ${used}` : "out of guesses"),
      h("h2", {}, game.artist.name),
      shareBar,
      h(
        "div",
        { class: "stats" },
        stat(stats.streak, "streak"),
        stat(`${solvedPercent(stats)}%`, "solved"),
        stat(level, "level"),
      ),
    ),
    h(
      "div",
      { class: "result-footer" },
      shareButton,
      h("button", { type: "button", class: "text-action", onclick: onUnlimited }, "play unlimited"),
      countdown,
    ),
  );
}

function stat(value, label) {
  return h("div", {}, h("strong", {}, value), h("span", {}, label));
}

function pad(n) {
  return String(n).padStart(3, "0");
}

// Time until the next local midnight, when the daily puzzle changes.
// (If daily.js switches days in UTC instead, change this to match.)
function startCountdown(el) {
  const tick = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.max(0, Math.floor((next - now) / 1000));
    const hh = String(Math.floor(s / 3600)).padStart(2, "0");
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    el.textContent = `next in ${hh}:${mm}:${ss}`;
  };
  tick();
  const id = setInterval(() => {
    // stop once the result screen has been replaced
    if (!el.isConnected) return clearInterval(id);
    tick();
  }, 1000);
}
