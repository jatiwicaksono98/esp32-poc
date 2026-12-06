import { pgTable, pgEnum, integer, doublePrecision, text, timestamp, boolean, index, check } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"
import { AC_MODES } from "../lib/ac-options"

export const alertStateEnum = pgEnum("alert_state", ["normal", "high", "low"])
export const alertDirectionEnum = pgEnum("alert_direction", ["high", "low"])

// Every reading the ESP32 sends. received_at is stamped by the server; the device has no clock.
export const readings = pgTable("readings", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  temperature: doublePrecision("temperature").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("readings_received_at_idx").on(t.receivedAt)])

// Exactly one row (id = 1): the owner's limits and where the alert state machine is.
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  lowLimit: doublePrecision("low_limit").notNull().default(18),
  highLimit: doublePrecision("high_limit").notNull().default(30),
  alertState: alertStateEnum("alert_state").notNull().default("normal"),
}, (t) => [
  check("settings_single_row", sql`${t.id} = 1`),
  check("settings_low_below_high", sql`${t.lowLimit} < ${t.highLimit}`),
])

export const alerts = pgTable("alerts", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  direction: alertDirectionEnum("direction").notNull(),
  temperature: doublePrecision("temperature").notNull(),
  limitValue: doublePrecision("limit_value").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  emailSent: boolean("email_sent").notNull().default(false),
}, (t) => [index("alerts_created_at_idx").on(t.createdAt)])

// Failed logins per IP, for the 5-in-15-minutes lockout.
export const loginAttempts = pgTable("login_attempts", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  ip: text("ip").notNull(),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("login_attempts_ip_at_idx").on(t.ip, t.attemptedAt)])

export const deviceCommandEnum = pgEnum("device_command", ["chirp"])

// What the owner asked the device to do. The device collects them (and that deletes them) when it
// polls POST /api/commands; lib/commands.ts.
export const deviceCommands = pgTable("device_commands", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  command: deviceCommandEnum("command").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
})

export const acModeEnum = pgEnum("ac_mode", AC_MODES)

// Exactly one row (id = 1): the AC setting the owner wants, and which version of it the device has
// sent to the AC. lib/ac.ts.
export const acState = pgTable("ac_state", {
  id: integer("id").primaryKey().default(1),
  power: boolean("power").notNull().default(false),
  mode: acModeEnum("mode").notNull().default("cool"),
  temperature: integer("temperature").notNull().default(22),
  fan: integer("fan").notNull().default(5), // 0 = auto, 1–5 (5 = max)
  version: integer("version").notNull().default(0), // +1 on every send from the dashboard
  appliedVersion: integer("applied_version").notNull().default(0), // the last version the device sent
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  appliedAt: timestamp("applied_at", { withTimezone: true }),
}, (t) => [
  check("ac_state_single_row", sql`${t.id} = 1`),
  check("ac_state_temperature", sql`${t.temperature} between 18 and 32`),
  check("ac_state_fan", sql`${t.fan} between 0 and 5`),
])
