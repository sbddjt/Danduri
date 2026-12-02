CREATE TABLE `duo_social_enrollment` (
	`code` text PRIMARY KEY NOT NULL,
	`used` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `duo_social_flows` (
	`ticket` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `duo_social_identities` (
	`provider` text NOT NULL,
	`identity` text NOT NULL,
	`person` text NOT NULL,
	`consent` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`provider`, `identity`),
	FOREIGN KEY (`person`) REFERENCES `duo_people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `duo_social_person_provider` ON `duo_social_identities` (`person`,`provider`);--> statement-breakpoint
CREATE TABLE `duo_social_people` (
	`person` text PRIMARY KEY NOT NULL,
	`avatar` text NOT NULL,
	`consent` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`person`) REFERENCES `duo_people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_social_private_limit
BEFORE INSERT ON duo_social_people
WHEN (SELECT count(*) FROM duo_social_people) >= 2
BEGIN
  SELECT RAISE(ABORT, 'private enrollment full');
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_social_isolate_invites
BEFORE INSERT ON duo_members
WHEN NEW.seat = 2 AND (EXISTS(SELECT 1 FROM duo_social_people WHERE person=NEW.person)) <>
  (EXISTS(SELECT 1 FROM duo_members m JOIN duo_social_people p ON p.person=m.person
          WHERE m.space=NEW.space AND m.seat=1))
BEGIN
  SELECT RAISE(IGNORE);
END;
