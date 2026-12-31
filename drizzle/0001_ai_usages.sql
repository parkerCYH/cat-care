CREATE TABLE "cat_care"."ai_usages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"player_id" uuid NOT NULL,
	"feature" text NOT NULL,
	"day" date NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "ai_usages_player_feature_day_idx" ON "cat_care"."ai_usages" USING btree ("player_id","feature","day");