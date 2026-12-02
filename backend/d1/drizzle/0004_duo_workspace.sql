CREATE TABLE `duo_items` (
	`space` text NOT NULL,
	`kind` text NOT NULL,
	`id` text NOT NULL,
	`body` text NOT NULL,
	`revision` integer NOT NULL,
	`updated` integer NOT NULL,
	PRIMARY KEY(`space`, `kind`, `id`),
	FOREIGN KEY (`space`) REFERENCES `duo_spaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `duo_members` (
	`space` text NOT NULL,
	`person` text NOT NULL,
	`seat` integer NOT NULL,
	`active_person` text,
	PRIMARY KEY(`space`, `person`),
	FOREIGN KEY (`space`) REFERENCES `duo_spaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person`) REFERENCES `duo_people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `duo_members_active_person_unique` ON `duo_members` (`active_person`);--> statement-breakpoint
CREATE UNIQUE INDEX `duo_two_seats` ON `duo_members` (`space`,`seat`);--> statement-breakpoint
CREATE INDEX `duo_archive_members` ON `duo_members` (`person`);--> statement-breakpoint
CREATE TABLE `duo_metrics` (
	`day` text NOT NULL,
	`event` text NOT NULL,
	`actor` text NOT NULL,
	`hits` integer NOT NULL,
	PRIMARY KEY(`day`, `event`, `actor`)
);
--> statement-breakpoint
CREATE TABLE `duo_people` (
	`id` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`recovery` text,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `duo_people_recovery_unique` ON `duo_people` (`recovery`);--> statement-breakpoint
CREATE TABLE `duo_photos` (
	`space` text NOT NULL,
	`part` text NOT NULL,
	`payload` blob NOT NULL,
	PRIMARY KEY(`space`, `part`),
	FOREIGN KEY (`space`) REFERENCES `duo_spaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `duo_private` (
	`person` text NOT NULL,
	`place` text NOT NULL,
	`body` text NOT NULL,
	`updated` integer NOT NULL,
	PRIMARY KEY(`person`, `place`),
	FOREIGN KEY (`person`) REFERENCES `duo_people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `duo_rate` (
	`key` text PRIMARY KEY NOT NULL,
	`window` integer NOT NULL,
	`hits` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `duo_sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`person` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`person`) REFERENCES `duo_people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `duo_spaces` (
	`id` text PRIMARY KEY NOT NULL,
	`invite` text,
	`deadline` integer NOT NULL,
	`closed` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `duo_spaces_invite_unique` ON `duo_spaces` (`invite`);