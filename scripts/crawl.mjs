// Collects ~100k "relatively known" artists from Deezer, seeded from the
// US / UK / JP / KR iTunes charts, spreading through "related artists".
// Stores only ids, fans and a genre vote per artist. Resumable: run it again
// and it continues from scripts/.cache/crawl-state.json (not committed).
//
//   npm run crawl          (takes about an hour; Deezer allows ~10 requests/s)
//   npm run build-pool     (then turn the crawl into public/pool.json)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

mkdirSync(root("scripts/.cache"), { recursive: true });
const STATE = process.argv[2] ?? root("scripts/.cache/crawl-state.json");
const TARGET = 100000;
const MIN_FANS = 10000;
const RATE = 9;          // requests per second (Deezer allows 50 per 5 s)
const PARALLEL = 6;

const GENRES = { pop: [14], "hip hop": [18], "r&b": [15], rock: [21], indie: [20], electronic: [7, 17] };
const COUNTRIES = ["us", "gb", "jp", "kr"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// ---- rate limiter: at most RATE request starts per second
let nextSlot = Date.now();
async function slot() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + 1000 / RATE;
  if (at > now) await sleep(at - now);
}
let calls = 0;
async function dz(path) {
  for (let i = 0; i < 6; i++) {
    await slot();
    calls++;
    try {
      const j = await (await fetch("https://api.deezer.com" + path)).json();
      if (!j.error) return j;
      if (j.error.code === 4) { await sleep(5000); continue; } // quota: back off
      return null;
    } catch { await sleep(2000); }
  }
  return null;
}

// ---- state
let S = existsSync(STATE)
  ? JSON.parse(readFileSync(STATE, "utf8"))
  : { artists: {}, expanded: {}, seeded: false };
// artists[id] = { f: fans, v: { genre: votes } }
const genreOf = (a) => Object.entries(a.v).sort((x, y) => y[1] - x[1])[0][0];
function vote(id, fans, genre, w = 1) {
  const a = (S.artists[id] ??= { f: fans, v: {} });
  a.f = fans;
  a.v[genre] = (a.v[genre] ?? 0) + w;
}
const save = () => writeFileSync(STATE, JSON.stringify(S));

// ---- seeds
if (!S.seeded) {
  const names = new Map(); // name -> genre
  for (const c of COUNTRIES)
    for (const [genre, ids] of Object.entries(GENRES))
      for (const gid of ids)
        for (const kind of ["topsongs", "topalbums"]) {
          try {
            const j = await (await fetch(`https://itunes.apple.com/${c}/rss/${kind}/limit=100/genre=${gid}/json`)).json();
            for (const e of j.feed.entry ?? []) {
              const n = e["im:artist"].label.split(/,| & | feat\.? | x | and /i)[0].trim();
              if (n && !names.has(n)) names.set(n, genre);
            }
          } catch {}
        }
  console.log("seed names:", names.size);
  const list = [...names];
  for (let i = 0; i < list.length; i += PARALLEL) {
    await Promise.all(list.slice(i, i + PARALLEL).map(async ([name, genre]) => {
      const r = await dz(`/search/artist?q=${encodeURIComponent(name)}&limit=3`);
      const a = (r?.data ?? []).find((d) => fold(d.name) === fold(name));
      if (a) vote(a.id, a.nb_fan, genre, 5); // seeds vote strongly
    }));
  }
  S.seeded = true;
  save();
  console.log("seed artists:", Object.keys(S.artists).length);
}

// ---- crawl: always expand the most-fanned artist not yet expanded
const t0 = Date.now();
let lastSave = Date.now();
const kept = () => Object.values(S.artists).filter((a) => a.f >= MIN_FANS).length;
while (true) {
  const n = kept();
  if (n >= TARGET) break;
  const batch = Object.entries(S.artists)
    .filter(([id, a]) => !S.expanded[id] && a.f >= MIN_FANS)
    .sort((x, y) => y[1].f - x[1].f)
    .slice(0, PARALLEL * 4);
  if (!batch.length) { console.log("graph exhausted"); break; }
  for (let i = 0; i < batch.length; i += PARALLEL) {
    await Promise.all(batch.slice(i, i + PARALLEL).map(async ([id, a]) => {
      S.expanded[id] = 1;
      const g = genreOf(a);
      const r = await dz(`/artist/${id}/related?limit=100`);
      for (const b of r?.data ?? []) vote(b.id, b.nb_fan, g);
    }));
  }
  if (Date.now() - lastSave > 30000) {
    save(); lastSave = Date.now();
    const mins = (Date.now() - t0) / 60000;
    console.log(`${new Date().toISOString().slice(11, 19)}  kept ${kept()} / ${TARGET}  seen ${Object.keys(S.artists).length}  expanded ${Object.keys(S.expanded).length}  calls ${calls}  (${(calls / mins / 60).toFixed(1)}/s)`);
  }
}
save();
console.log("done: kept", kept(), "calls", calls);
