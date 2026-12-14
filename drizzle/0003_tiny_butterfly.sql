CREATE TABLE `awards` (
	`student_id` text NOT NULL,
	`key` text NOT NULL,
	`points` integer NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "awards_points" CHECK("awards"."points" > 0 AND "awards"."points" <= 100)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `awards_student_key` ON `awards` (`student_id`,`key`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`opportunity_id` text NOT NULL,
	`last_source` text NOT NULL,
	`logo_path` text NOT NULL,
	`state` text DEFAULT 'saved' NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`checks` text DEFAULT '{"eligibility":false,"cv":false,"academic":false,"statement":false,"reference":false}' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`notes_version` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "plans_state" CHECK("__new_plans"."state" IN ('saved', 'preparing', 'submitted')),
	CONSTRAINT "plans_notes_length" CHECK(length("__new_plans"."notes") <= 5000),
	CONSTRAINT "plans_notes_version" CHECK("__new_plans"."notes_version" >= 0)
);
--> statement-breakpoint
-- New fields use their defaults; the old table does not contain them.
INSERT INTO `__new_plans`("id", "student_id", "opportunity_id", "last_source", "logo_path", "state", "archived", "created_at") SELECT "id", "student_id", "opportunity_id", "last_source", "logo_path", "state", "archived", "created_at" FROM `plans`;--> statement-breakpoint
DROP TABLE `plans`;--> statement-breakpoint
ALTER TABLE `__new_plans` RENAME TO `plans`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `plans_student_opportunity` ON `plans` (`student_id`,`opportunity_id`);