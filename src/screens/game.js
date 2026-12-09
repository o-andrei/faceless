import { h } from "../dom.js";
import { tile } from "../covers.js";
import { TOTAL_HINTS, hintsUsed, visibleHints, letterSlots, photoBlur } from "../guess.js";
import { autocorrect, fold, nameMatches } from "../autocorrect.js";
import { searchArtists } from "../deezer.js";
import { toggleSnippet } from "../snippet.js";

// Hint bar colour per hint number (1 to 6): white while it's easy, warming to
// orange, red on the last hint, which is also your last guess.
const HINT_COLORS = ["#F2F2F2", "#F2F2F2", "#F5C58E", "#F39A4C", "#EC6A34", "#E5484D"];

// The guessing screen. It is rebuilt from `game` after every guess, so it
// never has to patch itself: the game object is the only source of truth.
export function renderGame({ game, genre, level, onGuess, onSkip }) {
  const hints = visibleHints(game);
  const slots = letterSlots(game);
  const tried = new Set(game.guesses.map((g) => g.text.toLowerCase()));
  const triedIds = new Set(game.guesses.map((g) => g.id).filter((id) => id != null));

  // One segment per hint; every filled segment takes the current stage's
  // colour, so the whole bar shifts white -> orange -> red.
  const used = hintsUsed(game);
  const hintBar = h(
    "div",
    { class: "hint-bar", "aria-label": `hint ${used} of ${TOTAL_HINTS}` },
    h(
      "div",
      { class: "progress" },
      Array.from({ length: TOTAL_HINTS }, (_, i) => h("i", { class: i < used ? "filled" : null })),
    ),
    h("span", { class: "hint-count" }, `${used}/${TOTAL_HINTS}`),
  );
  hintBar.style.setProperty("--hint", HINT_COLORS[used - 1]);

  const hintList = h(
    "div",
    { class: "hint-list" },
    hints.map((hint, i) =>
      h(
        "div",
        { class: `hint hint-${hint.key}${i === hints.length - 1 ? " is-new" : ""}` },
        h("span", {}, hint.label),
        hint.songs ? songList(hint.songs) : h("strong", {}, hint.value),
      ),
    ),
  );

  // Slots are grouped per word, so a long name wraps between words, never
  // in the middle of one.
  const letters = slots && h("div", { class: "letters", "aria-label": "letters" }, words(slots));

  // wrong guesses and skips, crossed out
  const triedList = h(
    "ul",
    { class: "tried", "aria-label": "previous guesses" },
    game.guesses.map((g) => h("li", { class: g.kind }, g.kind === "skip" ? "skip" : g.text)),
  );

  const input = h("input", {
    id: "guess",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: "type the artist",
    role: "combobox",
    "aria-label": "artist name",
    "aria-autocomplete": "list",
    "aria-controls": "suggestions",
    "aria-expanded": "false",
  });
  const list = h("ul", { id: "suggestions", class: "suggestions", role: "listbox", hidden: true });

  const form = h(
    "form",
    {
      class: "guess-form",
      onsubmit: async (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text || busy) return;
        // A picked suggestion is used as is; anything typed is autocorrected
        // to the closest real artist ("radioheda" -> Radiohead). If nothing
        // is close, the typed text is judged by name.
        busy = true;
        let artist = ac.picked(text);
        if (!artist) artist = await autocorrect(text).catch(() => null);
        busy = false;
        if (!input.isConnected) return; // the screen changed meanwhile
        const name = artist?.name ?? text;
        if (tried.has(name.toLowerCase()) || (artist && triedIds.has(artist.id))) {
          input.value = name;
          return input.select();
        }
        onGuess(name, artist?.id ?? null);
      },
    },
    triedList,
    h(
      "div",
      { class: "input-row" },
      h("div", { class: "ac" }, input, list),
      h("button", { class: "guess-button", type: "submit" }, "guess"),
    ),
    h("button", { class: "text-action skip", type: "button", onclick: onSkip }, "skip"),
  );

  let busy = false;
  const ac = setupAutocomplete(input, list, triedIds);
  queueMicrotask(() => input.focus());

  return h(
    "section",
    { class: "play-screen" },
    h(
      "div",
      { class: "play-top" },
      hintBar,
      h("span", { class: "level-badge" }, `${genre} · ${level}`, tile("diamond")),
    ),
    h("div", { class: "play-body" }, h("div", { class: "hint-stage" }, hintList, letters), photo(game)),
    form,
  );
}

