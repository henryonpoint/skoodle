import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const worldRooms = sqliteTable("world_rooms", {
  code: text("code").primaryKey(),
  template: text("template").notNull(),
  expires: integer("expires").notNull(),
  finished: integer("finished").notNull().default(0),
  sold: integer("sold").notNull().default(0),
}, (table) => [index("world_rooms_expires").on(table.expires)]);

export const worldPlayers = sqliteTable("world_players", {
  room: text("room").notNull().references(() => worldRooms.code, { onDelete: "cascade" }),
  seat: integer("seat").notNull(),
  secret: text("secret").notNull(),
  emote: integer("emote").notNull().default(0),
  time: integer("time").notNull().default(0),
  x: integer("x").notNull().default(0),
  y: integer("y").notNull().default(0),
  seen: integer("seen").notNull().default(0),
}, (table) => [
  primaryKey({ columns: [table.room, table.seat] }),
  uniqueIndex("world_players_secret").on(table.room, table.secret),
]);

export const worldEvents = sqliteTable("world_events", {
  seq: integer("seq").primaryKey({ autoIncrement: true }),
  room: text("room").notNull().references(() => worldRooms.code, { onDelete: "cascade" }),
  id: text("id").notNull(),
  player: integer("player").notNull(),
  tool: text("tool").notNull(),
  payload: text("payload").notNull(),
}, (table) => [
  index("world_events_room_seq").on(table.room, table.seq),
  index("world_events_artists").on(table.room, table.tool, table.player),
  uniqueIndex("world_events_id").on(table.room, table.player, table.id),
]);
