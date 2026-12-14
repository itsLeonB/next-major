CREATE TABLE `plans` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`opportunity_id` text NOT NULL,
	`last_source` text NOT NULL,
	`logo_path` text NOT NULL,
	`state` text DEFAULT 'saved' NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "plans_state" CHECK("plans"."state" IN ('saved', 'preparing', 'submitted'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `plans_student_opportunity` ON `plans` (`student_id`,`opportunity_id`);