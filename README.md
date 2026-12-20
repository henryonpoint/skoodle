# Skoodle World

A sketchbook browser game designed by Max. Draw freely, race bots in Speed, unlock prompt packs, or share a canvas with up to three friends in Collab. War and the gallery market are still in development.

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

The repository contains source code and bundled game assets. Player galleries, room records and hosting credentials are excluded. Collab needs a Worker with D1. GitHub Pages alone cannot run the room server.
