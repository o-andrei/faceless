// Fetches everything one puzzle needs, live, in parallel: the artist, their
// top songs (covers + previews), related artists, and Spotify's numbers from
// our small server. Called once per puzzle; the game screen then renders from
// this object without waiting on the network again.

import { getArtist, getTopSongs, getRelated, getDebutYear } from "./deezer.js";

// Spotify monthly listeners for every pool artist, a snapshot read from the
// public Spotify artist pages at build time (public/listeners.json, see
// scripts/build-pool.mjs). Rounded to 3 digits, like Spotify shows them.
let listeners = null;
function monthlyListeners(id) {
  listeners ??= fetch(`${import.meta.env.BASE_URL}listeners.json`)
    .then((r) => (r.ok ? r.json() : { ids: {} }))
    .catch(() => ({ ids: {} }));
  return listeners.then((j) => j.ids[id] ?? null);
}

async function spotify(name) {
  try {
    const res = await fetch(`/api/spotify-artist?name=${encodeURIComponent(name)}`);
    return res.ok ? await res.json() : null;
  } catch {
    return null; // no server / no keys yet: the hint falls back to Deezer fans
  }
}

export async function loadPuzzle(id) {
  const artist = await getArtist(id);
  const [songs, related, debut, monthly] = await Promise.all([
    getTopSongs(id, artist.name).catch(() => []),
    getRelated(id).catch(() => []),
    getDebutYear(id).catch(() => null),
    monthlyListeners(id),
  ]);
  // Spotify followers are only a fallback: skip the request when the real
  // monthly listener number is already known.
  const sp = monthly == null ? await spotify(artist.name) : null;
  return {
    ...artist,
    songs,
    related,
    debut,
    monthlyListeners: monthly,
    followers: sp?.followers ?? null,
    spotifyUrl: sp?.url ?? `https://open.spotify.com/search/${encodeURIComponent(artist.name)}`,
  };
}
