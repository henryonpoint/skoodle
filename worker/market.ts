// The gallery market: hosts list team art they sold to the Shop, and other
// players can buy a copy for half of what it sold for (Max's rule). Tokens
// live in each player's browser, so buying only needs the listing.
import { cleanName } from "./rooms";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export async function market(request: Request, db: D1Database): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 400_000) return reply({ error: "That picture is too large." }, 413);
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Expected valid JSON." }, 400);
  }
  const now = Date.now();

  if (body.action === "browse") {
    const rows = await db.prepare(
      "SELECT id, title, artists, price, image, created FROM world_market ORDER BY id DESC LIMIT 24",
    ).all();
    return reply({ listings: rows.results });
  }

  if (body.action === "list") {
    const code = typeof body.code === "string" ? body.code.toUpperCase() : "";
    const secret = typeof body.secret === "string" ? body.secret.toLowerCase() : "";
    const image = typeof body.image === "string" ? body.image : "";
    if (!/^[0-9A-Z]{6}$/.test(code) || !secret) return reply({ error: "Missing room." }, 400);
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 350_000)
      return reply({ error: "That picture can't be listed." }, 400);
    // Only the host of a real, sold room can list it, once.
    const host = await db.prepare(
      "SELECT r.code FROM world_rooms r JOIN world_players p ON p.room = r.code AND p.seat = 0 " +
      "WHERE r.code = ? AND r.sold = 1 AND p.secret = ?",
    ).bind(code, secret).first();
    if (!host) return reply({ error: "Only the host can list this room's art after selling it." }, 403);
    const artists = await db.prepare(
      "SELECT DISTINCT e.player AS seat, n.name AS name FROM world_events e " +
      "LEFT JOIN world_names n ON n.room = e.room AND n.seat = e.player " +
      "WHERE e.room = ? AND e.tool IN ('brush','fill') ORDER BY e.player",
    ).bind(code).all<{ seat: number; name: string | null }>().catch(() => ({ results: [] as { seat: number; name: string | null }[] }));
    const team = artists.results.map((a) => cleanName(a.name) || ["Blue", "Orange", "Purple", "Green"][a.seat] || "Artist");
    const price = Math.max(2, team.length) * 100;
    const title = cleanName(body.title) || "Team art";
    await db.prepare(
      "INSERT INTO world_market (room, title, artists, price, image, created) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (room) DO NOTHING",
    ).bind(code, title, team.join(", "), price, image, now).run();
    await db.prepare("DELETE FROM world_market WHERE id NOT IN (SELECT id FROM world_market ORDER BY id DESC LIMIT 200)").run();
    return reply({ ok: true, price });
  }

  return reply({ error: "Unknown market action." }, 400);
}
