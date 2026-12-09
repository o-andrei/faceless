// GET /api/spotify-artist?name=Radiohead
// -> { name, followers, popularity, genres, url }   or 404 / 503
//
// Runs on the server (a Vercel Function, or the Vite dev server locally), so
// the Spotify secret never reaches the browser. Uses the "client credentials"
// flow: the app logs in as itself, no Spotify user account is involved.
//
// Needs SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in the environment
// (.env locally, Project Settings -> Environment Variables on Vercel).
//
// Note: Spotify's API has no "monthly listeners"; followers and popularity
// (0-100) are what it offers.

let token = null; // { value, expires } reused until it expires (~1 h)

async function getToken() {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) throw new Error("missing Spotify credentials");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`Spotify token request failed: ${res.status}`);
  const j = await res.json();
  token = { value: j.access_token, expires: Date.now() + j.expires_in * 1000 };
  return token.value;
}

const fold = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export async function GET(request) {
  const name = new URL(request.url).searchParams.get("name")?.trim() ?? "";
  if (!name || name.length > 120) return Response.json({ error: "bad name" }, { status: 400 });

  let access;
  try {
    access = await getToken();
  } catch {
    return Response.json({ error: "spotify unavailable" }, { status: 503 });
  }

  const url = `https://api.spotify.com/v1/search?type=artist&limit=10&q=${encodeURIComponent(name)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${access}` } });
  if (!res.ok) return Response.json({ error: "spotify error" }, { status: 503 });
  const items = (await res.json()).artists?.items ?? [];

  // exact name match (ignoring case/accents/punctuation), most followed first
  const match = items
    .filter((a) => fold(a.name) === fold(name))
    .sort((a, b) => (b.followers?.total ?? 0) - (a.followers?.total ?? 0))[0];
  if (!match) return Response.json({ error: "not found" }, { status: 404 });

  return Response.json(
    {
      name: match.name,
      followers: match.followers?.total ?? null,
      popularity: match.popularity ?? null,
      genres: match.genres ?? [],
      url: match.external_urls?.spotify ?? null,
    },
    // Everyone gets the same daily artist, so let Vercel's CDN answer repeats
    // for a day instead of asking Spotify every time.
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600" } },
  );
}
