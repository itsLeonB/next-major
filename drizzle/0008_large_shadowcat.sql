CREATE TABLE `personal_events` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`plan_id` text,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`end_date` text NOT NULL,
	`all_day` integer NOT NULL,
	`time` text DEFAULT '' NOT NULL,
	`end_time` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`url` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`student_id`,`plan_id`) REFERENCES `plans`(`student_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "events_title_length" CHECK(length(trim("personal_events"."title")) BETWEEN 1 AND 180),
	CONSTRAINT "events_location_length" CHECK(length("personal_events"."location") <= 200),
	CONSTRAINT "events_notes_length" CHECK(length("personal_events"."notes") <= 2000),
	CONSTRAINT "events_url_length" CHECK(length("personal_events"."url") <= 2000),
	CONSTRAINT "events_all_day" CHECK("personal_events"."all_day" IN (0, 1)),
	CONSTRAINT "events_range" CHECK("personal_events"."end_date" >= "personal_events"."date"),
	CONSTRAINT "events_version" CHECK("personal_events"."version" >= 0)
);
--> statement-breakpoint
CREATE INDEX `events_student_plan` ON `personal_events` (`student_id`,`plan_id`);