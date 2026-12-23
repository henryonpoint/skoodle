// War with friends: one Durable Object per room code relays every player's
// position and the tiles they paint, about ten times a second. Each browser
// runs its own player; the room keeps the shared tile colours and the clock.
type Seat = { ws: WebSocket; seat: number; name: string; face: string; x: number; y: number; fx: number; fy: number };

const faces = ["cat", "ghost", "alien", "frog", "dino", "bear"];
const clean = (s: unknown) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").replace(/[^A-Za-z0-9_!.\- ]/g, "").slice(0, 14) : "");
const num = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);

export class WarRoom {
  seats: Seat[] = [];
  owners = new Map<number, number>();
  changes: [number, number][] = [];
  phase: "lobby" | "playing" = "lobby";
  seed = 0;
  seconds = 60;
  startAt = 0;
  timer: ReturnType<typeof setInterval> | null = null;

  constructor(_state: DurableObjectState, _env: unknown) {}

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket.", { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.join(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  send(ws: WebSocket, data: unknown) {
    try { ws.send(JSON.stringify(data)); } catch {}
  }
  all(data: unknown, except?: WebSocket) {
    const text = JSON.stringify(data);
    for (const s of this.seats) if (s.ws !== except) try { s.ws.send(text); } catch {}
  }
  lobby() {
    this.all({ t: "lobby", phase: this.phase, host: this.seats[0]?.seat ?? 0, players: this.seats.map(({ seat, name, face }) => ({ seat, name, face })) });
  }

  join(ws: WebSocket) {
    let me: Seat | null = null;
    ws.addEventListener("message", (event) => {
      let m: Record<string, unknown>;
      try { m = JSON.parse(String(event.data)); } catch { return; }
      if (!me) {
        if (m.t !== "hello") return;
        if (this.phase === "playing") { this.send(ws, { t: "busy", error: "That war already started. Wait for the next round." }); ws.close(1000); return; }
        if (this.seats.length >= 4) { this.send(ws, { t: "busy", error: "This war has four players." }); ws.close(1000); return; }
        const taken = new Set(this.seats.map((s) => s.seat));
        let seat = 0;
        while (taken.has(seat)) seat++;
        me = { ws, seat, name: clean(m.name) || "Player " + (seat + 1), face: faces.includes(m.face as string) ? (m.face as string) : "cat", x: 0, y: 0, fx: 1, fy: 0 };
        this.seats.push(me);
        this.seats.sort((a, b) => a.seat - b.seat);
        this.send(ws, { t: "welcome", seat });
        this.lobby();
        return;
      }
      if (m.t === "start" && this.phase === "lobby" && me === this.seats[0]) {
        if (this.seats.length < 2) return this.send(ws, { t: "note", text: "Wait for a friend to join first." });
        this.phase = "playing";
        this.seconds = m.seconds === 120 ? 120 : 60;
        this.seed = Math.floor(Math.random() * 1e9);
        this.startAt = Date.now() + 3000;
        this.owners.clear();
        this.changes = [];
        this.all({ t: "start", seed: this.seed, seconds: this.seconds, startIn: 3000, players: this.seats.map(({ seat, name, face }) => ({ seat, name, face })) });
        this.timer = setInterval(() => this.tick(), 100);
      } else if (m.t === "pos" && this.phase === "playing") {
        me.x = num(m.x, 1000); me.y = num(m.y, 640); me.fx = Math.max(-1, Math.min(1, Number(m.fx) || 0)); me.fy = Math.max(-1, Math.min(1, Number(m.fy) || 0));
      } else if (m.t === "paint" && this.phase === "playing" && Date.now() >= this.startAt && Array.isArray(m.tiles)) {
        for (const i of m.tiles.slice(0, 60)) {
          if (Number.isInteger(i) && i >= 0 && i < 1000 && this.owners.get(i) !== me.seat) {
            this.owners.set(i, me.seat);
            this.changes.push([i, me.seat]);
          }
        }
      } else if (m.t === "ball" && this.phase === "playing") {
        this.all({ t: "ball", seat: me.seat, x: num(m.x, 1000), y: num(m.y, 640), dx: Number(m.dx) || 0, dy: Number(m.dy) || 0 }, ws);
      }
    });
    const gone = () => {
      if (!me) return;
      this.seats = this.seats.filter((s) => s !== me);
      me = null;
      if (!this.seats.length) this.reset();
      else this.lobby();
    };
    ws.addEventListener("close", gone);
    ws.addEventListener("error", gone);
  }

  tick() {
    const now = Date.now();
    this.all({ t: "state", players: this.seats.map(({ seat, x, y, fx, fy }) => ({ seat, x, y, fx, fy })), paint: this.changes });
    this.changes = [];
    if (now >= this.startAt + this.seconds * 1000) {
      const counts: Record<number, number> = {};
      for (const seat of this.owners.values()) counts[seat] = (counts[seat] || 0) + 1;
      this.all({ t: "end", counts });
      this.phase = "lobby";
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.lobby();
    }
  }

  reset() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.phase = "lobby";
    this.owners.clear();
    this.changes = [];
  }
}
