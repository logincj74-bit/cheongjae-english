CREATE TABLE `app_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`recipient` text NOT NULL,
	`title` text NOT NULL,
	`path` text NOT NULL,
	`read_at` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `notifications_recipient` ON `app_notifications` (`recipient`,`created_at`);--> statement-breakpoint
CREATE TABLE `app_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `member_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text,
	`password_hash` text,
	`salt` text,
	`name` text NOT NULL,
	`email` text,
	`phone` text,
	`role` text NOT NULL,
	`requested_role` text NOT NULL,
	`status` text NOT NULL,
	`student_ids` text DEFAULT '[]' NOT NULL,
	`info` text DEFAULT '{}' NOT NULL,
	`must_change` integer DEFAULT 0 NOT NULL,
	`password_expires` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_username_unique` ON `members` (`username`);--> statement-breakpoint
CREATE TABLE `ops_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`subject` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_files` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`record_id` text,
	`object_key` text NOT NULL,
	`name` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_records` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`author_id` text NOT NULL,
	`audience` text NOT NULL,
	`targets` text DEFAULT '[]' NOT NULL,
	`data` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`deleted_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ops_records_kind_updated` ON `ops_records` (`kind`,`updated_at`);--> statement-breakpoint
CREATE TABLE `security_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `academy_forms` ADD `subject_id` text;--> statement-breakpoint
ALTER TABLE `academy_forms` ADD `record_date` text;--> statement-breakpoint
ALTER TABLE `academy_forms` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `error_notes` ADD `subject_id` text;--> statement-breakpoint
ALTER TABLE `error_notes` ADD `record_date` text;--> statement-breakpoint
ALTER TABLE `error_notes` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `monthly_reports` ADD `subject_id` text;--> statement-breakpoint
ALTER TABLE `monthly_reports` ADD `record_date` text;--> statement-breakpoint
ALTER TABLE `monthly_reports` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `student_records` ADD `subject_id` text;--> statement-breakpoint
ALTER TABLE `student_records` ADD `record_date` text;--> statement-breakpoint
ALTER TABLE `student_records` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `weekly_plans` ADD `subject_id` text;--> statement-breakpoint
ALTER TABLE `weekly_plans` ADD `record_date` text;--> statement-breakpoint
ALTER TABLE `weekly_plans` ADD `deleted_at` text;