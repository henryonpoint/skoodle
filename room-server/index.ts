// Skoodle World room server: the Collab /api/room endpoint on its own
// Cloudflare Worker, so the GitHub Pages game can use real server rooms.
// Rooms live in D1, so they work on any network and survive the host
// closing the game. Deployed by .github/workflows/rooms.yml.
import { rooms } from "../worker/rooms";
import { market } from "../worker/market";
export { WarRoom } from "./war";

type Env = { DB: D1Database; WAR: DurableObjectNamespace };

const allowed = (origin: string | null) =>
  !!origin && (origin === "https://henryonpoint.github.io" || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

function cors(origin: string | null): Record<string, string> {
  if (!allowed(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin!,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: allowed(origin) ? 204 : 403, headers: cors(origin) });
    if (url.pathname === "/") return new Response("Skoodle World rooms are running.", { headers: cors(origin) });
    const war = url.pathname.match(/^\/war\/([0-9A-Z]{6})$/);
    if (war) {
      // Browsers send Origin on WebSockets; only the game may open a war room.
      if (!allowed(origin)) return new Response(null, { status: 403 });
      return env.WAR.get(env.WAR.idFromName(war[1])).fetch(request);
    }
    if (url.pathname !== "/api/room" && url.pathname !== "/api/market") return new Response("Not found", { status: 404, headers: cors(origin) });
    if (origin && !allowed(origin)) return new Response(null, { status: 403 });
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return new Response(null, { status: 415, headers: cors(origin) });
    const response = url.pathname === "/api/market" ? await market(request, env.DB) : await rooms(request, env.DB);
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(cors(origin))) headers.set(key, value);
    return new Response(response.body, { status: response.status, headers });
  },
};
