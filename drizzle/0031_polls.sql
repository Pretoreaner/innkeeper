CREATE TABLE `poll_responses` (
	`poll_id` integer NOT NULL,
	`user_id` text NOT NULL,
	`answers` text NOT NULL,
	`comment` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`poll_id`, `user_id`),
	FOREIGN KEY (`poll_id`) REFERENCES `polls`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`discord_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `polls` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`questions` text NOT NULL,
	`allow_comment` integer DEFAULT true NOT NULL,
	`results` text DEFAULT 'voters' NOT NULL,
	`closes_at` integer,
	`closed_at` integer,
	`created_by` text NOT NULL,
	`created_by_name` text NOT NULL,
	`discord_channel_id` text,
	`discord_message_id` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
