CREATE SCHEMA "auth";
--> statement-breakpoint
CREATE SCHEMA "cat_care";
--> statement-breakpoint
CREATE TABLE "auth"."accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" uuid NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp with time zone,
	"refreshTokenExpiresAt" timestamp with time zone,
	"scope" text,
	"password" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."players" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"image" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "players_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "auth"."sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"userId" uuid NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth"."verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."bloodwork_jobs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"requested_by" uuid NOT NULL,
	"status" text NOT NULL,
	"bloodwork_record_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."bloodwork_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"status" text NOT NULL,
	"glu" double precision,
	"crea" double precision,
	"bun" double precision,
	"bun_crea" double precision,
	"tp" double precision,
	"alb" double precision,
	"glob" double precision,
	"alb_glob" double precision,
	"alt" double precision,
	"alkp" double precision,
	"fpl" double precision,
	"na" double precision,
	"k" double precision,
	"na_k" double precision,
	"cl" double precision,
	"osm_calc" double precision,
	"tt4" double precision,
	"wbc" double precision,
	"lym" double precision,
	"mono" double precision,
	"gran" double precision,
	"lym_percent" double precision,
	"mon_percent" double precision,
	"gra_percent" double precision,
	"hgb" double precision,
	"hct" double precision,
	"rbc" double precision,
	"mcv" double precision,
	"mch" double precision,
	"mchc" double precision,
	"rdw_percent" double precision,
	"rdwa" double precision,
	"plt" double precision,
	"mpv" double precision,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."bowel_movements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"stool_type" text,
	"is_abnormal" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."cat_players" (
	"cat_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	CONSTRAINT "cat_players_cat_id_player_id_pk" PRIMARY KEY("cat_id","player_id")
);
--> statement-breakpoint
CREATE TABLE "cat_care"."cats" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"birthdate" date,
	"notes" text,
	"archived_at" timestamp with time zone,
	"chip_player_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."conversations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."fluid_injections" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"injected_by" uuid NOT NULL,
	"injected_at" timestamp with time zone NOT NULL,
	"site" text NOT NULL,
	"site_other" text,
	"volume_ml" integer NOT NULL,
	"fluid_type" text NOT NULL,
	"fluid_type_other" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."health_advice" (
	"id" uuid PRIMARY KEY NOT NULL,
	"requested_by" uuid NOT NULL,
	"advice" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."health_advice_bloodwork_records" (
	"health_advice_id" uuid NOT NULL,
	"bloodwork_record_id" uuid NOT NULL,
	CONSTRAINT "health_advice_bloodwork_records_health_advice_id_bloodwork_record_id_pk" PRIMARY KEY("health_advice_id","bloodwork_record_id")
);
--> statement-breakpoint
CREATE TABLE "cat_care"."messages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."vomit_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"vomit_type" text NOT NULL,
	"vomit_type_other" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_care"."weight_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cat_id" uuid NOT NULL,
	"measured_by" uuid NOT NULL,
	"measured_at" timestamp with time zone NOT NULL,
	"weight_grams" integer NOT NULL,
	"method" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auth"."accounts" ADD CONSTRAINT "accounts_userId_players_id_fk" FOREIGN KEY ("userId") REFERENCES "auth"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."sessions" ADD CONSTRAINT "sessions_userId_players_id_fk" FOREIGN KEY ("userId") REFERENCES "auth"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."bloodwork_jobs" ADD CONSTRAINT "bloodwork_jobs_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."bloodwork_jobs" ADD CONSTRAINT "bloodwork_jobs_bloodwork_record_id_bloodwork_records_id_fk" FOREIGN KEY ("bloodwork_record_id") REFERENCES "cat_care"."bloodwork_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."bloodwork_records" ADD CONSTRAINT "bloodwork_records_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."bowel_movements" ADD CONSTRAINT "bowel_movements_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."cat_players" ADD CONSTRAINT "cat_players_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."conversations" ADD CONSTRAINT "conversations_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."fluid_injections" ADD CONSTRAINT "fluid_injections_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."health_advice_bloodwork_records" ADD CONSTRAINT "health_advice_bloodwork_records_health_advice_id_health_advice_id_fk" FOREIGN KEY ("health_advice_id") REFERENCES "cat_care"."health_advice"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."health_advice_bloodwork_records" ADD CONSTRAINT "health_advice_bloodwork_records_bloodwork_record_id_bloodwork_records_id_fk" FOREIGN KEY ("bloodwork_record_id") REFERENCES "cat_care"."bloodwork_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "cat_care"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."vomit_records" ADD CONSTRAINT "vomit_records_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."weight_records" ADD CONSTRAINT "weight_records_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "cat_care"."cats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bloodwork_jobs_cat_id_idx" ON "cat_care"."bloodwork_jobs" USING btree ("cat_id");--> statement-breakpoint
CREATE INDEX "bloodwork_jobs_requested_by_idx" ON "cat_care"."bloodwork_jobs" USING btree ("requested_by");--> statement-breakpoint
CREATE INDEX "bloodwork_jobs_bloodwork_record_id_idx" ON "cat_care"."bloodwork_jobs" USING btree ("bloodwork_record_id");--> statement-breakpoint
CREATE INDEX "bloodwork_records_cat_id_recorded_at_idx" ON "cat_care"."bloodwork_records" USING btree ("cat_id","recorded_at");--> statement-breakpoint
CREATE INDEX "bowel_movements_cat_id_recorded_at_idx" ON "cat_care"."bowel_movements" USING btree ("cat_id","recorded_at");--> statement-breakpoint
CREATE INDEX "fluid_injections_cat_id_injected_at_idx" ON "cat_care"."fluid_injections" USING btree ("cat_id","injected_at");--> statement-breakpoint
CREATE INDEX "vomit_records_cat_id_recorded_at_idx" ON "cat_care"."vomit_records" USING btree ("cat_id","recorded_at");--> statement-breakpoint
CREATE INDEX "weight_records_cat_id_measured_at_idx" ON "cat_care"."weight_records" USING btree ("cat_id","measured_at");--> statement-breakpoint
ALTER TABLE "cat_care"."cat_players" ADD CONSTRAINT "cat_players_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "auth"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."bowel_movements" ADD CONSTRAINT "bowel_movements_recorded_by_players_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."weight_records" ADD CONSTRAINT "weight_records_measured_by_players_id_fk" FOREIGN KEY ("measured_by") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."cats" ADD CONSTRAINT "cats_chip_player_id_players_id_fk" FOREIGN KEY ("chip_player_id") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."fluid_injections" ADD CONSTRAINT "fluid_injections_injected_by_players_id_fk" FOREIGN KEY ("injected_by") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."health_advice" ADD CONSTRAINT "health_advice_requested_by_players_id_fk" FOREIGN KEY ("requested_by") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."conversations" ADD CONSTRAINT "conversations_created_by_players_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."bloodwork_jobs" ADD CONSTRAINT "bloodwork_jobs_requested_by_players_id_fk" FOREIGN KEY ("requested_by") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_care"."vomit_records" ADD CONSTRAINT "vomit_records_recorded_by_players_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "auth"."players"("id") ON DELETE no action ON UPDATE no action;
