import { h } from "./dom.js";

// Abstract "album covers": plain grey CSS shapes, never real artwork,
// plus a pair of headphones and a music note drawn the same way.
// They are created once and kept for the whole session. Each screen only
// changes a class on the board, and CSS moves the same tiles to new spots,
// so they glide between layouts instead of jumping.
const TILES = [
  { kind: "disc", inner: 1 },
  { kind: "lines", inner: 4 },
  { kind: "slot", inner: 1 },
  { kind: "diamond", inner: 1 },
  { kind: "plain", inner: 0 },
  { kind: "headphones", inner: 3 }, // headband + two ear cups
  { kind: "note", inner: 3 }, // head + stem + flag
];

export function mountCovers(container) {
  TILES.forEach((tile, i) => {
    const inner = Array.from({ length: tile.inner }, () => h("i"));
    container.append(h("span", { class: `tile tile-${tile.kind} c${i + 1}` }, inner));
  });
  container.append(h("span", { class: "covers-fade" }));
}

// A single small tile, used for decoration inside screens (the level tag).
export function tile(kind) {
  return h("span", { class: `tile tile-${kind}`, "aria-hidden": "true" }, h("i"));
}
