ALTER TABLE `polls` ADD `published_at` integer;--> statement-breakpoint
-- Sondages créés avant les brouillons : déjà publiés.
UPDATE `polls` SET `published_at` = `created_at`;
