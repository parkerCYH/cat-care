import { randomUUID } from "node:crypto";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const catCareSchema = pgSchema("cat_care");

export type StoolType = "normal" | "hard" | "soft" | "watery" | "bloody" | "mucous";
export type Method = "catScale" | "holdAndSubtract" | "other";
export type FluidSite = "left" | "right" | "nape" | "other";
export type FluidType = "normalSaline" | "lactatedRingers" | "other";
export type VomitType = "hairball" | "food" | "liquid" | "bile" | "bloody" | "other";
export type BloodworkStatus = "draft" | "confirmed";
export type Food = "dry" | "can" | "pouch" | "treat" | "other";


export const cats = catCareSchema.table("cats", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  name: text("name").notNull(),
  birthdate: date("birthdate"),
  notes: text("notes"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  chipPlayerId: uuid("chip_player_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const catPlayers = catCareSchema.table(
  "cat_players",
  {
    catId: uuid("cat_id")
      .notNull()
      .references(() => cats.id, { onDelete: "cascade" }),
    playerId: uuid("player_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.catId, table.playerId] })],
);

export const bowelMovements = catCareSchema.table("bowel_movements", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  recordedBy: uuid("recorded_by").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  stoolType: text("stool_type").$type<StoolType>(),
  isAbnormal: boolean("is_abnormal").notNull().default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("bowel_movements_cat_id_recorded_at_idx").on(table.catId, table.recordedAt)]);

export const feedingRecords = catCareSchema.table("feeding_records", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  recordedBy: uuid("recorded_by").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  food: text("food").$type<Food>().notNull(),
  foodOther: text("food_other"),
  grams: doublePrecision("grams"),
  portions: doublePrecision("portions"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("feeding_records_cat_id_recorded_at_idx").on(table.catId, table.recordedAt)]);

export const weightRecords = catCareSchema.table("weight_records", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  measuredBy: uuid("measured_by").notNull(),
  measuredAt: timestamp("measured_at", { withTimezone: true }).notNull(),
  weightGrams: integer("weight_grams").notNull(),
  method: text("method").$type<Method>(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("weight_records_cat_id_measured_at_idx").on(table.catId, table.measuredAt)]);

export const fluidInjections = catCareSchema.table("fluid_injections", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  injectedBy: uuid("injected_by").notNull(),
  injectedAt: timestamp("injected_at", { withTimezone: true }).notNull(),
  site: text("site").notNull().$type<FluidSite>(),
  siteOther: text("site_other"),
  volumeMl: integer("volume_ml").notNull(),
  fluidType: text("fluid_type").notNull().$type<FluidType>(),
  fluidTypeOther: text("fluid_type_other"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("fluid_injections_cat_id_injected_at_idx").on(table.catId, table.injectedAt)]);

export const vomitRecords = catCareSchema.table("vomit_records", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  recordedBy: uuid("recorded_by").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  vomitType: text("vomit_type").notNull().$type<VomitType>(),
  vomitTypeOther: text("vomit_type_other"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("vomit_records_cat_id_recorded_at_idx").on(table.catId, table.recordedAt)]);

export const bloodworkRecords = catCareSchema.table("bloodwork_records", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  recordedBy: uuid("recorded_by").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  status: text("status").notNull().$type<BloodworkStatus>(),
  glu: doublePrecision("glu"),
  crea: doublePrecision("crea"),
  bun: doublePrecision("bun"),
  bunCrea: doublePrecision("bun_crea"),
  tp: doublePrecision("tp"),
  alb: doublePrecision("alb"),
  glob: doublePrecision("glob"),
  albGlob: doublePrecision("alb_glob"),
  alt: doublePrecision("alt"),
  alkp: doublePrecision("alkp"),
  fpl: doublePrecision("fpl"),
  na: doublePrecision("na"),
  k: doublePrecision("k"),
  naK: doublePrecision("na_k"),
  cl: doublePrecision("cl"),
  osmCalc: doublePrecision("osm_calc"),
  tt4: doublePrecision("tt4"),
  wbc: doublePrecision("wbc"),
  lym: doublePrecision("lym"),
  mono: doublePrecision("mono"),
  gran: doublePrecision("gran"),
  lymPercent: doublePrecision("lym_percent"),
  monPercent: doublePrecision("mon_percent"),
  graPercent: doublePrecision("gra_percent"),
  hgb: doublePrecision("hgb"),
  hct: doublePrecision("hct"),
  rbc: doublePrecision("rbc"),
  mcv: doublePrecision("mcv"),
  mch: doublePrecision("mch"),
  mchc: doublePrecision("mchc"),
  rdwPercent: doublePrecision("rdw_percent"),
  rdwa: doublePrecision("rdwa"),
  plt: doublePrecision("plt"),
  mpv: doublePrecision("mpv"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("bloodwork_records_cat_id_recorded_at_idx").on(table.catId, table.recordedAt)]);

export type BloodworkValues = Omit<
  typeof bloodworkRecords.$inferInsert,
  "id" | "catId" | "recordedBy" | "recordedAt" | "status" | "createdAt"
>;

export type HealthAdviceContent = {
  abnormalFindings: string[];
  possibleCauses: string[];
  recommendedActions: string[];
};

export const healthAdvice = catCareSchema.table("health_advice", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  requestedBy: uuid("requested_by").notNull(),
  advice: jsonb("advice").notNull().$type<HealthAdviceContent>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const healthAdviceBloodworkRecords = catCareSchema.table(
  "health_advice_bloodwork_records",
  {
    healthAdviceId: uuid("health_advice_id")
      .notNull()
      .references(() => healthAdvice.id, { onDelete: "cascade" }),
    bloodworkRecordId: uuid("bloodwork_record_id")
      .notNull()
      .references(() => bloodworkRecords.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.healthAdviceId, table.bloodworkRecordId] })],
);

export type BloodworkJobStatus = "processing" | "success" | "failed";

export const bloodworkJobs = catCareSchema.table(
  "bloodwork_jobs",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => randomUUID()),
    catId: uuid("cat_id")
      .notNull()
      .references(() => cats.id, { onDelete: "cascade" }),
    requestedBy: uuid("requested_by").notNull(),
    status: text("status").notNull().$type<BloodworkJobStatus>(),
    bloodworkRecordId: uuid("bloodwork_record_id").references(() => bloodworkRecords.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("bloodwork_jobs_cat_id_idx").on(table.catId),
    index("bloodwork_jobs_requested_by_idx").on(table.requestedBy),
    index("bloodwork_jobs_bloodwork_record_id_idx").on(table.bloodworkRecordId),
  ],
);

export type MessageRole = "user" | "assistant";

export const conversations = catCareSchema.table("conversations", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = catCareSchema.table("messages", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull().$type<MessageRole>(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiUsages = catCareSchema.table(
  "ai_usages",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => randomUUID()),
    playerId: uuid("player_id").notNull(),
    feature: text("feature").notNull(),
    day: date("day").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (table) => [index("ai_usages_player_feature_day_idx").on(table.playerId, table.feature, table.day)],
);

export const visitRecords = catCareSchema.table("visit_records", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  catId: uuid("cat_id")
    .notNull()
    .references(() => cats.id, { onDelete: "cascade" }),
  recordedBy: uuid("recorded_by").notNull(),
  visitDate: date("visit_date").notNull(),
  hospital: text("hospital"),
  reason: text("reason"),
  vetAdvice: text("vet_advice"),
  medication: text("medication"),
  nextVisitDate: date("next_visit_date"),
  bloodworkRecordId: uuid("bloodwork_record_id").references(() => bloodworkRecords.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("visit_records_cat_id_visit_date_idx").on(table.catId, table.visitDate)]);
