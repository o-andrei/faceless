// crawl state + Wikidata + Spotify listeners -> public/pool.json and
// public/listeners.json
//
// Levels come from Spotify monthly listeners (rounded, scraped, see
// spotify-listeners.mjs). Artists with no Spotify id on Wikidata have no
// listener count and are left out. Genres are the crawl's votes: approximate.
//
// pool.json: { v: 2, pools: { genre: { level: ids } }, en: { same } }
// `en` is the subset from English-speaking countries (by Wikidata), which
// the daily puzzle favours. Ids are gap + base-36 encoded, see src/pool.js.
//
//   npm run build-pool
import { readFileSync, writeFileSync } from "node:fs";
import { encode } from "../src/pool.js";
import { fileURLToPath } from "node:url";
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const read = (p) => JSON.parse(readFileSync(root(p), "utf8"));

const S = read("scripts/.cache/crawl-state.json");
const W = read("scripts/.cache/wikidata.json");
const L = read("scripts/.cache/spotify.json");
const EN = new Set(["US", "GB", "CA", "AU", "IE", "NZ"]);
const levelOf = (n) => (n >= 10_000_000 ? "radio" : n >= 1_000_000 ? "deep cut" : n >= 100_000 ? "underground" : null);

const pools = {}, en = {}, listeners = {};
const add = (to, g, l, id) => ((to[g] ??= {})[l] ??= []).push(id);
for (const [id, a] of Object.entries(S.artists)) {
  const w = W[id];
  const n = w && L[w.sp];
  const level = n && levelOf(n);
  if (!level) continue;
  const [genre, votes] = Object.entries(a.v).sort((x, y) => y[1] - x[1])[0];
  const total = Object.values(a.v).reduce((s, v) => s + v, 0);
  if (votes / total < 0.5) continue; // genre unclear: leave it out
  add(pools, genre, level, Number(id));
  if (w.c.some((c) => EN.has(c))) add(en, genre, level, Number(id));
  listeners[id] = n;
}

const encodeAll = (p) =>
  Object.fromEntries(Object.entries(p).map(([g, ls]) => [g, Object.fromEntries(Object.entries(ls).map(([l, ids]) => [l, encode(ids)]))]));
for (const g of Object.keys(pools).sort())
  for (const l of ["radio", "deep cut", "underground"])
    console.log(g.padEnd(11), l.padEnd(12), String(pools[g][l]?.length ?? 0).padStart(5), " english", en[g]?.[l]?.length ?? 0);

const json = JSON.stringify({ v: 2, pools: encodeAll(pools), en: encodeAll(en) });
writeFileSync(root("public/pool.json"), json);
const date = new Date().toISOString().slice(0, 10);
writeFileSync(root("public/listeners.json"), JSON.stringify({ updated: date, source: "open.spotify.com artist pages", ids: listeners }));
console.log(`${Object.keys(listeners).length} artists, pool ${(json.length / 1024).toFixed(0)} KB`);
