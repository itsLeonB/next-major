CREATE TABLE `student_preferences` (
	`student_id` text PRIMARY KEY NOT NULL,
	`language` text NOT NULL,
	`reduced_motion` integer NOT NULL,
	`version` integer NOT NULL,
	CONSTRAINT "preferences_language" CHECK("student_preferences"."language" IN ('id', 'en')),
	CONSTRAINT "preferences_motion" CHECK("student_preferences"."reduced_motion" IN (0, 1)),
	CONSTRAINT "preferences_version" CHECK("student_preferences"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE `study_profiles` (
	`student_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`degree` text NOT NULL,
	`field` text NOT NULL,
	`countries` text NOT NULL,
	`version` integer NOT NULL,
	CONSTRAINT "profile_name_length" CHECK(length("study_profiles"."name") BETWEEN 1 AND 60),
	CONSTRAINT "profile_degree" CHECK("study_profiles"."degree" IN ('', 'S1', 'S2', 'S3')),
	CONSTRAINT "profile_field_length" CHECK(length("study_profiles"."field") <= 100),
	CONSTRAINT "profile_version" CHECK("study_profiles"."version" > 0)
);
