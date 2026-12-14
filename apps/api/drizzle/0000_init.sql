CREATE TYPE "public"."age_group" AS ENUM('child', 'teen', 'adult');--> statement-breakpoint
CREATE TYPE "public"."appointment_status" AS ENUM('pending', 'confirmed', 'cancelled', 'completed');--> statement-breakpoint
CREATE TYPE "public"."for_whom" AS ENUM('self', 'child', 'couple', 'other');--> statement-breakpoint
CREATE TYPE "public"."modality" AS ENUM('online', 'presential');--> statement-breakpoint
CREATE TYPE "public"."post_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."therapist_gender" AS ENUM('female', 'male', 'non_binary');--> statement-breakpoint
CREATE TABLE "admins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"password_hash" text NOT NULL,
	"name" varchar(120) NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admins_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "appointments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"therapist_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"modality" "modality" NOT NULL,
	"status" "appointment_status" DEFAULT 'pending' NOT NULL,
	"patient_name" varchar(120) NOT NULL,
	"patient_email" varchar(254) NOT NULL,
	"patient_phone" varchar(20) NOT NULL,
	"for_whom" "for_whom" DEFAULT 'self' NOT NULL,
	"reason_topic_id" uuid,
	"consent_at" timestamp with time zone NOT NULL,
	"privacy_version" varchar(20) NOT NULL,
	"cancel_reason" varchar(300),
	"confirmed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"anonymized_at" timestamp with time zone,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointments_time_order_check" CHECK ("appointments"."starts_at" < "appointments"."ends_at")
);
--> statement-breakpoint
CREATE TABLE "availability_exceptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"therapist_id" uuid NOT NULL,
	"date" date NOT NULL,
	"reason" varchar(160),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "availability_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"therapist_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"modality" "modality",
	"slot_minutes" smallint DEFAULT 50 NOT NULL,
	"buffer_minutes" smallint DEFAULT 10 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "availability_rules_weekday_check" CHECK ("availability_rules"."weekday" BETWEEN 0 AND 6),
	CONSTRAINT "availability_rules_time_order_check" CHECK ("availability_rules"."start_time" < "availability_rules"."end_time"),
	CONSTRAINT "availability_rules_slot_check" CHECK ("availability_rules"."slot_minutes" BETWEEN 15 AND 180),
	CONSTRAINT "availability_rules_buffer_check" CHECK ("availability_rules"."buffer_minutes" BETWEEN 0 AND 60)
);
--> statement-breakpoint
CREATE TABLE "blog_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(60) NOT NULL,
	"name_es" varchar(80) NOT NULL,
	"name_en" varchar(80) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "blog_categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "blog_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(160) NOT NULL,
	"excerpt" varchar(300) NOT NULL,
	"content_md" text NOT NULL,
	"cover_url" text,
	"category_id" uuid,
	"author_therapist_id" uuid,
	"reading_minutes" smallint DEFAULT 3 NOT NULL,
	"status" "post_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"is_demo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blog_posts_slug_unique" UNIQUE("slug"),
	CONSTRAINT "blog_posts_published_at_check" CHECK ("blog_posts"."status" <> 'published' OR "blog_posts"."published_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(120) NOT NULL,
	"email" varchar(254) NOT NULL,
	"phone" varchar(20),
	"message" varchar(2000) NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"privacy_version" varchar(20) NOT NULL,
	"read_at" timestamp with time zone,
	"anonymized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "testimonials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"text" varchar(500) NOT NULL,
	"author_alias" varchar(60) NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"is_demo" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "therapist_topics" (
	"therapist_id" uuid NOT NULL,
	"topic_id" uuid NOT NULL,
	"weight" smallint DEFAULT 2 NOT NULL,
	CONSTRAINT "therapist_topics_therapist_id_topic_id_pk" PRIMARY KEY("therapist_id","topic_id"),
	CONSTRAINT "therapist_topics_weight_check" CHECK ("therapist_topics"."weight" BETWEEN 1 AND 3)
);
--> statement-breakpoint
CREATE TABLE "therapists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(80) NOT NULL,
	"full_name" varchar(120) NOT NULL,
	"title" varchar(120) NOT NULL,
	"gender" "therapist_gender" NOT NULL,
	"approach" varchar(160) NOT NULL,
	"bio_es" text NOT NULL,
	"bio_en" text NOT NULL,
	"years_experience" smallint NOT NULL,
	"languages" text[] DEFAULT ARRAY['es']::text[] NOT NULL,
	"age_groups" "age_group"[] NOT NULL,
	"modalities" "modality"[] NOT NULL,
	"offers_couples" boolean DEFAULT false NOT NULL,
	"is_supervisor" boolean DEFAULT false NOT NULL,
	"avatar_url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_demo" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "therapists_slug_unique" UNIQUE("slug"),
	CONSTRAINT "therapists_years_experience_check" CHECK ("therapists"."years_experience" BETWEEN 0 AND 60),
	CONSTRAINT "therapists_age_groups_not_empty" CHECK (cardinality("therapists"."age_groups") > 0),
	CONSTRAINT "therapists_modalities_not_empty" CHECK (cardinality("therapists"."modalities") > 0)
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(60) NOT NULL,
	"name_es" varchar(80) NOT NULL,
	"name_en" varchar(80) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "topics_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "public"."therapists"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_reason_topic_id_topics_id_fk" FOREIGN KEY ("reason_topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "availability_exceptions" ADD CONSTRAINT "availability_exceptions_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "public"."therapists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "availability_rules" ADD CONSTRAINT "availability_rules_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "public"."therapists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_category_id_blog_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."blog_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_author_therapist_id_therapists_id_fk" FOREIGN KEY ("author_therapist_id") REFERENCES "public"."therapists"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "therapist_topics" ADD CONSTRAINT "therapist_topics_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "public"."therapists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "therapist_topics" ADD CONSTRAINT "therapist_topics_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_no_double_booking_uq" ON "appointments" USING btree ("therapist_id","starts_at") WHERE "appointments"."status" IN ('pending', 'confirmed');--> statement-breakpoint
CREATE INDEX "appointments_status_starts_idx" ON "appointments" USING btree ("status","starts_at");--> statement-breakpoint
CREATE INDEX "appointments_therapist_starts_idx" ON "appointments" USING btree ("therapist_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "availability_exceptions_therapist_date_uq" ON "availability_exceptions" USING btree ("therapist_id","date");--> statement-breakpoint
CREATE INDEX "availability_rules_therapist_weekday_idx" ON "availability_rules" USING btree ("therapist_id","weekday");--> statement-breakpoint
CREATE INDEX "blog_posts_status_published_idx" ON "blog_posts" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "contact_messages_created_idx" ON "contact_messages" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "therapist_topics_topic_idx" ON "therapist_topics" USING btree ("topic_id");