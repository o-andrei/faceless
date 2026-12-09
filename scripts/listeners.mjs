// kworb.net "Top Artists by Monthly Listeners" (Spotify, top 2500)
// -> public/listeners.json  { updated, source, ids: { deezerId: listeners } }
// Names are matched to Deezer ids by exact name (ignoring case/accents/
// punctuation/"the"), taking the most-fanned Deezer artist with that name.
// Only artists in public/pool.json are kept.
//
//   npm run refresh-listeners     (about 12 minutes; rerun now and then,
//                                  listener counts change every day)
import { readFileSync, writeFileSync } from "node:fs";
import { decode } from "../src/pool.js";
import { fileURLToPath } from "node:url";
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const poolFile = process.argv[2] ?? root("public/pool.json");
const out = process.argv[3] ?? root("public/listeners.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/^the\s+/, "").replace(/[^\p{L}\p{N}]/gu, "");
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');

const html = await (await fetch("https://kworb.net/spotify/listeners.html")).text();
const rows = [...html.matchAll(/<tr>(.*?)<\/tr>/gs)].slice(1).map((m) => {
  const cells = [...m[1].matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((c) => unescape(c[1].replace(/<[^>]+>/g, "").trim()));
  return { name: cells[1], listeners: Number(cells[2]?.replace(/,/g, "")) };
}).filter((r) => r.name && r.listeners > 0);
console.log("kworb rows:", rows.length);

const inPool = new Set();
for (const levels of Object.values(JSON.parse(readFileSync(poolFile, "utf8")).pools))
  for (const text of Object.values(levels)) for (const id of decode(text)) inPool.add(id);

const ids = {};
let matched = 0, missing = [];
for (const [i, r] of rows.entries()) {
  let j;
  for (let t = 0; t < 4; t++) {
    await sleep(130);
    try { j = await (await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(r.name)}&limit=10`)).json(); } catch {}
    if (j && !j.error) break;
    await sleep(3000);
  }
  const same = (j?.data ?? []).filter((a) => fold(a.name) === fold(r.name) && a.nb_fan >= 50000);
  const best = same.sort((a, b) => b.nb_fan - a.nb_fan)[0];
  if (best && inPool.has(best.id)) { ids[best.id] = r.listeners; matched++; }
  else if (!best) missing.push(r.name);
  if (i % 250 === 0) console.log(i, "checked,", matched, "in pool");
}
const date = new Date().toISOString().slice(0, 10);
writeFileSync(out, JSON.stringify({ updated: date, source: "kworb.net/spotify/listeners.html", ids }));
console.log(`done: ${matched} pool artists have monthly listeners; ${missing.length} kworb names not found on Deezer, e.g.`, missing.slice(0, 8));
