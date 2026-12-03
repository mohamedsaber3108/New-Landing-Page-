CREATE TABLE `staff_invites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staff_invites_token_hash_uq` ON `staff_invites` (`token_hash`);--> statement-breakpoint
CREATE INDEX `staff_invites_user_idx` ON `staff_invites` (`user_id`);