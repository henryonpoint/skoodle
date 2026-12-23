const templates = ["Blank", "Island", "T-shirt", "Planet"];
const drawTools = ["brush", "eraser", "fill", "undo", "redo", "clear"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const lifetime = 24 * 60 * 60 * 1000;

type RoomEvent = { id: string; tool: string; color?: string; size?: number; points?: number[] };
type Player = { seat: number; emote: number; time: number; x: number; y: number; seen: number };
type Room = { template: string; finished: number; sold: number };

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

function inBounds(value: unknown, limit: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= limit;
}

function validateEvent(input: unknown): RoomEvent | null {
  if (!input || typeof input !== "object") return null;
  const { id, tool, color, size, points } = input as Record<string, unknown>;
  if (typeof id !== "string" || !uuid.test(id) || typeof tool !== "string" || !drawTools.includes(tool)) return null;

  const event: RoomEvent = { id: id.toLowerCase(), tool };
  if (color !== undefined) {
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) return null;
    event.color = color;
  }
  if (size !== undefined) {
    if (!inBounds(size, 90) || size === 0) return null;
    event.size = size;
  }
  if (points !== undefined) {
    if (!Array.isArray(points) || points.length > 2400 || points.length % 2 ||
      !points.every((value, index) => inBounds(value, index % 2 === 0 ? 999 : 699))) return null;
    event.points = points;
  }
  if (tool === "brush" || tool === "eraser" || tool === "fill") {
    if (!event.points?.length) return null;
    event.color ??= "#000000";
    event.size ??= 12;
  }
  return event;
}

// Player names are optional and stored apart from the original tables, so a
// database without world_names keeps working (names just stay hidden).
export function cleanName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.trim().replace(/\s+/g, " ");
  return /^[A-Za-z0-9_!.\- ]{1,14}$/.test(name) ? name : null;
}

function randomCode() {
  let code = "";
  while (code.length < 6) {
    const byte = crypto.getRandomValues(new Uint8Array(1))[0];
    if (byte < 252) code += alphabet[byte % alphabet.length];
  }
  return code;
}

export async function rooms(request: Request, db: D1Database): Promise<Response> {
  try {
    return await roomAction(request, db);
  } catch (exception) {
    console.error("World room request failed", exception);
    return error("The room is temporarily unavailable. Try again.", 503);
  }
}

