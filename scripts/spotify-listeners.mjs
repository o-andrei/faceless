// Monthly listeners for every artist with a Spotify id (from npm run wikidata),
// read from the public artist page: <meta og:description "Artist · 1.2M
// monthly listeners">. The number is rounded to 3 digits by Spotify.
// -> scripts/.cache/spotify.json  { spotifyId: listeners }   (resumable)
//
// Spotify's terms don't allow scraping; this reads slowly (~5 pages/s) and
// may stop working if they change the page.
//
//   npm run spotify-listeners      (about 2 hours for ~39k artists)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const W = JSON.parse(readFileSync(root("scripts/.cache/wikidata.json"), "utf8"));
const OUT = root("scripts/.cache/spotify.json");
const done = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const RATE = 5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UNIT = { K: 1e3, M: 1e6, B: 1e9 };

// "46.8M" -> 46800000, "160" -> 160
const parse = (s) => Math.round(parseFloat(s.replace(/,/g, "")) * (UNIT[s.at(-1)] ?? 1));

async function listeners(sp) {
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(`https://open.spotify.com/artist/${sp}`, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (res.status === 404) return 0;
      if (res.status === 429) { await sleep(60_000); continue; }
      const m = (await res.text()).match(/([\d.,]+[KMB]?) monthly listeners/);
      return m ? parse(m[1]) : 0; // no line on the page: no listeners shown
    } catch { await sleep(5000); }
  }
  return null; // give up for now; a rerun tries again
}

const todo = [...new Set(Object.values(W).map((w) => w.sp))].filter((sp) => !(sp in done));
console.log(`${Object.keys(done).length} done, ${todo.length} to go`);
let last = Date.now();
for (let i = 0; i < todo.length; i += RATE) {
  const t = Date.now();
  await Promise.all(todo.slice(i, i + RATE).map(async (sp) => {
    const n = await listeners(sp);
    if (n !== null) done[sp] = n;
  }));
  if (Date.now() - last > 30_000) {
    writeFileSync(OUT, JSON.stringify(done));
    last = Date.now();
    console.log(`${new Date().toISOString().slice(11, 19)}  ${i + RATE} / ${todo.length}`);
  }
  await sleep(Math.max(0, 1000 - (Date.now() - t)));
}
writeFileSync(OUT, JSON.stringify(done));
console.log("done:", Object.keys(done).length);
