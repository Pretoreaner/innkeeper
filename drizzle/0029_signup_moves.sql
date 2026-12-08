CREATE TABLE `signup_moves` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_id` text NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`from_category` text NOT NULL,
	`to_category` text NOT NULL,
	`reason` text,
	`moved_by` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `signup_moves_event_idx` ON `signup_moves` (`event_id`,`user_id`);