async function roomAction(request: Request, db: D1Database): Promise<Response> {
  if (request.method !== "POST") return error("Use POST for room actions.", 405);
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 160_000) return error("Room request is too large.", 413);
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) return error("Expected a room action.");
  } catch {
    return error("Expected valid JSON.");
  }

  const { action, template, after = 0, events, emote, cursor } = body;
  if (typeof body.secret !== "string" || !uuid.test(body.secret)) return error("A player key is required.");
  if (typeof after !== "number" || !Number.isSafeInteger(after) || after < 0) return error("Invalid event position.");
  const secret = body.secret.toLowerCase();
  const now = Date.now();
  let code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const prepare = (sql: string, ...values: (number | string)[]) => db.prepare(sql).bind(...values);

  if (action === "create") {
    if (typeof template !== "string" || !templates.includes(template)) return error("Choose a valid template.");
    for (let attempt = 0; attempt < 4; attempt++) {
      code = randomCode();
      try {
        await db.batch([
          prepare("DELETE FROM world_rooms WHERE code IN (SELECT code FROM world_rooms WHERE expires <= ? LIMIT 20)", now),
          prepare("INSERT INTO world_rooms (code, template, expires) VALUES (?, ?, ?)", code, template, now + lifetime),
          prepare("INSERT INTO world_players (room, seat, secret) VALUES (?, 0, ?)", code, secret),
        ]);
        break;
      } catch (exception) {
        if (!String(exception).includes("UNIQUE constraint failed: world_rooms.code")) throw exception;
        if (attempt === 3) return error("Try creating the room again.", 503);
      }
    }
  } else {
    if (!/^[0-9A-Z]{6}$/.test(code)) return error("Enter a six-character room code.");
    const existing = await prepare("SELECT code,finished FROM world_rooms WHERE code = ? AND expires > ?", code, now).first();
    if (!existing) return error("That room is missing or expired.", 404);

    if (action === "join") {
      if(existing.finished) return error('This drawing is already finished.',409);
      await prepare(
        "INSERT INTO world_players (room, seat, secret) " +
        "SELECT ?, COALESCE(MAX(seat), -1) + 1, ? FROM world_players WHERE room = ? " +
        "HAVING COALESCE(MAX(seat), -1) < 3 AND EXISTS (SELECT 1 FROM world_rooms WHERE code = ? AND finished = 0 AND expires > ?) " +
        "ON CONFLICT DO NOTHING",
        code, secret, code, code, now,
      ).run();
    }
  }

  const member = await prepare("SELECT seat FROM world_players WHERE room = ? AND secret = ?", code, secret).first<{ seat: number }>();
  if (!member) return action === "join" ? error("This room has four players.", 409) : error("Join the room first.", 403);
  const me = member.seat;
  const name = cleanName(body.name);
  if (name && action !== "finish" && action !== "sell") {
    try {
      await prepare("INSERT INTO world_names (room, seat, name) VALUES (?, ?, ?) ON CONFLICT (room, seat) DO UPDATE SET name = excluded.name WHERE name <> excluded.name", code, me, name).run();
    } catch {}
  }

  if (action === "sync") {
    const updates: D1PreparedStatement[] = [];
    if (events !== undefined) {
      if (!Array.isArray(events) || events.length > 12) return error("Send up to 12 drawing actions at a time.");
      for (const input of events) {
        const event = validateEvent(input);
        if (!event) return error("Invalid drawing action.");
        updates.push(prepare(
          "INSERT INTO world_events (room, id, player, tool, payload) " +
          "SELECT ?, ?, ?, ?, ? FROM world_rooms WHERE code = ? AND finished = 0 AND expires > ? " +
          "ON CONFLICT (room, player, id) DO NOTHING",
          code, event.id, me, event.tool, JSON.stringify(event), code, now,
        ));
      }
    }
    if (emote !== undefined) {
      if (!inBounds(emote, 5) || emote === 0) return error("Choose a valid emote.");
      updates.push(prepare("UPDATE world_players SET emote = ?, time = ? WHERE room = ? AND seat = ? AND time <= ?", emote, now, code, me, now));
    }
    if (cursor !== undefined) {
      if (!cursor || typeof cursor !== "object") return error("Invalid cursor position.");
      const { x, y } = cursor as Record<string, unknown>;
      if (!inBounds(x, 999) || !inBounds(y, 699)) return error("Invalid cursor position.");
      updates.push(prepare("UPDATE world_players SET x = ?, y = ?, seen = ? WHERE room = ? AND seat = ? AND seen <= ?", x, y, now, code, me, now));
    }
    if (updates.length) await db.batch(updates);
  } else if (action === "finish" || action === "sell") {
    if (me !== 0) return error("Only the host can do that.", 403);
    const result = action === "finish"
      ? await prepare("UPDATE world_rooms SET finished = 1 WHERE code = ? AND finished = 0 AND expires > ? " +
        "AND (SELECT COUNT(DISTINCT player) FROM world_events WHERE room = ? AND tool IN ('brush','fill')) >= 2", code, now, code).run()
      : await prepare("UPDATE world_rooms SET sold = 1 WHERE code = ? AND finished = 1 AND sold = 0 AND expires > ?", code, now).run();
    if (result.meta.changes === 0) {
      const state = await prepare("SELECT finished, sold FROM world_rooms WHERE code = ?", code).first<Room>();
      if (action === "finish" && !state?.finished) return error("At least two players need to draw before finishing.", 409);
      if (action === "sell" && !state?.sold) return error("Finish the drawing before selling.", 409);
    }
  } else if (action !== "create" && action !== "join") {
    return error("Unknown room action.");
  }

  const [room, players, delta, artists] = await db.batch([
    prepare("SELECT template, finished, sold FROM world_rooms WHERE code = ? AND expires > ?", code, now),
    prepare("SELECT seat, emote, time, x, y, seen FROM world_players WHERE room = ? ORDER BY seat", code),
    prepare("SELECT seq, player, payload FROM world_events WHERE room = ? AND seq > ? ORDER BY seq", code, after),
    prepare("SELECT DISTINCT player FROM world_events WHERE room = ? AND tool IN ('brush','fill') ORDER BY player", code),
  ]);
  const state = room.results[0] as Room | undefined;
  if (!state) return error("That room is missing or expired.", 404);
  const named = new Map<number, string>();
  try {
    const rows = await prepare("SELECT seat, name FROM world_names WHERE room = ?", code).all<{ seat: number; name: string }>();
    for (const row of rows.results) named.set(row.seat, row.name);
  } catch {}
  return Response.json({
    code,
    me,
    template: state.template,
    players: (players.results as Player[]).map((p) => (named.has(p.seat) ? { ...p, name: named.get(p.seat) } : p)),
    events: (delta.results as { seq: number; player: number; payload: string }[]).map(
      ({ seq, player, payload }) => ({ ...JSON.parse(payload), seq, player }),
    ),
    finished: Boolean(state.finished),
    sold: Boolean(state.sold),
    artists: (artists.results as { player: number }[]).map(({ player }) => player),
  });
}
