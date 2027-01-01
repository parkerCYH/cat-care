CREATE TABLE "cat_care"."visit_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"recorded_by" uuid NOT NULL,
	"visit_date" date NOT NULL,
	"hospital" text,
	"reason" text,
	"vet_advice" text,
	"medication" text,
	"next_visit_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cat_care"."visit_records" ADD CONSTRAINT "visit_records_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "visit_records_cat_id_visit_date_idx" ON "cat_care"."visit_records" USING btree ("cat_id","visit_date");