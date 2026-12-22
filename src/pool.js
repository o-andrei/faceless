// The answer pool: Deezer artist ids only, grouped by genre and level.
// It lives in public/pool.json, a separate file the browser downloads when
// the app starts, so the JavaScript bundle itself stays small.
//
// File format, to keep the ids compact:
//   { "v": 2, "pools": { "<genre>": { "<level>": "a1,3,k,..." } }, "en": { same } }
// `en` holds the English-speaking subset of each pool (by Wikidata country).
// Each list is sorted ascending and stores the GAP to the previous id in
// base 36 (the first entry is the id itself). Sorted ids are close together,
// so the gaps are short: "1a" instead of "13265748".

let loaded = null;

export function loadPool() {
  loaded ??= fetch(`${import.meta.env.BASE_URL}pool.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`pool.json: ${r.status}`);
      return r.json();
    })
    .then((j) => ({ all: decodeAll(j.pools), en: decodeAll(j.en ?? {}) }));
  return loaded;
}

function decodeAll(encoded) {
  const pools = {};
  for (const [genre, levels] of Object.entries(encoded)) {
    pools[genre] = {};
    for (const [level, text] of Object.entries(levels)) pools[genre][level] = decode(text);
  }
  return pools;
}

export function decode(text) {
  const ids = [];
  let prev = 0;
  for (const part of text ? text.split(",") : []) {
    prev += parseInt(part, 36);
    ids.push(prev);
  }
  return ids;
}

export function encode(ids) {
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  return sorted.map((id, i) => (id - (i ? sorted[i - 1] : 0)).toString(36)).join(",");
}
