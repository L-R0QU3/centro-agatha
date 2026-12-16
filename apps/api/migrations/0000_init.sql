CREATE TABLE `admins` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`name` text NOT NULL,
	`last_login_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admins_email_unique` ON `admins` (`email`);--> statement-breakpoint
CREATE TABLE `appointments` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`therapist_id` text NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`modality` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`patient_name` text NOT NULL,
	`patient_email` text NOT NULL,
	`patient_phone` text NOT NULL,
	`for_whom` text DEFAULT 'self' NOT NULL,
	`reason_topic_id` text,
	`consent_at` integer NOT NULL,
	`privacy_version` text NOT NULL,
	`cancel_reason` text,
	`confirmed_at` integer,
	`cancelled_at` integer,
	`anonymized_at` integer,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`therapist_id`) REFERENCES `therapists`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`reason_topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "appointments_time_order_check" CHECK("appointments"."starts_at" < "appointments"."ends_at"),
	CONSTRAINT "appointments_modality_check" CHECK("appointments"."modality" IN ('online', 'presential')),
	CONSTRAINT "appointments_status_check" CHECK("appointments"."status" IN ('pending', 'confirmed', 'cancelled', 'completed')),
	CONSTRAINT "appointments_for_whom_check" CHECK("appointments"."for_whom" IN ('self', 'child', 'couple', 'other'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `appointments_no_double_booking_uq` ON `appointments` (`therapist_id`,`starts_at`) WHERE "appointments"."status" IN ('pending', 'confirmed');--> statement-breakpoint
CREATE INDEX `appointments_status_starts_idx` ON `appointments` (`status`,`starts_at`);--> statement-breakpoint
CREATE INDEX `appointments_therapist_starts_idx` ON `appointments` (`therapist_id`,`starts_at`);--> statement-breakpoint
CREATE TABLE `availability_exceptions` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`therapist_id` text NOT NULL,
	`date` text NOT NULL,
	`reason` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`therapist_id`) REFERENCES `therapists`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "availability_exceptions_date_check" CHECK("availability_exceptions"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `availability_exceptions_therapist_date_uq` ON `availability_exceptions` (`therapist_id`,`date`);--> statement-breakpoint
CREATE TABLE `availability_rules` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`therapist_id` text NOT NULL,
	`weekday` integer NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`modality` text,
	`slot_minutes` integer DEFAULT 50 NOT NULL,
	`buffer_minutes` integer DEFAULT 10 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`therapist_id`) REFERENCES `therapists`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "availability_rules_weekday_check" CHECK("availability_rules"."weekday" BETWEEN 0 AND 6),
	CONSTRAINT "availability_rules_time_format_check" CHECK("availability_rules"."start_time" GLOB '[0-2][0-9]:[0-5][0-9]' AND "availability_rules"."end_time" GLOB '[0-2][0-9]:[0-5][0-9]'),
	CONSTRAINT "availability_rules_time_order_check" CHECK("availability_rules"."start_time" < "availability_rules"."end_time"),
	CONSTRAINT "availability_rules_modality_check" CHECK("availability_rules"."modality" IS NULL OR "availability_rules"."modality" IN ('online', 'presential')),
	CONSTRAINT "availability_rules_slot_check" CHECK("availability_rules"."slot_minutes" BETWEEN 15 AND 180),
	CONSTRAINT "availability_rules_buffer_check" CHECK("availability_rules"."buffer_minutes" BETWEEN 0 AND 60)
);
--> statement-breakpoint
CREATE INDEX `availability_rules_therapist_weekday_idx` ON `availability_rules` (`therapist_id`,`weekday`);--> statement-breakpoint
CREATE TABLE `blog_categories` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`slug` text NOT NULL,
	`name_es` text NOT NULL,
	`name_en` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blog_categories_slug_unique` ON `blog_categories` (`slug`);--> statement-breakpoint
CREATE TABLE `blog_posts` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`excerpt` text NOT NULL,
	`content_md` text NOT NULL,
	`cover_url` text,
	`category_id` text,
	`author_therapist_id` text,
	`reading_minutes` integer DEFAULT 3 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`published_at` integer,
	`is_demo` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `blog_categories`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`author_therapist_id`) REFERENCES `therapists`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "blog_posts_status_check" CHECK("blog_posts"."status" IN ('draft', 'published')),
	CONSTRAINT "blog_posts_published_at_check" CHECK("blog_posts"."status" <> 'published' OR "blog_posts"."published_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blog_posts_slug_unique` ON `blog_posts` (`slug`);--> statement-breakpoint
CREATE INDEX `blog_posts_status_published_idx` ON `blog_posts` (`status`,`published_at`);--> statement-breakpoint
CREATE TABLE `contact_messages` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`message` text NOT NULL,
	`consent_at` integer NOT NULL,
	`privacy_version` text NOT NULL,
	`read_at` integer,
	`anonymized_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `contact_messages_created_idx` ON `contact_messages` (`created_at`);--> statement-breakpoint
CREATE TABLE `testimonials` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`text` text NOT NULL,
	`author_alias` text NOT NULL,
	`is_published` integer DEFAULT true NOT NULL,
	`is_demo` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `therapist_topics` (
	`therapist_id` text NOT NULL,
	`topic_id` text NOT NULL,
	`weight` integer DEFAULT 2 NOT NULL,
	PRIMARY KEY(`therapist_id`, `topic_id`),
	FOREIGN KEY (`therapist_id`) REFERENCES `therapists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "therapist_topics_weight_check" CHECK("therapist_topics"."weight" BETWEEN 1 AND 3)
);
--> statement-breakpoint
CREATE INDEX `therapist_topics_topic_idx` ON `therapist_topics` (`topic_id`);--> statement-breakpoint
CREATE TABLE `therapists` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`slug` text NOT NULL,
	`full_name` text NOT NULL,
	`title_es` text NOT NULL,
	`title_en` text NOT NULL,
	`gender` text NOT NULL,
	`approach_es` text NOT NULL,
	`approach_en` text NOT NULL,
	`bio_es` text NOT NULL,
	`bio_en` text NOT NULL,
	`years_experience` integer NOT NULL,
	`languages` text DEFAULT '["es"]' NOT NULL,
	`age_groups` text NOT NULL,
	`modalities` text NOT NULL,
	`offers_couples` integer DEFAULT false NOT NULL,
	`is_supervisor` integer DEFAULT false NOT NULL,
	`avatar_url` text,
	`is_active` integer DEFAULT true NOT NULL,
	`is_demo` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	CONSTRAINT "therapists_gender_check" CHECK("therapists"."gender" IN ('female', 'male', 'non_binary')),
	CONSTRAINT "therapists_years_experience_check" CHECK("therapists"."years_experience" BETWEEN 0 AND 60),
	CONSTRAINT "therapists_age_groups_check" CHECK(json_valid("therapists"."age_groups") AND json_type("therapists"."age_groups") = 'array' AND json_array_length("therapists"."age_groups") > 0),
	CONSTRAINT "therapists_modalities_check" CHECK(json_valid("therapists"."modalities") AND json_type("therapists"."modalities") = 'array' AND json_array_length("therapists"."modalities") > 0),
	CONSTRAINT "therapists_languages_check" CHECK(json_valid("therapists"."languages") AND json_type("therapists"."languages") = 'array' AND json_array_length("therapists"."languages") > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `therapists_slug_unique` ON `therapists` (`slug`);--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))) NOT NULL,
	`slug` text NOT NULL,
	`name_es` text NOT NULL,
	`name_en` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `topics_slug_unique` ON `topics` (`slug`);