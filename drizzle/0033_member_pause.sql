ALTER TABLE `users` ADD `paused_at` integer;--> statement-breakpoint
ALTER TABLE `users` ADD `paused_until` integer;--> statement-breakpoint
ALTER TABLE `users` ADD `pause_note` text;