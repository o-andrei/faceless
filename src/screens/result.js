import { h } from "../dom.js";
import { MAX_GUESSES, status } from "../guess.js";
import { solvedPercent } from "../stats.js";
import { secondsToNextDay } from "../clock.js";

const SHARE_MARK = { correct: "■", wrong: "□", skip: "–" };

export function renderResult({ game, genre, level, number, mode, stats, onUnlimited }) {
  const won = status(game) === "won";
  const used = game.guesses.length;

  const shareBar = h(
    "div",
    { class: "share-bar", "aria-hidden": "true" },
    Array.from({ length: MAX_GUESSES }, (_, i) => h("i", { class: game.guesses[i]?.kind ?? null })),
  );

  const daily = mode === "daily";

  // In unlimited the main action is "next"; in daily it's sharing.
  const shareButton = h(
    "button",
    { type: "button", class: daily ? "primary-action" : "secondary-action", onclick: () => share() },
    h("span", { class: "share-label" }, "share"),
    h("span", { "aria-hidden": "true" }, "↗"),
  );

  async function share() {
    const title = mode === "daily" ? `faceless no. ${pad(number)}` : "faceless unlimited";
    const text = [
      `${title} · ${genre} · ${level}`,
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

  const nextButton = h(
    "button",
    { type: "button", class: daily ? "secondary-action" : "primary-action", onclick: onUnlimited },
    daily ? "play unlimited" : "next",
    h("span", { "aria-hidden": "true" }, "↗"),
  );

  // the countdown only matters for the daily puzzle
  const countdown = daily && h("span", { class: "micro countdown" });
  if (countdown) startCountdown(countdown);

  return h(
    "section",
    { class: "result-screen" },
    record(game.artist),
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
        stat(genre, level),
      ),
      links(game.artist),
    ),
    h(
      "div",
      { class: "result-footer" },
      daily ? shareButton : nextButton,
      daily ? nextButton : shareButton,
      countdown,
    ),
  );
}

// The record's centre label is the artist's photo, finally in focus.
function record(artist) {
  const label = artist.picture
    ? h("img", { class: "record-photo", src: artist.picture, alt: artist.name })
    : null;
  return h("div", { class: "record", "aria-hidden": label ? null : "true" }, label, h("span"));
}

function links(artist) {
  const ext = (href, text) =>
    h("a", { class: "text-action", href, target: "_blank", rel: "noopener noreferrer" }, text, " ↗");
  return h(
    "div",
    { class: "links" },
    ext(artist.spotifyUrl, "spotify"),
    artist.link && ext(artist.link, "deezer"),
  );
}

function stat(value, label) {
  return h("div", {}, h("strong", {}, value), h("span", {}, label));
}

function pad(n) {
  return String(n).padStart(3, "0");
}

// Time until midnight in New York, when every daily puzzle changes.
function startCountdown(el) {
  const tick = () => {
    const s = Math.max(0, secondsToNextDay());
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
