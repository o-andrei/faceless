import { h } from "../dom.js";

export const LEVELS = [
  { name: "radio", range: "10m+" },
  { name: "deep cut", range: "500k–10m" },
  { name: "underground", range: "under 500k" },
];

// Home: level picker on the right, drifting covers on the left (the covers
// live outside this screen, in covers.js).
export function renderHome({ level, onLevel, onPlay }) {
  const pills = LEVELS.map((item) =>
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
      h("div", { class: "level-pills", role: "radiogroup", "aria-label": "level" }, pills),
      h(
        "button",
        { type: "button", class: "primary-action", onclick: onPlay },
        "play today",
        h("span", { "aria-hidden": "true" }, "↗"),
      ),
    ),
  );
}
