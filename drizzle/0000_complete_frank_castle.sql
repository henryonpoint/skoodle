CREATE TABLE `world_events` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room` text NOT NULL,
	`id` text NOT NULL,
	`player` integer NOT NULL,
	`tool` text NOT NULL,
	`payload` text NOT NULL,
	FOREIGN KEY (`room`) REFERENCES `world_rooms`(`code`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `world_events_room_seq` ON `world_events` (`room`,`seq`);--> statement-breakpoint
CREATE INDEX `world_events_artists` ON `world_events` (`room`,`tool`,`player`);--> statement-breakpoint
CREATE UNIQUE INDEX `world_events_id` ON `world_events` (`room`,`player`,`id`);--> statement-breakpoint
CREATE TABLE `world_players` (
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
--> statement-breakpoint
CREATE UNIQUE INDEX `world_players_secret` ON `world_players` (`room`,`secret`);--> statement-breakpoint
CREATE TABLE `world_rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`template` text NOT NULL,
	`expires` integer NOT NULL,
	`finished` integer DEFAULT 0 NOT NULL,
	`sold` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `world_rooms_expires` ON `world_rooms` (`expires`);