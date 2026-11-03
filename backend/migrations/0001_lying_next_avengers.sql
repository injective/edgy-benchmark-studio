CREATE TABLE "conclusion_group_items" (
	"group_id" uuid NOT NULL,
	"saved_test_id" uuid NOT NULL,
	"metric_key" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "conclusion_group_items_group_id_saved_test_id_pk" PRIMARY KEY("group_id","saved_test_id")
);
--> statement-breakpoint
CREATE TABLE "conclusion_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"video_project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"rows_per_slide" integer NOT NULL,
	"show_comparison" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conclusion_group_items" ADD CONSTRAINT "conclusion_group_items_group_id_conclusion_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."conclusion_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conclusion_group_items" ADD CONSTRAINT "conclusion_group_items_saved_test_id_saved_tests_id_fk" FOREIGN KEY ("saved_test_id") REFERENCES "public"."saved_tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conclusion_groups" ADD CONSTRAINT "conclusion_groups_video_project_id_video_projects_id_fk" FOREIGN KEY ("video_project_id") REFERENCES "public"."video_projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conclusion_groups_video_index" ON "conclusion_groups" USING btree ("video_project_id");