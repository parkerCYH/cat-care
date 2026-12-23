import { boolean, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const authSchema = pgSchema("auth");

const at = (name: string) => timestamp(name, { withTimezone: true });

export const players = authSchema.table("players", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  name: text("name").notNull(),
  image: text("image"),
  createdAt: at("createdAt").notNull().defaultNow(),
  updatedAt: at("updatedAt").notNull().defaultNow(),
});

const playerId = () =>
  uuid("userId")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" });

export const sessions = authSchema.table("sessions", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: playerId(),
  expiresAt: at("expiresAt").notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  createdAt: at("createdAt").notNull().defaultNow(),
  updatedAt: at("updatedAt").notNull().defaultNow(),
});

export const accounts = authSchema.table("accounts", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: playerId(),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: at("accessTokenExpiresAt"),
  refreshTokenExpiresAt: at("refreshTokenExpiresAt"),
  scope: text("scope"),
  password: text("password"),
  createdAt: at("createdAt").notNull().defaultNow(),
  updatedAt: at("updatedAt").notNull().defaultNow(),
});

export const verifications = authSchema.table("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expiresAt").notNull(),
  createdAt: at("createdAt").notNull().defaultNow(),
  updatedAt: at("updatedAt").notNull().defaultNow(),
});
