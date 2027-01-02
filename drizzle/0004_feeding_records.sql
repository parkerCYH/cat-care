CREATE TABLE "cat_care"."feeding_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"food" text NOT NULL,
	"food_other" text,
	"grams" double precision,
	"portions" double precision,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cat_care"."feeding_records" ADD CONSTRAINT "feeding_records_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feeding_records_cat_id_recorded_at_idx" ON "cat_care"."feeding_records" USING btree ("cat_id","recorded_at");