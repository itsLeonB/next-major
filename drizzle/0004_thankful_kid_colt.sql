CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`plan_id` text,
	`title` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`due_date` text DEFAULT '' NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`student_id`,`plan_id`) REFERENCES `plans`(`student_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "tasks_title_length" CHECK(length(trim("tasks"."title")) BETWEEN 1 AND 180),
	CONSTRAINT "tasks_notes_length" CHECK(length("tasks"."notes") <= 2000),
	CONSTRAINT "tasks_completed" CHECK("tasks"."completed" IN (0, 1)),
	CONSTRAINT "tasks_version" CHECK("tasks"."version" >= 0)
);
--> statement-breakpoint
CREATE INDEX `tasks_student_plan` ON `tasks` (`student_id`,`plan_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `plans_student_id` ON `plans` (`student_id`,`id`);