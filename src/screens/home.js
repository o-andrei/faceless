import { h } from "../dom.js";

export const GENRES = ["pop", "hip hop", "r&b", "indie", "electronic", "rock"];

export const LEVELS = [
  { name: "radio", range: "1m+ fans" },
  { name: "deep cut", range: "100k–1m" },
  { name: "underground", range: "10k–100k" },
];

// Home: genre row on top, then level, then play. The drifting covers live
// outside this screen, in covers.js.
export function renderHome({ genre, level, onGenre, onLevel, onPlay, onUnlimited }) {
  const genres = GENRES.map((name) =>
    h(
      "button",
      {
        type: "button",
        role: "radio",
        "aria-checked": String(name === genre),
        class: name === genre ? "selected" : null,
        onclick: () => onGenre(name),
      },
      name,
    ),
  );

  const levels = LEVELS.map((item) =>
    h(
      "button",
      {
        type: "button",
        role: "radio",
        "aria-checked": String(item.name === level),
        class: item.name === level ? "selected" : null,
        onclick: () => onLevel(item.name),
      },
      item.name,
      h("small", {}, item.range),
    ),
  );

  return h(
    "section",
    { class: "home-screen" },
    h(
      "div",
      { class: "home-controls" },
      h("div", { class: "genre-chips", role: "radiogroup", "aria-label": "genre" }, genres),
      h("div", { class: "level-pills", role: "radiogroup", "aria-label": "level" }, levels),
      h(
        "div",
        { class: "home-actions" },
        h(
          "button",
          { type: "button", class: "primary-action", onclick: onPlay },
          "play today",
          h("span", { "aria-hidden": "true" }, "↗"),
        ),
        h(
          "button",
          { type: "button", class: "secondary-action", onclick: onUnlimited },
          "unlimited",
          h("span", { "aria-hidden": "true" }, "↗"),
        ),
      ),
    ),
  );
}
