CREATE TYPE "public"."ac_mode" AS ENUM('cool', 'dry', 'fan', 'auto');--> statement-breakpoint
CREATE TABLE "ac_state" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"power" boolean DEFAULT false NOT NULL,
	"mode" "ac_mode" DEFAULT 'cool' NOT NULL,
	"temperature" integer DEFAULT 22 NOT NULL,
	"fan" integer DEFAULT 5 NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"applied_version" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"applied_at" timestamp with time zone,
	CONSTRAINT "ac_state_single_row" CHECK ("ac_state"."id" = 1),
	CONSTRAINT "ac_state_temperature" CHECK ("ac_state"."temperature" between 18 and 32),
	CONSTRAINT "ac_state_fan" CHECK ("ac_state"."fan" between 0 and 5)
);
