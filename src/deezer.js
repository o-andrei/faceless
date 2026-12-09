// Live data from Deezer's public API: no key needed.
//
// Deezer's normal JSON responses lack the CORS header browsers require, so a
// page can't fetch() them. Deezer also supports JSONP: we add a <script> tag
// whose URL names a callback function, and the response is JavaScript that
// calls it with the data. That only works for GET requests, which is all we need.

const API = "https://api.deezer.com";
const TIMEOUT_MS = 8000;
const cache = new Map(); // path -> Promise, so repeated lookups are free
let counter = 0;

function jsonp(path) {
  return new Promise((resolve, reject) => {
    const name = `__dz${Date.now().toString(36)}${counter++}`;
    const script = document.createElement("script");
    const done = () => {
      clearTimeout(timer);
      delete window[name];
      script.remove();
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error(`Deezer timed out: ${path}`));
    }, TIMEOUT_MS);
    window[name] = (data) => {
      done();
      if (data?.error) reject(new Error(data.error.message ?? "Deezer error"));
      else resolve(data);
    };
    const sep = path.includes("?") ? "&" : "?";
    script.src = `${API}${path}${sep}output=jsonp&callback=${name}`;
    script.onerror = () => {
      done();
      reject(new Error(`Deezer unreachable: ${path}`));
    };
    document.head.append(script);
  });
}

function get(path) {
  if (!cache.has(path)) {
    const p = jsonp(path);
    cache.set(path, p);
    p.catch(() => cache.delete(path)); // let a failed lookup be retried
  }
  return cache.get(path);
}

const fold = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// "Song (feat. X)" / "Song - Remastered 2011" -> "Song"
const baseTitle = (t) =>
  t.replace(/\s*[([].*?[)\]]/g, "").replace(/\s+-\s+.*$/, "").trim();

export async function getArtist(id) {
  const a = await get(`/artist/${id}`);
  return {
    id: a.id,
    name: a.name,
    fans: a.nb_fan,
    picture: a.picture_xl || a.picture_big,
    link: a.link,
  };
}

// The 3 most popular songs, with cover and a 30 s preview each. Skips songs
// whose title contains the artist's name (that would give the answer away),
// holiday songs (December spikes) and near-duplicates ("Movement 1" / "2").
export async function getTopSongs(id, artistName) {
  const res = await get(`/artist/${id}/top?limit=20`);
  const songs = [];
  for (const t of res.data ?? []) {
    const title = baseTitle(t.title_short || t.title);
    if (!title || fold(title).includes(fold(artistName))) continue;
    if (/christmas|xmas|grinch|santa|holiday|jingle|sleigh/i.test(title)) continue;
    const key = fold(title).replace(/\d+/g, "");
    if (songs.some((s) => fold(s.title).replace(/\d+/g, "") === key)) continue;
    songs.push({ title, cover: t.album?.cover_medium, preview: t.preview || null });
    if (songs.length === 3) break;
  }
  return songs;
}

// Year of the artist's first release. Deezer lists albums newest first, so
// for big discographies (100+ releases) we also read the oldest page.
// Dates before 1950 are placeholders ("0000-00-00") or bad data: ignored.
export async function getDebutYear(id) {
  const first = await get(`/artist/${id}/albums?limit=100`);
  const pages = [first];
  if (first.total > 100) pages.push(await get(`/artist/${id}/albums?limit=100&index=${first.total - 100}`));
  const years = pages
    .flatMap((p) => p.data ?? [])
    .map((a) => parseInt(a.release_date, 10))
    .filter((y) => y >= 1950);
  return years.length ? Math.min(...years) : null;
}

export async function getRelated(id, count = 3) {
  const res = await get(`/artist/${id}/related?limit=${count}`);
  return (res.data ?? []).slice(0, count).map((a) => a.name);
}

// Autocomplete: any artist on Deezer, millions of them.
export async function searchArtists(query, limit = 6) {
  const res = await get(`/search/artist?q=${encodeURIComponent(query)}&limit=${limit}`);
  return (res.data ?? []).map((a) => ({ id: a.id, name: a.name, fans: a.nb_fan }));
}
