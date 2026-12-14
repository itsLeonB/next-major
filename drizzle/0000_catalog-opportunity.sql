CREATE TABLE `catalog_opportunities` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`country_source` text NOT NULL,
	`calendar_source` text NOT NULL,
	`catalog_meta` text NOT NULL,
	`sources` text NOT NULL,
	`logo_path` text NOT NULL,
	CONSTRAINT "source_id_matches" CHECK(json_extract("catalog_opportunities"."source", '$.id') = "catalog_opportunities"."id")
);
