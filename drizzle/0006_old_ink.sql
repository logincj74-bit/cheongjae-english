CREATE TABLE `vocab_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`set_id` integer NOT NULL,
	`mode` text NOT NULL,
	`state` text NOT NULL,
	`questions` text NOT NULL,
	`answers` text DEFAULT '{}' NOT NULL,
	`results` text,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `vocab_attempts_member` ON `vocab_attempts` (`member_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `vocab_keys` (
	`word_id` integer PRIMARY KEY NOT NULL,
	`meaning` text NOT NULL,
	`aliases` text DEFAULT '[]' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `vocab_progress` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`word_id` integer NOT NULL,
	`state` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `vocab_progress_member` ON `vocab_progress` (`member_id`);