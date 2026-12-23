# Skoodle World

A sketchbook browser game designed by Max. Draw freely, race bots in Speed, unlock prompt packs, share a canvas with up to three friends in Collab, or paint the island in War against three bots (buy a paintball gun in the Shop to splat tiles from far away). The gallery market is still in development.

## Run locally

Use Node.js 22.13+ and npm. From the repository root, run the following on first setup.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_complete_frank_castle.sql
npm start
```

Open the local URL printed by Wrangler. To test Collab, create a room in one tab and enter its code in another. Tabs in the same browser profile share a wallet and gallery. Use separate profiles for independent players.

## Project layout

- `game/` contains drawing tools, gameplay, scoring, artwork, fonts and styles.
- `app/shell.html` contains the game interface.
- `app/api/room/` and `worker/rooms.ts` handle room requests.
- `db/` and `drizzle/` define the D1 database and migrations.

The repository contains source code and bundled game assets. Player galleries, room records and hosting credentials are excluded.

## GitHub Pages

The game is published at https://henryonpoint.github.io/skoodle/ from the `main` branch. `index.html` at the repository root is generated from `app/shell.html`; after changing the shell, run `node scripts/build-pages.mjs` and commit the result.

### Collab rooms

Pages serves static files only, so Collab rooms run on a small Cloudflare Worker in `room-server/` (the same `worker/rooms.ts` logic, with a D1 database). Rooms live on the server: they work on any network and keep going if the host closes the game.

`.github/workflows/rooms.yml` deploys it on every push that changes the room server, creates the `skoodle-rooms` D1 database the first time, and writes the server's address into `game/rooms-server.js`. It needs two repository secrets, `CLOUDFLARE_API_TOKEN` (Workers Scripts edit and D1 edit) and `CLOUDFLARE_ACCOUNT_ID`.

Until that address is set, Collab falls back to peer-to-peer rooms (`game/peerroom.js` over PeerJS), where the host must keep the game open.

### Features that need the room server

The same Worker also runs:

- **War with friends**: `room-server/war.ts`, a Durable Object per war code over WebSocket (`/war/CODE`). It holds the shared island seed, the clock and tile ownership for up to 4 players.
- **Gallery market**: `worker/market.ts` (`/api/market`). When a host sells team art from Collab, a copy is listed in the Shop; other players can buy it for half the sale price.
- **Player names** in Collab rooms (stored in the `world_names` table).

Without the server, War is against the computer only, the market shows a note, and names stay on each device.

## Player profile

Tap the avatar button at the top of the home screen to set a name and pick a face. It is saved in the browser and shows in Speed results, War and Collab.
