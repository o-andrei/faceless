import { defineConfig, loadEnv } from "vite";

// In production, Vercel runs the files in api/ as server functions. Locally,
// this small plugin does the same inside the Vite dev server, so `npm run dev`
// is enough to test the Spotify hint.
function apiRoutes() {
  return {
    name: "local-api-routes",
    configureServer(server) {
      server.middlewares.use("/api/spotify-artist", async (req, res) => {
        try {
          const mod = await server.ssrLoadModule("/api/spotify-artist.js");
          const response = await mod.GET(new Request(`http://localhost${req.originalUrl}`));
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err?.message ?? err) }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load .env (including non-VITE_ keys) for the server side only. These are
  // never exposed to browser code: only VITE_-prefixed keys would be.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return { plugins: [apiRoutes()] };
});
