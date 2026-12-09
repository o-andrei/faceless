// Fetches everything one puzzle needs, live, in parallel: the artist, their
// top songs (covers + previews), related artists, and Spotify's numbers from
// our small server. Called once per puzzle; the game screen then renders from
// this object without waiting on the network again.

import { getArtist, getTopSongs, getRelated, getDebutYear } from "./deezer.js";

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
  const [songs, related, debut, sp] = await Promise.all([
    getTopSongs(id, artist.name).catch(() => []),
    getRelated(id).catch(() => []),
    getDebutYear(id).catch(() => null),
    spotify(artist.name),
  ]);
  return {
    ...artist,
    songs,
    related,
    debut,
    followers: sp?.followers ?? null,
    spotifyUrl: sp?.url ?? `https://open.spotify.com/search/${encodeURIComponent(artist.name)}`,
  };
}
