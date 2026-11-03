CREATE TABLE "devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "result_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"result_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"unit" text NOT NULL,
	"value" double precision
);
--> statement-breakpoint
CREATE TABLE "saved_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"video_project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"test_mode" text NOT NULL,
	"benchmark_name" text NOT NULL,
	"resolution" text NOT NULL,
	"graphics_settings" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"app_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"saved_test_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"device_name" text NOT NULL,
	"vendor" text,
	"status" text NOT NULL,
	"position" integer NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "video_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "result_metrics" ADD CONSTRAINT "result_metrics_result_id_test_results_id_fk" FOREIGN KEY ("result_id") REFERENCES "public"."test_results"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_tests" ADD CONSTRAINT "saved_tests_video_project_id_video_projects_id_fk" FOREIGN KEY ("video_project_id") REFERENCES "public"."video_projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_saved_test_id_saved_tests_id_fk" FOREIGN KEY ("saved_test_id") REFERENCES "public"."saved_tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "devices_name_unique" ON "devices" USING btree ("normalized_name");--> statement-breakpoint
CREATE INDEX "result_metrics_result_index" ON "result_metrics" USING btree ("result_id");--> statement-breakpoint
CREATE INDEX "saved_tests_video_index" ON "saved_tests" USING btree ("video_project_id","created_at");--> statement-breakpoint
CREATE INDEX "test_results_device_index" ON "test_results" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "test_results_test_index" ON "test_results" USING btree ("saved_test_id");