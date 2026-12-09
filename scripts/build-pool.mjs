// scripts/.cache/crawl-state.json -> public/pool.json
// (ids only, gap + base-36 encoded, see src/pool.js)
//
//   npm run build-pool
import { readFileSync, writeFileSync } from "node:fs";
import { encode } from "../src/pool.js";
import { fileURLToPath } from "node:url";
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const stateFile = process.argv[2] ?? root("scripts/.cache/crawl-state.json");
const out = process.argv[3] ?? root("public/pool.json");
const S = JSON.parse(readFileSync(stateFile, "utf8"));
const MIN_FANS = 10000;
// Deezer fans, not Spotify listeners: Deezer is ~10x smaller in the US/UK.
const levelOf = (f) => (f >= 1_000_000 ? "radio" : f >= 100_000 ? "deep cut" : "underground");

const pools = {};
for (const [id, a] of Object.entries(S.artists)) {
  if (a.f < MIN_FANS) continue;
  const [genre, votes] = Object.entries(a.v).sort((x, y) => y[1] - x[1])[0];
  const total = Object.values(a.v).reduce((s, v) => s + v, 0);
  if (votes / total < 0.5) continue; // genre unclear: leave it out
  ((pools[genre] ??= {})[levelOf(a.f)] ??= []).push(Number(id));
}
const encoded = {};
let n = 0;
for (const [g, levels] of Object.entries(pools)) {
  encoded[g] = {};
  for (const [l, ids] of Object.entries(levels)) {
    encoded[g][l] = encode(ids);
    n += ids.length;
    console.log(g.padEnd(11), l.padEnd(12), ids.length);
  }
}
const json = JSON.stringify({ v: 1, pools: encoded });
writeFileSync(out, json);
console.log(`${n} artists, ${(json.length / 1024).toFixed(0)} KB`);