function words(slots) {
  const groups = [[]];
  for (const s of slots) {
    if (/\s/.test(s.char)) groups.push([]);
    else groups.at(-1).push(s);
  }
  return groups
    .filter((g) => g.length)
    .map((g) =>
      h(
        "span",
        { class: "word" },
        g.map((s) =>
          /[\p{L}\p{N}]/u.test(s.char)
            ? h("span", { class: s.shown ? "slot shown" : "slot" }, s.shown ? s.char : "")
            : h("span", { class: "mark" }, s.char),
        ),
      ),
    );
}

// The artist's photo, blurred; sharper with every miss.
// alt is empty on purpose: a description would give the answer away.
// Artists without a free photo get a grey cover tile instead.
function photo(game) {
  const image = game.artist.picture;
  const frame = h("div", { class: "photo", "aria-hidden": "true" });
  if (!image) {
    frame.append(tile("disc"));
    return frame;
  }
  const img = h("img", { src: image, alt: "", referrerpolicy: "no-referrer", draggable: "false" });
  img.style.setProperty("--blur", `${photoBlur(game)}px`);
  img.addEventListener("error", () => img.replaceWith(tile("disc")));
  frame.append(img);
  return frame;
}

// The 3 top songs: cover, title and a button that plays a 10 s snippet.
function songList(songs) {
  if (!songs.length) return h("strong", {}, "—");
  return h(
    "ol",
    { class: "songs" },
    songs.map((song) =>
      h(
        "li",
        { class: "song" },
        song.cover
          ? h("img", { class: "song-cover", src: song.cover, alt: "", draggable: "false" })
          : h("span", { class: "song-cover" }),
        h("span", { class: "song-title" }, song.title),
        song.preview &&
          h("button", {
            type: "button",
            class: "play",
            "aria-label": "play snippet",
            onclick: (e) => toggleSnippet(song.preview, e.currentTarget),
          }),
      ),
    ),
  );
}

// Live suggestions from Deezer's whole catalogue (millions of artists).
// Every suggestion carries a Deezer id, and the guess is judged by that id.
//
// Debounce: wait until typing pauses for 180 ms before asking Deezer, so
// typing "radiohead" makes one request instead of nine. Responses can come
// back out of order, so each one is checked against the latest query.
function setupAutocomplete(input, list, triedIds) {
  let items = [];
  let active = -1;
  let timer = null;
  let latest = "";
  let chosen = null; // the suggestion the player picked, if any

  const close = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  };

  const highlight = (i) => {
    active = i;
    [...list.children].forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
    if (i >= 0) input.setAttribute("aria-activedescendant", `sugg-${i}`);
  };

  const pick = (item) => {
    chosen = item;
    input.value = item.name;
    close();
    input.focus();
  };

  const showItems = () => {
    if (!items.length) return close();
    list.replaceChildren(
      ...items.map((item, i) =>
        h(
          "li",
          {
            id: `sugg-${i}`,
            role: "option",
            "aria-selected": "false",
            // mousedown + preventDefault keeps focus in the input
            onmousedown: (e) => {
              e.preventDefault();
              pick(item);
            },
          },
          item.name,
        ),
      ),
    );
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    highlight(-1);
  };

  input.addEventListener("input", () => {
    clearTimeout(timer);
    const q = input.value.trim();
    latest = q;
    if (!q) return close();
    timer = setTimeout(async () => {
      let found;
      try {
        found = await searchArtists(q, 8);
      } catch {
        return; // offline or Deezer down: keep whatever is shown
      }
      if (q !== latest) return; // a newer query is on its way
      // only artists whose name matches: song titles must not leak artists
      items = found.filter((a) => !triedIds.has(a.id) && nameMatches(q, a.name)).slice(0, 5);
      showItems();
    }, 180);
  });

  input.addEventListener("keydown", (e) => {
    if (list.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      highlight((active + step + items.length) % items.length);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(items[active]);
    } else if (e.key === "Escape") {
      close();
    }
  });

  input.addEventListener("blur", close);

  // The picked suggestion, if the input still says its name.
  return { picked: (text) => (chosen && fold(chosen.name) === fold(text) ? chosen : null) };
}
