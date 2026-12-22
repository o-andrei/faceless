// Wikidata -> scripts/.cache/wikidata.json  { deezerId: { sp, c } }
// sp: Spotify artist id, c: country codes (citizenship, country of origin,
// or where a band formed). One SPARQL query, no key. Wikidata is CC0.
//
//   npm run wikidata
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const out = process.argv[2] ?? root("scripts/.cache/wikidata.json");
const query = `
SELECT ?dz ?sp (GROUP_CONCAT(DISTINCT ?cc; separator=",") AS ?c) WHERE {
  ?item wdt:P2722 ?dz ; wdt:P1902 ?sp .
  OPTIONAL {
    { ?item wdt:P27 ?country } UNION { ?item wdt:P495 ?country }
    UNION { ?item wdt:P740/wdt:P17 ?country }
    ?country wdt:P297 ?cc .
  }
} GROUP BY ?dz ?sp`;

const res = await fetch("https://query.wikidata.org/sparql?query=" + encodeURIComponent(query), {
  headers: { Accept: "application/sparql-results+json", "User-Agent": "faceless-pool-builder/0.1" },
});
if (!res.ok) throw new Error(`wikidata: ${res.status}`);
const rows = (await res.json()).results.bindings;

const map = {};
for (const r of rows) {
  const id = r.dz.value;
  if (!/^\d+$/.test(id) || map[id]) continue; // one Spotify id per Deezer id
  map[id] = { sp: r.sp.value, c: r.c?.value ? r.c.value.split(",") : [] };
}
mkdirSync(root("scripts/.cache"), { recursive: true });
writeFileSync(out, JSON.stringify(map));
console.log(`${Object.keys(map).length} deezer ids with a spotify id`);
