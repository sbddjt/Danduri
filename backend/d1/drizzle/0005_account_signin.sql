CREATE TABLE `duo_logins` (
	`person` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`salt` text NOT NULL,
	`verifier` text NOT NULL,
	FOREIGN KEY (`person`) REFERENCES `duo_people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `duo_logins_username_unique` ON `duo_logins` (`username`);