CREATE TYPE "public"."device_command" AS ENUM('chirp');--> statement-breakpoint
CREATE TABLE "device_commands" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "device_commands_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"command" "device_command" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
