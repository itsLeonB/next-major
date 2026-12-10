ALTER TABLE `plans` ADD `target_date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `private_version` integer DEFAULT 0 NOT NULL;