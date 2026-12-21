var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../worker/rooms.ts
var templates = ["Blank", "Island", "T-shirt", "Planet"];
var drawTools = ["brush", "eraser", "fill", "undo", "redo", "clear"];
var uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
var lifetime = 24 * 60 * 60 * 1e3;
function error(message, status = 400) {
  return Response.json({ error: message }, { status });
}
__name(error, "error");
function inBounds(value, limit) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= limit;
}
__name(inBounds, "inBounds");
function validateEvent(input) {
  if (!input || typeof input !== "object") return null;
  const { id, tool, color, size, points } = input;
  if (typeof id !== "string" || !uuid.test(id) || typeof tool !== "string" || !drawTools.includes(tool)) return null;
  const event = { id: id.toLowerCase(), tool };
  if (color !== void 0) {
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) return null;
    event.color = color;
  }
  if (size !== void 0) {
    if (!inBounds(size, 90) || size === 0) return null;
    event.size = size;
  }
  if (points !== void 0) {
    if (!Array.isArray(points) || points.length > 2400 || points.length % 2 || !points.every((value, index) => inBounds(value, index % 2 === 0 ? 999 : 699))) return null;
    event.points = points;
  }
  if (tool === "brush" || tool === "eraser" || tool === "fill") {
    if (!event.points?.length) return null;
    event.color ??= "#000000";
    event.size ??= 12;
  }
  return event;
}
__name(validateEvent, "validateEvent");
function randomCode() {
  let code = "";
  while (code.length < 6) {
    const byte = crypto.getRandomValues(new Uint8Array(1))[0];
    if (byte < 252) code += alphabet[byte % alphabet.length];
  }
  return code;
}
__name(randomCode, "randomCode");
async function rooms(request, db) {
  try {
    return await roomAction(request, db);
  } catch (exception) {
    console.error("World room request failed", exception);
    return error("The room is temporarily unavailable. Try again.", 503);
  }
}
__name(rooms, "rooms");
async function roomAction(request, db) {
  if (request.method !== "POST") return error("Use POST for room actions.", 405);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 16e4) return error("Room request is too large.", 413);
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
  const prepare = /* @__PURE__ */ __name((sql, ...values) => db.prepare(sql).bind(...values), "prepare");
  if (action === "create") {
    if (typeof template !== "string" || !templates.includes(template)) return error("Choose a valid template.");
    for (let attempt = 0; attempt < 4; attempt++) {
      code = randomCode();
      try {
        await db.batch([
          prepare("DELETE FROM world_rooms WHERE code IN (SELECT code FROM world_rooms WHERE expires <= ? LIMIT 20)", now),
          prepare("INSERT INTO world_rooms (code, template, expires) VALUES (?, ?, ?)", code, template, now + lifetime),
          prepare("INSERT INTO world_players (room, seat, secret) VALUES (?, 0, ?)", code, secret)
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
      if (existing.finished) return error("This drawing is already finished.", 409);
      await prepare(
        "INSERT INTO world_players (room, seat, secret) SELECT ?, COALESCE(MAX(seat), -1) + 1, ? FROM world_players WHERE room = ? HAVING COALESCE(MAX(seat), -1) < 3 AND EXISTS (SELECT 1 FROM world_rooms WHERE code = ? AND finished = 0 AND expires > ?) ON CONFLICT DO NOTHING",
        code,
        secret,
        code,
        code,
        now
      ).run();
    }
  }
  const member = await prepare("SELECT seat FROM world_players WHERE room = ? AND secret = ?", code, secret).first();
  if (!member) return action === "join" ? error("This room has four players.", 409) : error("Join the room first.", 403);
  const me = member.seat;
  if (action === "sync") {
    const updates = [];
    if (events !== void 0) {
      if (!Array.isArray(events) || events.length > 12) return error("Send up to 12 drawing actions at a time.");
      for (const input of events) {
        const event = validateEvent(input);
        if (!event) return error("Invalid drawing action.");
        updates.push(prepare(
          "INSERT INTO world_events (room, id, player, tool, payload) SELECT ?, ?, ?, ?, ? FROM world_rooms WHERE code = ? AND finished = 0 AND expires > ? ON CONFLICT (room, player, id) DO NOTHING",
          code,
          event.id,
          me,
          event.tool,
          JSON.stringify(event),
          code,
          now
        ));
      }
    }
    if (emote !== void 0) {
      if (!inBounds(emote, 5) || emote === 0) return error("Choose a valid emote.");
      updates.push(prepare("UPDATE world_players SET emote = ?, time = ? WHERE room = ? AND seat = ? AND time <= ?", emote, now, code, me, now));
    }
    if (cursor !== void 0) {
      if (!cursor || typeof cursor !== "object") return error("Invalid cursor position.");
      const { x, y } = cursor;
      if (!inBounds(x, 999) || !inBounds(y, 699)) return error("Invalid cursor position.");
      updates.push(prepare("UPDATE world_players SET x = ?, y = ?, seen = ? WHERE room = ? AND seat = ? AND seen <= ?", x, y, now, code, me, now));
    }
    if (updates.length) await db.batch(updates);
  } else if (action === "finish" || action === "sell") {
    if (me !== 0) return error("Only the host can do that.", 403);
    const result = action === "finish" ? await prepare("UPDATE world_rooms SET finished = 1 WHERE code = ? AND finished = 0 AND expires > ? AND (SELECT COUNT(DISTINCT player) FROM world_events WHERE room = ? AND tool IN ('brush','fill')) >= 2", code, now, code).run() : await prepare("UPDATE world_rooms SET sold = 1 WHERE code = ? AND finished = 1 AND sold = 0 AND expires > ?", code, now).run();
    if (result.meta.changes === 0) {
      const state2 = await prepare("SELECT finished, sold FROM world_rooms WHERE code = ?", code).first();
      if (action === "finish" && !state2?.finished) return error("At least two players need to draw before finishing.", 409);
      if (action === "sell" && !state2?.sold) return error("Finish the drawing before selling.", 409);
    }
  } else if (action !== "create" && action !== "join") {
    return error("Unknown room action.");
  }
  const [room, players, delta, artists] = await db.batch([
    prepare("SELECT template, finished, sold FROM world_rooms WHERE code = ? AND expires > ?", code, now),
    prepare("SELECT seat, emote, time, x, y, seen FROM world_players WHERE room = ? ORDER BY seat", code),
    prepare("SELECT seq, player, payload FROM world_events WHERE room = ? AND seq > ? ORDER BY seq", code, after),
    prepare("SELECT DISTINCT player FROM world_events WHERE room = ? AND tool IN ('brush','fill') ORDER BY player", code)
  ]);
  const state = room.results[0];
  if (!state) return error("That room is missing or expired.", 404);
  return Response.json({
    code,
    me,
    template: state.template,
    players: players.results,
    events: delta.results.map(
      ({ seq, player, payload }) => ({ ...JSON.parse(payload), seq, player })
    ),
    finished: Boolean(state.finished),
    sold: Boolean(state.sold),
    artists: artists.results.map(({ player }) => player)
  });
}
__name(roomAction, "roomAction");

// index.ts
var allowed = /* @__PURE__ */ __name((origin) => !!origin && (origin === "https://henryonpoint.github.io" || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)), "allowed");
function cors(origin) {
  if (!allowed(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
}
__name(cors, "cors");
var index_default = {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: allowed(origin) ? 204 : 403, headers: cors(origin) });
    if (url.pathname === "/") return new Response("Skoodle World rooms are running.", { headers: cors(origin) });
    if (url.pathname !== "/api/room") return new Response("Not found", { status: 404, headers: cors(origin) });
    if (origin && !allowed(origin)) return new Response(null, { status: 403 });
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return new Response(null, { status: 415, headers: cors(origin) });
    const response = await rooms(request, env.DB);
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(cors(origin))) headers.set(key, value);
    return new Response(response.body, { status: response.status, headers });
  }
};

// ../../../../tmp/rs/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/rs/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error2 = reduceError(e);
    const body = JSON.stringify(error2);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-XlbfZS/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = index_default;

// ../../../../tmp/rs/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-XlbfZS/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
