-- Same tables as drizzle/0000_complete_frank_castle.sql, safe to run again.
CREATE TABLE IF NOT EXISTS `world_events` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room` text NOT NULL,
	`id` text NOT NULL,
	`player` integer NOT NULL,
	`tool` text NOT NULL,
	`payload` text NOT NULL,
	FOREIGN KEY (`room`) REFERENCES `world_rooms`(`code`) ON UPDATE no action ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS `world_events_room_seq` ON `world_events` (`room`,`seq`);
CREATE INDEX IF NOT EXISTS `world_events_artists` ON `world_events` (`room`,`tool`,`player`);
CREATE UNIQUE INDEX IF NOT EXISTS `world_events_id` ON `world_events` (`room`,`player`,`id`);
CREATE TABLE IF NOT EXISTS `world_players` (
	`room` text NOT NULL,
	`seat` integer NOT NULL,
	`secret` text NOT NULL,
	`emote` integer DEFAULT 0 NOT NULL,
	`time` integer DEFAULT 0 NOT NULL,
	`x` integer DEFAULT 0 NOT NULL,
	`y` integer DEFAULT 0 NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`room`, `seat`),
	FOREIGN KEY (`room`) REFERENCES `world_rooms`(`code`) ON UPDATE no action ON DELETE cascade
);

CREATE UNIQUE INDEX IF NOT EXISTS `world_players_secret` ON `world_players` (`room`,`secret`);
CREATE TABLE IF NOT EXISTS `world_rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`template` text NOT NULL,
	`expires` integer NOT NULL,
	`finished` integer DEFAULT 0 NOT NULL,
	`sold` integer DEFAULT 0 NOT NULL
);

CREATE INDEX IF NOT EXISTS `world_rooms_expires` ON `world_rooms` (`expires`);
CREATE TABLE IF NOT EXISTS `world_names` (
	`room` text NOT NULL,
	`seat` integer NOT NULL,
	`name` text NOT NULL,
	PRIMARY KEY(`room`, `seat`),
	FOREIGN KEY (`room`) REFERENCES `world_rooms`(`code`) ON UPDATE no action ON DELETE cascade
);

CREATE TABLE IF NOT EXISTS `world_market` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room` text NOT NULL UNIQUE,
	`title` text NOT NULL,
	`artists` text NOT NULL,
	`price` integer NOT NULL,
	`image` text NOT NULL,
	`created` integer NOT NULL
);
