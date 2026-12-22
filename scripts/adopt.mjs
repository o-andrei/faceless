// Adds the Wikidata artists the crawl never reached to the crawl state.
// Each one gets the genre its Deezer "related artists" already have: every
// related artist we know votes once for its own genre. No known neighbours,
// no genre: it is left out.
//
//   npm run adopt       (after npm run wikidata; about 45 min, resumable)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const STATE = root("scripts/.cache/crawl-state.json");
const S = JSON.parse(readFileSync(STATE, "utf8"));
const W = JSON.parse(readFileSync(root("scripts/.cache/wikidata.json"), "utf8"));
const RATE = 9;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const genreOf = (a) => Object.entries(a.v).sort((x, y) => y[1] - x[1])[0][0];
S.adopted ??= {}; // ids already tried, found or not

async function related(id) {
  for (let i = 0; i < 4; i++) {
    try {
      const j = await (await fetch(`https://api.deezer.com/artist/${id}/related?limit=50`)).json();
      if (!j.error) return j.data ?? [];
      if (j.error.code === 4) { await sleep(5000); continue; }
      return [];
    } catch { await sleep(2000); }
  }
  return null;
}

const todo = Object.keys(W).filter((id) => !S.artists[id] && !S.adopted[id]);
console.log(`${todo.length} to adopt`);
let added = 0, last = Date.now();
for (let i = 0; i < todo.length; i += RATE) {
  const t = Date.now();
  await Promise.all(todo.slice(i, i + RATE).map(async (id) => {
    const r = await related(id);
    if (r === null) return; // network trouble: retry on the next run
    S.adopted[id] = 1;
    const v = {};
    for (const b of r) if (S.artists[b.id]) v[genreOf(S.artists[b.id])] = (v[genreOf(S.artists[b.id])] ?? 0) + 1;
    if (Object.keys(v).length) { S.artists[id] = { f: 0, v }; added++; }
  }));
  if (Date.now() - last > 30_000) {
    writeFileSync(STATE, JSON.stringify(S));
    last = Date.now();
    console.log(`${i + RATE} / ${todo.length}  added ${added}`);
  }
  await sleep(Math.max(0, 1000 - (Date.now() - t)));
}
writeFileSync(STATE, JSON.stringify(S));
console.log("done: added", added);
